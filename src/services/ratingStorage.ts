import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
  WriteBatch
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { authService } from './authService';
import { caseStorage } from './caseStorage';
import { AdminRatingRecord } from '../types/case';

function toIsoString(val: unknown, fallback = new Date().toISOString()): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return fallback;
}

/**
 * Admin-only service for purchase-verified ratings stored in Firestore (/ratings).
 * Strips any underlying hash/purchase metadata from UI records and never handles plaintext evaluation codes.
 */
class RatingStorageService {
  private ratings: AdminRatingRecord[] = [];
  private recordIdToMeta = new Map<string, { docId: string; caseId: string }>();
  private usedCodeHashes = new Set<string>();
  private subscribers: (() => void)[] = [];
  private unsubSnapshot: (() => void) | null = null;
  private permissionError: string | null = null;

  constructor() {
    authService.subscribe((user) => {
      if (user) {
        this.startAdminListener();
      } else {
        this.cleanup();
      }
    });
  }

  private mapDocToAdminRating(docId: string, data: Record<string, unknown>): AdminRatingRecord {
    const uiId = `rat_${docId.slice(0, 12)}_${Math.abs(docId.length)}`;
    const caseId = String(data.caseId || '');
    this.recordIdToMeta.set(uiId, { docId, caseId });
    return {
      id: uiId,
      caseId,
      caseNumber: String(data.caseNumber || ''),
      caseTitle: String(data.caseTitle || ''),
      authorUid: typeof data.authorUid === 'string' ? data.authorUid : undefined,
      authorName: typeof data.authorName === 'string' && data.authorName.trim() ? data.authorName.trim() : undefined,
      rating: typeof data.rating === 'number' ? data.rating : 0,
      createdAt: toIsoString(data.createdAt),
      updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined
    };
  }

  private applySnapshotDocs(docs: Array<{ id: string; data: () => Record<string, unknown> }>) {
    this.recordIdToMeta.clear();
    this.usedCodeHashes = new Set(docs.map((d) => d.id));
    this.ratings = docs.map((d) => this.mapDocToAdminRating(d.id, d.data()));
  }

  private startAdminListener(): void {
    if (!authService.isAuthenticated()) return;
    if (this.unsubSnapshot) {
      this.unsubSnapshot();
    }

    const q = query(collection(db, 'ratings'), orderBy('createdAt', 'desc'));
    this.unsubSnapshot = onSnapshot(
      q,
      (snapshot) => {
        this.permissionError = null;
        this.applySnapshotDocs(snapshot.docs);
        this.notifySubscribers();
      },
      (error) => {
        const message = error instanceof Error ? error.message : String(error);
        if (message.toLowerCase().includes('permission')) {
          this.permissionError =
            'As regras actualizadas do Firestore (/ratings e /caseRatingSummaries) precisam de ser publicadas na Consola do Firebase.';
          this.notifySubscribers();
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'ratings');
      }
    );
  }

  public cleanup(): void {
    if (this.unsubSnapshot) {
      this.unsubSnapshot();
      this.unsubSnapshot = null;
    }
    this.ratings = [];
    this.recordIdToMeta.clear();
    this.usedCodeHashes = new Set<string>();
    this.permissionError = null;
    this.notifySubscribers();
  }

  public subscribe(callback: () => void): () => void {
    this.subscribers.push(callback);
    return () => {
      this.subscribers = this.subscribers.filter((cb) => cb !== callback);
    };
  }

  private notifySubscribers(): void {
    this.subscribers.forEach((cb) => {
      try {
        cb();
      } catch (e) {
        console.error(e);
      }
    });
  }

  public getRatings(): AdminRatingRecord[] {
    if (!authService.isAuthenticated()) return [];
    return [...this.ratings];
  }

  public isCodeHashUsed(codeHash: string): boolean {
    if (!authService.isAuthenticated() || !codeHash) return false;
    return this.usedCodeHashes.has(codeHash);
  }

  public getUsedCodeHashes(): Set<string> {
    if (!authService.isAuthenticated()) return new Set<string>();
    return new Set(this.usedCodeHashes);
  }

  public getPermissionError(): string | null {
    return this.permissionError;
  }

  public async refreshRatings(): Promise<void> {
    if (!authService.isAuthenticated()) return;
    try {
      const q = query(collection(db, 'ratings'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      this.permissionError = null;
      this.applySnapshotDocs(snap.docs);
      this.notifySubscribers();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.toLowerCase().includes('permission')) {
        this.permissionError =
          'As regras actualizadas do Firestore (/ratings e /caseRatingSummaries) precisam de ser publicadas na Consola do Firebase.';
        this.notifySubscribers();
        return;
      }
      handleFirestoreError(error, OperationType.LIST, 'ratings');
    }
  }

  /**
   * Queues rating deletion + exact caseRatingSummaries recalculation (or deletion when 0 remain)
   * onto a Firestore WriteBatch so deletion & summary recalculation commit atomically.
   */
  public async prepareDeleteRatingOps(
    batch: WriteBatch,
    ratingDocId: string,
    caseId: string
  ): Promise<boolean> {
    if (!ratingDocId || !caseId) return false;

    const ratingRef = doc(db, 'ratings', ratingDocId);
    const ratingSnap = await getDoc(ratingRef);
    if (!ratingSnap.exists()) {
      return false;
    }

    const summaryRef = doc(db, 'caseRatingSummaries', caseId);
    const [caseRatingsSnap, summarySnap] = await Promise.all([
      getDocs(query(collection(db, 'ratings'), where('caseId', '==', caseId))),
      getDoc(summaryRef)
    ]);

    const remaining = caseRatingsSnap.docs
      .filter((d) => d.id !== ratingDocId)
      .sort((a, b) => {
        const isoA = toIsoString(a.data()?.createdAt, '');
        const isoB = toIsoString(b.data()?.createdAt, '');
        return isoB.localeCompare(isoA);
      });

    batch.delete(ratingRef);

    if (remaining.length === 0) {
      if (summarySnap.exists()) {
        batch.delete(summaryRef);
      }
      return true;
    }

    const ratingSum = remaining.reduce((acc, d) => {
      const val = Number(d.data()?.rating || 0);
      return acc + (Number.isFinite(val) ? val : 0);
    }, 0);
    const ratingCount = remaining.length;
    const ratingAverage =
      ratingCount === 1 ? ratingSum : Math.round((ratingSum / ratingCount) * 10) / 10;
    const lastRatingId = remaining[0].id;

    if (summarySnap.exists()) {
      batch.update(summaryRef, {
        ratingSum,
        ratingCount,
        ratingAverage,
        lastRatingId,
        updatedAt: serverTimestamp()
      });
    } else {
      batch.set(summaryRef, {
        caseId,
        ratingSum,
        ratingCount,
        ratingAverage,
        lastRatingId,
        updatedAt: serverTimestamp()
      });
    }

    return true;
  }

  public async deleteRating(
    recordId: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!authService.isAuthenticated()) {
      return { success: false, error: 'Sessão de administrador necessária.' };
    }

    const meta = this.recordIdToMeta.get(recordId);
    if (!meta) {
      return { success: false, error: 'Avaliação não encontrada ou já eliminada.' };
    }

    try {
      const batch = writeBatch(db);
      const removed = await this.prepareDeleteRatingOps(batch, meta.docId, meta.caseId);
      if (!removed) {
        await Promise.all([this.refreshRatings(), caseStorage.refreshRatings()]);
        return { success: false, error: 'Esta avaliação já não existe na base de dados.' };
      }

      await batch.commit();
      await Promise.all([this.refreshRatings(), caseStorage.refreshRatings()]);
      return { success: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        return {
          success: false,
          error:
            'Permissão recusada ao eliminar avaliação: confirme se as regras actualizadas do Firestore foram publicadas.'
        };
      }
      console.error('Erro ao eliminar avaliação:', error);
      return {
        success: false,
        error: 'Não foi possível eliminar a avaliação e recalcular a média.'
      };
    }
  }
}

export const ratingStorage = new RatingStorageService();
