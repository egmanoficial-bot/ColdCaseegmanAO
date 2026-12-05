import {
  collection,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  Timestamp
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { authService } from './authService';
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
 * Admin-only read service for purchase-verified ratings stored in Firestore (/ratings).
 * Strips any underlying hash/purchase metadata and never handles plaintext evaluation codes.
 */
class RatingStorageService {
  private ratings: AdminRatingRecord[] = [];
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
    return {
      // Use deterministic non-reversible UI key prefix; never expose codeHash or purchaseId
      id: `rat_${docId.slice(0, 10)}`,
      caseId: String(data.caseId || ''),
      caseNumber: String(data.caseNumber || ''),
      caseTitle: String(data.caseTitle || ''),
      rating: typeof data.rating === 'number' ? data.rating : 0,
      createdAt: toIsoString(data.createdAt)
    };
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
        this.usedCodeHashes = new Set(snapshot.docs.map((d) => d.id));
        this.ratings = snapshot.docs.map((d) =>
          this.mapDocToAdminRating(d.id, d.data() as Record<string, unknown>)
        );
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
      this.usedCodeHashes = new Set(snap.docs.map((d) => d.id));
      this.ratings = snap.docs.map((d) =>
        this.mapDocToAdminRating(d.id, d.data() as Record<string, unknown>)
      );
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
}

export const ratingStorage = new RatingStorageService();
