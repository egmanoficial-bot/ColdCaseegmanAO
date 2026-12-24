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
  writeBatch
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { authService } from './authService';
import { caseStorage } from './caseStorage';
import { ratingStorage } from './ratingStorage';
import {
  CreatedPurchaseResult,
  CreatePurchaseInput,
  PurchaseAccessType,
  PurchaseRecord
} from '../types/case';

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

interface GeneratedCodeResponse {
  purchaseId: string;
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  customerName: string;
  amountPaidKz: number;
  evaluationCode: string;
  codeHash: string;
}

class PurchaseStorageService {
  private purchases: PurchaseRecord[] = [];
  private subscribers: (() => void)[] = [];
  private unsubSnapshot: (() => void) | null = null;
  private permissionError: string | null = null;
  // Kept strictly in volatile browser memory during the active admin session; never saved to Firestore or localStorage
  private sessionGeneratedCodes = new Map<string, string>();

  constructor() {
    authService.subscribe((user) => {
      if (user) {
        this.startAdminListener();
      } else {
        this.cleanup();
      }
    });
  }

  private mapDocToPurchase(id: string, data: Record<string, unknown>): PurchaseRecord {
    const rawAccess = data.accessType;
    const accessType: PurchaseAccessType =
      rawAccess === 'GAME' || rawAccess === 'BOTH' || rawAccess === 'PDF'
        ? rawAccess
        : 'PDF';
    return {
      id,
      caseId: String(data.caseId || ''),
      caseNumber: String(data.caseNumber || ''),
      caseTitle: String(data.caseTitle || ''),
      customerName: String(data.customerName || ''),
      amountPaidKz: typeof data.amountPaidKz === 'number' ? data.amountPaidKz : 0,
      accessType,
      codeHash: String(data.codeHash || ''),
      codeUsed: Boolean(data.codeUsed),
      createdByUid: String(data.createdByUid || ''),
      createdByEmail: String(data.createdByEmail || ''),
      createdAt: toIsoString(data.createdAt),
      updatedAt: toIsoString(data.updatedAt)
    };
  }

  private startAdminListener(): void {
    if (!authService.isAuthenticated()) return;
    if (this.unsubSnapshot) {
      this.unsubSnapshot();
    }

    const q = query(collection(db, 'purchases'), orderBy('createdAt', 'desc'));
    this.unsubSnapshot = onSnapshot(
      q,
      (snapshot) => {
        this.permissionError = null;
        this.purchases = snapshot.docs.map((d) =>
          this.mapDocToPurchase(d.id, d.data() as Record<string, unknown>)
        );
        this.notifySubscribers();
      },
      (error) => {
        const message = error instanceof Error ? error.message : String(error);
        if (message.toLowerCase().includes('permission')) {
          this.permissionError =
            'As regras actualizadas do Firestore (/purchases e /purchaseCodes) ainda precisam de ser publicadas na Consola do Firebase.';
          this.notifySubscribers();
          return;
        }
        handleFirestoreError(error, OperationType.LIST, 'purchases');
      }
    );
  }

  public cleanup(): void {
    if (this.unsubSnapshot) {
      this.unsubSnapshot();
      this.unsubSnapshot = null;
    }
    this.purchases = [];
    this.sessionGeneratedCodes.clear();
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

  public getPurchases(): PurchaseRecord[] {
    if (!authService.isAuthenticated()) return [];
    return [...this.purchases];
  }

  public getSessionCode(purchaseId: string): string | null {
    if (!authService.isAuthenticated()) return null;
    return this.sessionGeneratedCodes.get(purchaseId) ?? null;
  }

  public getPermissionError(): string | null {
    return this.permissionError;
  }

  public async refreshPurchases(): Promise<void> {
    if (!authService.isAuthenticated()) return;
    try {
      const q = query(collection(db, 'purchases'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      this.permissionError = null;
      this.purchases = snap.docs.map((d) =>
        this.mapDocToPurchase(d.id, d.data() as Record<string, unknown>)
      );
      this.notifySubscribers();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.toLowerCase().includes('permission')) {
        this.permissionError =
          'As regras actualizadas do Firestore (/purchases e /purchaseCodes) ainda precisam de ser publicadas na Consola do Firebase.';
        this.notifySubscribers();
        return;
      }
      handleFirestoreError(error, OperationType.LIST, 'purchases');
    }
  }

  private async requestServerGeneratedCode(
    input: CreatePurchaseInput,
    token: string
  ): Promise<GeneratedCodeResponse> {
    const res = await fetch('/api/admin/purchases/generate-code', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        caseId: input.caseId,
        caseNumber: input.caseNumber,
        caseTitle: input.caseTitle,
        customerName: (input.customerName || '').trim().slice(0, 140),
        amountPaidKz: Math.max(0, Math.min(10000000, Math.round(Number(input.amountPaidKz) || 0)))
      })
    });

    const data = await res.json();
    if (!res.ok || !data.evaluationCode || !data.codeHash || !data.purchaseId) {
      throw new Error(data.error || 'Não foi possível gerar o código seguro no servidor.');
    }
    return data as GeneratedCodeResponse;
  }

  public async createPurchase(input: CreatePurchaseInput): Promise<CreatedPurchaseResult> {
    if (!authService.isAuthenticated() || !auth.currentUser) {
      throw new Error('Sessão de administrador necessária para registar compras.');
    }

    const token = await authService.getAuthToken();
    if (!token) {
      throw new Error('Token de administrador expirado. Faça login novamente.');
    }

    const adminUid = auth.currentUser.uid;
    const adminEmail = (auth.currentUser.email || '').trim();
    if (!adminUid || !adminEmail) {
      throw new Error('Dados da conta de administrador indisponíveis.');
    }

    // Ensure the parent case document exists in Firestore before enforcing exists(/cases/{caseId})
    const caseSnap = await getDoc(doc(db, 'cases', input.caseId));
    if (!caseSnap.exists()) {
      throw new Error('O caso seleccionado não existe no Firestore.');
    }

    let lastError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const generated = await this.requestServerGeneratedCode(input, token);
      // Key /purchaseCodes strictly by SHA-256 codeHash (never plaintext evaluationCode)
      const codeRef = doc(db, 'purchaseCodes', generated.codeHash);
      const existingCodeSnap = await getDoc(codeRef);
      if (existingCodeSnap.exists()) {
        continue;
      }

      const accessType: PurchaseAccessType =
        input.accessType === 'GAME' || input.accessType === 'BOTH' ? input.accessType : 'PDF';

      const purchaseRef = doc(db, 'purchases', generated.purchaseId);
      const batch = writeBatch(db);

      batch.set(purchaseRef, {
        id: generated.purchaseId,
        caseId: generated.caseId,
        caseNumber: generated.caseNumber.slice(0, 40),
        caseTitle: generated.caseTitle.slice(0, 180),
        customerName: generated.customerName.slice(0, 140),
        amountPaidKz: generated.amountPaidKz,
        accessType,
        codeHash: generated.codeHash,
        codeUsed: false,
        createdByUid: adminUid,
        createdByEmail: adminEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      batch.set(codeRef, {
        codeHash: generated.codeHash,
        purchaseId: generated.purchaseId,
        caseId: generated.caseId,
        accessType,
        used: false,
        createdByUid: adminUid,
        createdAt: serverTimestamp()
      });

      try {
        await batch.commit();
        this.permissionError = null;
        this.sessionGeneratedCodes.set(generated.purchaseId, generated.evaluationCode);
        await this.refreshPurchases();

        const nowIso = new Date().toISOString();
        const purchase: PurchaseRecord = {
          id: generated.purchaseId,
          caseId: generated.caseId,
          caseNumber: generated.caseNumber,
          caseTitle: generated.caseTitle,
          customerName: generated.customerName,
          amountPaidKz: generated.amountPaidKz,
          accessType,
          codeHash: generated.codeHash,
          codeUsed: false,
          createdByUid: adminUid,
          createdByEmail: adminEmail,
          createdAt: nowIso,
          updatedAt: nowIso
        };

        return {
          purchase,
          evaluationCode: generated.evaluationCode
        };
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes('permission')) {
          handleFirestoreError(err, OperationType.CREATE, `purchases/${generated.purchaseId}`);
        }
      }
    }

    handleFirestoreError(lastError, OperationType.CREATE, 'purchases');
  }

  public async deletePurchase(
    purchase: PurchaseRecord
  ): Promise<{ success: boolean; ratingRemoved: boolean; error?: string }> {
    if (!authService.isAuthenticated()) {
      return {
        success: false,
        ratingRemoved: false,
        error: 'Sessão de administrador necessária para eliminar registos de compra.'
      };
    }

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'purchases', purchase.id));
      if (purchase.codeHash) {
        // Also revoke permanent game access if the code had already been redeemed
        try {
          const codeSnap = await getDoc(doc(db, 'purchaseCodes', purchase.codeHash));
          if (codeSnap.exists()) {
            const usedByUid = codeSnap.data()?.usedByUid;
            if (typeof usedByUid === 'string' && usedByUid.trim() && purchase.caseId) {
              batch.delete(doc(db, 'gameAccess', `${purchase.caseId}__${usedByUid.trim()}`));
            }
          }
        } catch {
          // Non-blocking fallback
        }
        batch.delete(doc(db, 'purchaseCodes', purchase.codeHash));
      }

      let ratingRemoved = false;
      if (purchase.codeHash && purchase.caseId) {
        ratingRemoved = await ratingStorage.prepareDeleteRatingOps(
          batch,
          purchase.codeHash,
          purchase.caseId
        );
      }

      await batch.commit();
      this.sessionGeneratedCodes.delete(purchase.id);

      await Promise.all([
        this.refreshPurchases(),
        ratingStorage.refreshRatings(),
        caseStorage.refreshRatings()
      ]);

      return { success: true, ratingRemoved };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('permission')) {
        return {
          success: false,
          ratingRemoved: false,
          error:
            'Permissão recusada ao eliminar o código/compra: confirme se as regras actualizadas do Firestore foram publicadas.'
        };
      }
      console.error('Erro ao eliminar compra e código:', error);
      return {
        success: false,
        ratingRemoved: false,
        error: 'Não foi possível eliminar o registo da compra e o código.'
      };
    }
  }
}

export const purchaseStorage = new PurchaseStorageService();
