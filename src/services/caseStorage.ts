import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { authService } from './authService';
import { INITIAL_CASES } from '../data/initialCases';
import {
  AdminUser,
  ColdCaseItem,
  ConfidentialVault,
  PublicationStatus
} from '../types/case';

export { INITIAL_CASES };

const VOTER_STORAGE_KEY = 'coldcase_voter_id';

interface RatingSummaryMap {
  [caseId: string]: {
    ratingAverage: number;
    ratingCount: number;
    userRating: number | null;
  };
}

export interface StorageStatusInfo {
  cloudinaryConfigured: boolean;
  provider: 'cloudinary' | 'temporary_local';
}

export interface UploadResult {
  imageUrl: string;
  provider: 'cloudinary' | 'temporary_local';
  permanent: boolean;
}

function getOrCreateVoterToken(): string {
  try {
    const existing = window.localStorage.getItem(VOTER_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,128}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `v_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(VOTER_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `v_${Date.now()}`;
  }
}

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

function normalizeImageUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1000) return '';
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/')
  ) {
    if (trimmed.includes('..') || trimmed.includes('\\')) return '';
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

class CaseStorageService {
  private publicCases: ColdCaseItem[] = [];
  private adminCases: ColdCaseItem[] = [];
  private ratingsMap: RatingSummaryMap = {};
  private subscribers: (() => void)[] = [];
  private currentAuthUser: AdminUser | null = null;
  private unsubPublicSnapshot: (() => void) | null = null;
  private unsubAdminSnapshot: (() => void) | null = null;
  private seedingPromise: Promise<void> | null = null;

  constructor() {
    this.startPublicListener();
    void this.refreshRatings();

    authService.subscribe((user) => {
      const hadAdmin = !!this.currentAuthUser;
      const isNowAdmin = !!user;
      this.currentAuthUser = user;

      if (isNowAdmin && !hadAdmin) {
        this.startAdminListener();
      } else if (!isNowAdmin && hadAdmin) {
        this.cleanupAdminData();
      }
    });
  }

  public stripConfidentialVault(item: ColdCaseItem): ColdCaseItem {
    const strippedVault: ConfidentialVault = {
      culpritName: 'CLASSIFICADO // CONFIDENCIAL',
      culpritMotive: 'REVELAÇÃO SELADA NO ENVELOPE',
      howItHappened: 'Apenas no dossiê oficial completo',
      brokenAlibiProof: 'Apenas no dossiê oficial completo',
      stepByStepChronology: [
        'Passo 1: Confidencial',
        'Passo 2: Confidencial',
        'Passo 3: Confidencial'
      ]
    };
    const pdfSize =
      item.vault?.pdfFileSize ||
      ((item as unknown as { pdfSummary?: { pdfFileSize?: string } }).pdfSummary?.pdfFileSize);
    const hasPdfName =
      item.vault?.pdfFileName ||
      ((item as unknown as { pdfSummary?: { pdfFileName?: string } }).pdfSummary?.pdfFileName);

    if (hasPdfName) {
      strippedVault.pdfFileName = 'Entrega manual via WhatsApp';
    }
    if (pdfSize) {
      strippedVault.pdfFileSize = pdfSize;
    }

    const visibleEvidence = (item.evidenceImages || [])
      .filter((img) => img.isVisible !== false)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    return {
      ...item,
      evidenceImages: visibleEvidence,
      vault: strippedVault
    };
  }

  private mapFirestoreDocToCase(id: string, data: Record<string, unknown>): ColdCaseItem {
    const rawVictim = (data.victim && typeof data.victim === 'object' ? data.victim : {}) as Record<
      string,
      unknown
    >;
    const pdfSummary = (
      data.pdfSummary && typeof data.pdfSummary === 'object' ? data.pdfSummary : {}
    ) as Record<string, unknown>;
    const rawRating = this.ratingsMap[id];

    const base: ColdCaseItem = {
      id,
      caseNumber: String(data.caseNumber || 'CASO #0001'),
      title: String(data.title || 'Sem Título'),
      subtitle: String(data.subtitle || ''),
      category: (data.category as ColdCaseItem['category']) || 'Homicídio',
      status: (data.status as PublicationStatus) || 'RASCUNHO',
      featured: Boolean(data.featured),
      coverImage: normalizeImageUrl(data.coverImage),
      victim: {
        name: String(rawVictim.name || 'Desconhecido'),
        age: typeof rawVictim.age === 'number' ? rawVictim.age : 40,
        occupation: String(rawVictim.occupation || ''),
        biography: String(rawVictim.biography || ''),
        photoUrl: normalizeImageUrl(rawVictim.photoUrl)
      },
      countryRegion: String(data.countryRegion || 'Internacional'),
      location: String(data.location || ''),
      crimeDate: String(data.crimeDate || ''),
      shortSummary: String(data.shortSummary || ''),
      fullDescription: String(data.fullDescription || ''),
      difficulty: (data.difficulty as ColdCaseItem['difficulty']) || 'Intermédio',
      estimatedDuration: String(data.estimatedDuration || '90 - 120 min'),
      playerCount: String(data.playerCount || '1 - 4 Jogadores'),
      priceKz: typeof data.priceKz === 'number' ? data.priceKz : 2500,
      evidenceImages: Array.isArray(data.evidenceImages) ? data.evidenceImages : [],
      investigationDocs: Array.isArray(data.investigationDocs) ? data.investigationDocs : [],
      includedItems: Array.isArray(data.includedItems) ? data.includedItems : [],
      vault: {
        pdfFileName: String(pdfSummary.pdfFileName || 'Entrega manual via WhatsApp'),
        pdfFileSize: String(pdfSummary.pdfFileSize || '2.4 MB'),
        culpritName: 'CLASSIFICADO // CONFIDENCIAL',
        culpritMotive: 'REVELAÇÃO SELADA NO ENVELOPE',
        howItHappened: 'Apenas no dossiê oficial completo',
        brokenAlibiProof: 'Apenas no dossiê oficial completo',
        stepByStepChronology: [
          'Passo 1: Confidencial',
          'Passo 2: Confidencial',
          'Passo 3: Confidencial'
        ]
      },
      ratingAverage: rawRating?.ratingAverage ?? 0,
      ratingCount: rawRating?.ratingCount ?? 0,
      userRating: rawRating?.userRating ?? null,
      createdAt: toIsoString(data.createdAt),
      updatedAt: toIsoString(data.updatedAt)
    };

    return base;
  }

  private applyRatingsToCaseList(list: ColdCaseItem[]): ColdCaseItem[] {
    return list.map((c) => {
      const r = this.ratingsMap[c.id];
      if (!r) return c;
      return {
        ...c,
        ratingAverage: r.ratingAverage,
        ratingCount: r.ratingCount,
        userRating: r.userRating
      };
    });
  }

  public async refreshRatings(): Promise<void> {
    try {
      const res = await fetch('/api/ratings', {
        headers: {
          'x-voter-token': getOrCreateVoterToken()
        },
        credentials: 'include'
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data && typeof data.ratings === 'object') {
        this.ratingsMap = data.ratings as RatingSummaryMap;
        this.publicCases = this.applyRatingsToCaseList(this.publicCases);
        this.adminCases = this.applyRatingsToCaseList(this.adminCases);
        this.notifySubscribers();
      }
    } catch {
      // Non-blocking: ratings default to 0 if temporarily unreachable
    }
  }

  private startPublicListener(): void {
    if (this.unsubPublicSnapshot) {
      this.unsubPublicSnapshot();
    }
    const q = query(collection(db, 'cases'), where('status', '==', 'PUBLICADO'));
    this.unsubPublicSnapshot = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          // Fallback to stripped starter catalog only before first admin login populates Firestore
          const fallback = INITIAL_CASES.filter((c) => c.status === 'PUBLICADO').map((c) =>
            this.stripConfidentialVault(c)
          );
          this.publicCases = this.applyRatingsToCaseList(fallback);
        } else {
          const loaded = snapshot.docs
            .map((d) =>
              this.stripConfidentialVault(
                this.mapFirestoreDocToCase(d.id, d.data() as Record<string, unknown>)
              )
            )
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          this.publicCases = this.applyRatingsToCaseList(loaded);
        }
        this.notifySubscribers();
      },
      (error) => {
        console.warn('Erro ao sincronizar catálogo público no Firestore:', error);
        if (this.publicCases.length === 0) {
          const fallback = INITIAL_CASES.filter((c) => c.status === 'PUBLICADO').map((c) =>
            this.stripConfidentialVault(c)
          );
          this.publicCases = this.applyRatingsToCaseList(fallback);
          this.notifySubscribers();
        }
      }
    );
  }

  private startAdminListener(): void {
    if (this.unsubAdminSnapshot) {
      this.unsubAdminSnapshot();
    }
    this.unsubAdminSnapshot = onSnapshot(
      collection(db, 'cases'),
      (snapshot) => {
        if (snapshot.empty) {
          void this.ensureInitialCasesSeeded();
          return;
        }
        const loaded = snapshot.docs
          .map((d) => this.mapFirestoreDocToCase(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        this.adminCases = this.applyRatingsToCaseList(loaded);
        this.notifySubscribers();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'cases');
      }
    );
  }

  private async ensureInitialCasesSeeded(): Promise<void> {
    if (this.seedingPromise) return this.seedingPromise;
    this.seedingPromise = this.seedInitialCases().finally(() => {
      this.seedingPromise = null;
    });
    return this.seedingPromise;
  }

  public async refreshPublicCases(): Promise<void> {
    await this.refreshRatings();
    try {
      const q = query(collection(db, 'cases'), where('status', '==', 'PUBLICADO'));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const loaded = snap.docs
          .map((d) =>
            this.stripConfidentialVault(
              this.mapFirestoreDocToCase(d.id, d.data() as Record<string, unknown>)
            )
          )
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        this.publicCases = this.applyRatingsToCaseList(loaded);
        this.notifySubscribers();
      }
    } catch (err) {
      console.warn('Aviso ao atualizar casos públicos:', err);
    }
  }

  public async refreshAdminCases(): Promise<void> {
    if (!authService.isAuthenticated()) return;
    try {
      const snap = await getDocs(collection(db, 'cases'));
      if (snap.empty) {
        await this.ensureInitialCasesSeeded();
        return;
      }
      const loaded = snap.docs
        .map((d) => this.mapFirestoreDocToCase(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      this.adminCases = this.applyRatingsToCaseList(loaded);
      this.notifySubscribers();
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'cases');
    }
  }

  public cleanupAdminData(): void {
    if (this.unsubAdminSnapshot) {
      this.unsubAdminSnapshot();
      this.unsubAdminSnapshot = null;
    }
    this.adminCases = [];
    this.notifySubscribers();
  }

  public subscribe(callback: () => void): () => void {
    this.subscribers.push(callback);
    return () => {
      this.subscribers = this.subscribers.filter((cb) => cb !== callback);
    };
  }

  private notifySubscribers() {
    this.subscribers.forEach((cb) => {
      try {
        cb();
      } catch (e) {
        console.error(e);
      }
    });
  }

  public getPublicCases(): ColdCaseItem[] {
    return [...this.publicCases];
  }

  public getPublicCaseById(id: string): ColdCaseItem | null {
    const found = this.publicCases.find((c) => c.id === id);
    return found ? { ...found } : null;
  }

  public getFeaturedPublicCase(): ColdCaseItem | null {
    const featured = this.publicCases.find((c) => c.featured);
    if (featured) return { ...featured };
    return this.publicCases.length > 0 ? { ...this.publicCases[0] } : null;
  }

  public getAdminAllCases(): ColdCaseItem[] {
    if (!this.currentAuthUser) return [];
    return [...this.adminCases];
  }

  public getAdminCaseById(id: string): ColdCaseItem | null {
    if (!this.currentAuthUser) return null;
    const found = this.adminCases.find((c) => c.id === id);
    return found ? { ...found } : null;
  }

  public async rateCase(
    caseId: string,
    stars: number
  ): Promise<{
    success: boolean;
    ratingAverage?: number;
    ratingCount?: number;
    userRating?: number;
    error?: string;
    alreadyRated?: boolean;
  }> {
    try {
      const res = await fetch(`/api/cases/${encodeURIComponent(caseId)}/rate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          'x-voter-token': getOrCreateVoterToken()
        },
        credentials: 'include',
        body: JSON.stringify({ stars })
      });
      const data = await res.json();

      if (res.status === 409 && data.alreadyRated) {
        this.updateCaseRatingInMemory(caseId, data.ratingAverage, data.ratingCount, data.userRating);
        return {
          success: false,
          alreadyRated: true,
          ratingAverage: data.ratingAverage,
          ratingCount: data.ratingCount,
          userRating: data.userRating,
          error: data.error
        };
      }

      if (!res.ok) {
        return {
          success: false,
          error: data.error || 'Não foi possível registar a sua classificação.'
        };
      }

      this.updateCaseRatingInMemory(caseId, data.ratingAverage, data.ratingCount, data.userRating);
      return {
        success: true,
        ratingAverage: data.ratingAverage,
        ratingCount: data.ratingCount,
        userRating: data.userRating
      };
    } catch {
      return {
        success: false,
        error: 'Erro de ligação ao enviar a sua classificação.'
      };
    }
  }

  private updateCaseRatingInMemory(
    caseId: string,
    ratingAverage?: number,
    ratingCount?: number,
    userRating?: number
  ) {
    this.ratingsMap[caseId] = {
      ratingAverage: ratingAverage ?? this.ratingsMap[caseId]?.ratingAverage ?? 0,
      ratingCount: ratingCount ?? this.ratingsMap[caseId]?.ratingCount ?? 0,
      userRating: userRating ?? this.ratingsMap[caseId]?.userRating ?? null
    };
    this.publicCases = this.applyRatingsToCaseList(this.publicCases);
    this.adminCases = this.applyRatingsToCaseList(this.adminCases);
    this.notifySubscribers();
  }

  public async fetchConfidentialVault(caseId: string): Promise<ConfidentialVault | null> {
    if (!this.currentAuthUser) return null;
    const vaultPath = `cases/${caseId}/vault/secret`;
    try {
      const snap = await getDoc(doc(db, 'cases', caseId, 'vault', 'secret'));
      if (!snap.exists()) return null;
      return snap.data() as ConfidentialVault;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, vaultPath);
    }
  }

  private buildFirestoreCasePayload(
    caseId: string,
    data: Omit<ColdCaseItem, 'id' | 'createdAt' | 'updatedAt'>,
    createdAtValue: unknown
  ) {
    return {
      id: caseId,
      caseNumber: String(data.caseNumber || 'CASO #0001').slice(0, 40),
      title: String(data.title || 'Novo Inquérito').slice(0, 180),
      subtitle: String(data.subtitle || '').slice(0, 240),
      category: data.category,
      status: data.status,
      featured: Boolean(data.featured),
      coverImage: normalizeImageUrl(data.coverImage),
      victim: {
        name: String(data.victim?.name || 'Desconhecido').slice(0, 140),
        age: Math.max(0, Math.min(130, Math.round(Number(data.victim?.age) || 40))),
        occupation: String(data.victim?.occupation || '').slice(0, 140),
        biography: String(data.victim?.biography || '').slice(0, 2000),
        photoUrl: normalizeImageUrl(data.victim?.photoUrl)
      },
      countryRegion: String(data.countryRegion || 'Internacional').slice(0, 80),
      location: String(data.location || '').slice(0, 200),
      crimeDate: String(data.crimeDate || '').slice(0, 120),
      shortSummary: String(data.shortSummary || '').slice(0, 1500),
      fullDescription: String(data.fullDescription || '').slice(0, 6000),
      difficulty: data.difficulty,
      estimatedDuration: String(data.estimatedDuration || '90 - 120 min').slice(0, 80),
      playerCount: String(data.playerCount || '1 - 4 Jogadores').slice(0, 100),
      priceKz: Math.max(0, Math.min(10000000, Math.round(Number(data.priceKz) || 2500))),
      evidenceImages: (data.evidenceImages || []).slice(0, 40).map((img, idx) => ({
        id: String(img.id || `ev-${Date.now()}-${idx}`).slice(0, 80),
        title: String(img.title || `Evidência ${idx + 1}`).slice(0, 160),
        tag: String(img.tag || 'PERÍCIA').slice(0, 60),
        caption: String(img.caption || '').slice(0, 500),
        imageUrl: normalizeImageUrl(img.imageUrl),
        isVisible: img.isVisible !== false,
        order: typeof img.order === 'number' ? img.order : idx
      })),
      investigationDocs: (data.investigationDocs || []).slice(0, 20).map((d, idx) => ({
        id: String(d.id || `doc-${idx + 1}`).slice(0, 80),
        title: String(d.title || 'Documento Pericial').slice(0, 180),
        category: d.category,
        previewSnippet: String(d.previewSnippet || '').slice(0, 600),
        securityLevel: d.securityLevel
      })),
      includedItems: (data.includedItems || []).slice(0, 30).map((s) => String(s).slice(0, 200)),
      pdfSummary: {
        pdfFileName: 'Entrega manual via WhatsApp',
        pdfFileSize: String(data.vault?.pdfFileSize || '2.4 MB').slice(0, 60)
      },
      createdAt: createdAtValue,
      updatedAt: serverTimestamp()
    };
  }

  private buildFirestoreVaultPayload(caseId: string, vault?: ConfidentialVault) {
    return {
      caseId,
      pdfFileName: String(vault?.pdfFileName || 'Manual_Completo_Inquerito.pdf').slice(0, 180),
      pdfFileSize: String(vault?.pdfFileSize || '2.4 MB').slice(0, 60),
      culpritName: String(vault?.culpritName || 'Autor Sob Segredo de Justiça').slice(0, 200),
      culpritMotive: String(vault?.culpritMotive || 'Motivo apurado nos autos.').slice(0, 600),
      howItHappened: String(vault?.howItHappened || 'Dinâmica e cronologia do crime.').slice(0, 5000),
      brokenAlibiProof: String(vault?.brokenAlibiProof || 'Prova que desmonta o álibi.').slice(0, 1500),
      stepByStepChronology: Array.isArray(vault?.stepByStepChronology)
        ? vault.stepByStepChronology.slice(0, 30).map((s) => String(s).slice(0, 500))
        : [],
      adminPrivateNotes: String(vault?.adminPrivateNotes || '').slice(0, 2000),
      updatedAt: serverTimestamp()
    };
  }

  public async createCase(
    newCaseData: Omit<ColdCaseItem, 'id' | 'createdAt' | 'updatedAt'> & { clientCaseId?: string }
  ): Promise<ColdCaseItem> {
    if (!authService.isAuthenticated()) {
      throw new Error('Sessão de administrador expirada.');
    }

    const requestedId = typeof newCaseData.clientCaseId === 'string' ? newCaseData.clientCaseId.trim() : '';
    const caseId =
      requestedId && /^[a-zA-Z0-9_-]{1,80}$/.test(requestedId) ? requestedId : `case-${Date.now()}`;

    const casePath = `cases/${caseId}`;
    try {
      const publicPayload = this.buildFirestoreCasePayload(caseId, newCaseData, serverTimestamp());
      await setDoc(doc(db, 'cases', caseId), publicPayload);

      if (newCaseData.vault) {
        const vaultPayload = this.buildFirestoreVaultPayload(caseId, newCaseData.vault);
        await setDoc(doc(db, 'cases', caseId, 'vault', 'secret'), vaultPayload);
      }

      if (newCaseData.featured) {
        await this.clearOtherFeaturedCases(caseId);
      }
      await this.refreshAdminCases();
      const nowIso = new Date().toISOString();
      return {
        ...newCaseData,
        id: caseId,
        createdAt: nowIso,
        updatedAt: nowIso
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, casePath);
    }
  }

  public async updateCase(
    id: string,
    updates: Partial<ColdCaseItem>
  ): Promise<ColdCaseItem | null> {
    if (!authService.isAuthenticated()) {
      throw new Error('Sessão de administrador expirada.');
    }

    const caseRef = doc(db, 'cases', id);
    const casePath = `cases/${id}`;
    try {
      const existingSnap = await getDoc(caseRef);
      if (!existingSnap.exists()) {
        throw new Error('Caso não encontrado no arquivo.');
      }
      const existingData = existingSnap.data() as Record<string, unknown>;
      const existingCase = this.mapFirestoreDocToCase(id, existingData);

      const mergedInput: Omit<ColdCaseItem, 'id' | 'createdAt' | 'updatedAt'> = {
        ...existingCase,
        ...updates,
        victim: {
          ...existingCase.victim,
          ...(updates.victim || {})
        },
        vault: updates.vault || existingCase.vault
      };

      const payload = this.buildFirestoreCasePayload(
        id,
        mergedInput,
        existingData.createdAt || serverTimestamp()
      );
      await setDoc(caseRef, payload);

      if (updates.vault) {
        const vaultPayload = this.buildFirestoreVaultPayload(id, updates.vault);
        await setDoc(doc(db, 'cases', id, 'vault', 'secret'), vaultPayload);
      }

      if (mergedInput.featured) {
        await this.clearOtherFeaturedCases(id);
      }
      await this.refreshAdminCases();
      return {
        ...mergedInput,
        id,
        createdAt: existingCase.createdAt,
        updatedAt: new Date().toISOString()
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, casePath);
    }
  }

  public async setCaseStatus(id: string, status: PublicationStatus): Promise<boolean> {
    if (!authService.isAuthenticated()) return false;
    try {
      await updateDoc(doc(db, 'cases', id), {
        status,
        updatedAt: serverTimestamp()
      });
      await this.refreshAdminCases();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `cases/${id}`);
    }
  }

  private async clearOtherFeaturedCases(activeId: string): Promise<void> {
    const snap = await getDocs(collection(db, 'cases'));
    const batch = writeBatch(db);
    let hasUpdates = false;
    for (const docSnap of snap.docs) {
      if (docSnap.id !== activeId && Boolean(docSnap.data()?.featured)) {
        batch.update(docSnap.ref, {
          featured: false,
          updatedAt: serverTimestamp()
        });
        hasUpdates = true;
      }
    }
    if (hasUpdates) {
      await batch.commit();
    }
  }

  public async setFeaturedCase(id: string): Promise<boolean> {
    if (!authService.isAuthenticated()) return false;
    try {
      const snap = await getDocs(collection(db, 'cases'));
      const batch = writeBatch(db);
      for (const docSnap of snap.docs) {
        batch.update(docSnap.ref, {
          featured: docSnap.id === id,
          updatedAt: serverTimestamp()
        });
      }
      await batch.commit();
      await this.refreshAdminCases();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `cases/${id}`);
    }
  }

  public async deleteCase(id: string): Promise<boolean> {
    if (!authService.isAuthenticated()) return false;
    try {
      const snap = await getDoc(doc(db, 'cases', id));
      const urlsToClean: string[] = [];
      if (snap.exists()) {
        const data = snap.data() as Record<string, unknown>;
        if (typeof data.coverImage === 'string') urlsToClean.push(data.coverImage);
        const victim = (data.victim || {}) as Record<string, unknown>;
        if (typeof victim.photoUrl === 'string') urlsToClean.push(victim.photoUrl);
        if (Array.isArray(data.evidenceImages)) {
          for (const img of data.evidenceImages) {
            if (img && typeof img.imageUrl === 'string') urlsToClean.push(img.imageUrl);
          }
        }
      }

      try {
        await deleteDoc(doc(db, 'cases', id, 'vault', 'secret'));
      } catch {
        // Ignore if vault subdocument does not exist
      }
      await deleteDoc(doc(db, 'cases', id));

      for (const imgUrl of urlsToClean) {
        await this.deleteStorageImage(imgUrl);
      }

      await this.refreshAdminCases();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `cases/${id}`);
    }
  }

  public async getStorageStatus(): Promise<StorageStatusInfo> {
    const token = await authService.getAuthToken();
    if (!token) {
      return { cloudinaryConfigured: false, provider: 'temporary_local' };
    }
    try {
      const res = await fetch('/api/storage/status', {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!res.ok) {
        return { cloudinaryConfigured: false, provider: 'temporary_local' };
      }
      return (await res.json()) as StorageStatusInfo;
    } catch {
      return { cloudinaryConfigured: false, provider: 'temporary_local' };
    }
  }

  public async uploadPresentationImageWithMeta(
    caseId: string,
    file: File,
    prefix: 'cover' | 'evidence' = 'evidence'
  ): Promise<UploadResult> {
    const token = await authService.getAuthToken();
    if (!token) {
      throw new Error('Faça login como administrador para carregar imagens.');
    }

    if (!file.type || !file.type.startsWith('image/')) {
      throw new Error(
        'Apenas imagens (JPG, PNG, WEBP, GIF) são autorizadas para a apresentação do caso.'
      );
    }

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.pdf') || file.type.includes('pdf')) {
      throw new Error(
        'Uploads de PDFs completos são expressamente proibidos no armazenamento de imagens.'
      );
    }

    const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_IMAGE_SIZE) {
      throw new Error(
        `A imagem ultrapassa o limite de 5 MB permitidos (tamanho: ${(file.size / (1024 * 1024)).toFixed(1)} MB).`
      );
    }

    const url = `/api/upload?caseId=${encodeURIComponent(caseId)}&prefix=${encodeURIComponent(prefix)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': file.type,
        'X-File-Name': encodeURIComponent(file.name),
        'X-Requested-With': 'XMLHttpRequest',
        Authorization: `Bearer ${token}`
      },
      body: file
    });

    const data = await res.json();
    if (!res.ok || !data.imageUrl) {
      throw new Error(data.error || 'Erro ao carregar a imagem para o servidor.');
    }

    return {
      imageUrl: data.imageUrl as string,
      provider: data.provider === 'cloudinary' ? 'cloudinary' : 'temporary_local',
      permanent: Boolean(data.permanent)
    };
  }

  public async uploadPresentationImage(
    caseId: string,
    file: File,
    prefix: 'cover' | 'evidence' = 'evidence'
  ): Promise<string> {
    const result = await this.uploadPresentationImageWithMeta(caseId, file, prefix);
    return result.imageUrl;
  }

  public async deleteStorageImage(imageUrl: string): Promise<void> {
    const token = await authService.getAuthToken();
    if (!token || !imageUrl) return;
    const isManagedUpload =
      imageUrl.startsWith('/uploads/public_previews/') ||
      imageUrl.includes('res.cloudinary.com/');
    if (!isManagedUpload) return;

    try {
      await fetch('/api/uploads', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ imageUrl })
      });
    } catch (e) {
      console.warn('Aviso ao remover imagem antiga:', e);
    }
  }

  public async seedInitialCases(): Promise<void> {
    if (!authService.isAuthenticated()) return;
    try {
      const existingSnap = await getDocs(collection(db, 'cases'));
      const existingIds = new Set(existingSnap.docs.map((d) => d.id));

      for (const item of INITIAL_CASES) {
        if (!existingIds.has(item.id)) {
          const publicPayload = this.buildFirestoreCasePayload(
            item.id,
            item,
            serverTimestamp()
          );
          await setDoc(doc(db, 'cases', item.id), publicPayload);
          if (item.vault) {
            const vaultPayload = this.buildFirestoreVaultPayload(item.id, item.vault);
            await setDoc(doc(db, 'cases', item.id, 'vault', 'secret'), vaultPayload);
          }
        }
      }
      await this.refreshAdminCases();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'cases');
    }
  }
}

export const caseStorage = new CaseStorageService();
