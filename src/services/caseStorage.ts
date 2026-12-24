import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { authService } from './authService';
import { CASE_CATEGORIES, AdminUser, CaseDifficulty, ColdCaseItem, ConfidentialVault, PublicationStatus, VictimProfile } from '../types/case';
import {
  formatPlayersLabel,
  isNeutralPlaceholderVictimName,
  normalizeCaseCategory,
  parsePlayerRange
} from '../utils/caseStyles';
import { isCasePubliclyVisible, isRawFirestoreCaseLive } from '../utils/schedule';
import { isPromotionalCase } from '../utils/currency';

interface RatingSummaryMap {
  [caseId: string]: {
    ratingAverage: number;
    ratingCount: number;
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

function normalizeCaseDifficulty(raw: unknown): CaseDifficulty {
  const val = typeof raw === 'string' ? raw.trim() : '';
  const lower = val.toLowerCase();
  if (lower === 'fácil' || lower === 'facil') return 'Fácil';
  if (lower === 'extremo' || lower === 'extreme') return 'Extremo';
  if (lower === 'difícil' || lower === 'dificil') return 'Difícil';
  if (lower === 'pericial') return 'Pericial';
  if (lower === 'normal' || lower === 'intermédio' || lower === 'intermedio') return 'Intermédio';
  return 'Intermédio';
}

function normalizeSingleVictim(raw: unknown, idx = 0): VictimProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  const name = typeof v.name === 'string' ? v.name.trim().slice(0, 140) : '';
  if (!name || isNeutralPlaceholderVictimName(name)) {
    return null;
  }
  const rawAge = typeof v.age === 'number' && Number.isFinite(v.age) ? Math.round(v.age) : null;
  const age = rawAge !== null && rawAge > 0 ? Math.min(130, rawAge) : null;

  return {
    id:
      typeof v.id === 'string' && v.id.trim()
        ? v.id.trim().slice(0, 80)
        : `victim-${idx + 1}`,
    name,
    age,
    occupation: typeof v.occupation === 'string' ? v.occupation.trim().slice(0, 140) : '',
    biography: typeof v.biography === 'string' ? v.biography.trim().slice(0, 3000) : '',
    circumstances: typeof v.circumstances === 'string' ? v.circumstances.trim().slice(0, 2000) : '',
    crimeDate: typeof v.crimeDate === 'string' ? v.crimeDate.trim().slice(0, 120) : '',
    location: typeof v.location === 'string' ? v.location.trim().slice(0, 200) : '',
    photoUrl: normalizeImageUrl(v.photoUrl)
  };
}

function extractNormalizedVictims(data: {
  victims?: unknown;
  victim?: unknown;
}): VictimProfile[] {
  if (Array.isArray(data.victims)) {
    return data.victims
      .map((entry, idx) => normalizeSingleVictim(entry, idx))
      .filter((entry): entry is VictimProfile => entry !== null);
  }
  const legacySingle = normalizeSingleVictim(data.victim, 0);
  return legacySingle ? [legacySingle] : [];
}

class CaseStorageService {
  private publicCases: ColdCaseItem[] = [];
  private publishedStatusCases: ColdCaseItem[] = [];
  private dueScheduledCases: ColdCaseItem[] = [];
  private adminCases: ColdCaseItem[] = [];
  private ratingsMap: RatingSummaryMap = {};
  private subscribers: (() => void)[] = [];
  private currentAuthUser: AdminUser | null = null;
  private unsubPublicSnapshot: (() => void) | null = null;
  private unsubAdminSnapshot: (() => void) | null = null;
  private unsubRatingSummarySnapshot: (() => void) | null = null;
  private hasMigratedLegacyCategories = false;
  private serverClockOffsetMs = 0;
  private hasSyncedServerClock = false;
  private nextScheduledTimer: ReturnType<typeof setTimeout> | null = null;
  private promotingScheduledIds = new Set<string>();

  constructor() {
    this.startPublicListener();
    this.startRatingSummariesListener();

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

  private async syncServerClockOffset(): Promise<void> {
    if (this.hasSyncedServerClock || typeof window === 'undefined') return;
    try {
      const startedAt = Date.now();
      const resp = await fetch('/api/time', { cache: 'no-store' });
      if (!resp.ok) return;
      const data = (await resp.json()) as { nowMs?: unknown };
      const endedAt = Date.now();
      if (typeof data.nowMs === 'number' && Number.isFinite(data.nowMs)) {
        const midpointLocal = startedAt + Math.round((endedAt - startedAt) / 2);
        this.serverClockOffsetMs = data.nowMs - midpointLocal;
        this.hasSyncedServerClock = true;
      }
    } catch {
      // Fallback to local clock offset 0
    }
  }

  public getApproxServerNowMs(): number {
    return Date.now() + this.serverClockOffsetMs;
  }

  private rebuildPublicCases(): void {
    const nowMs = this.getApproxServerNowMs();
    const merged = new Map<string, ColdCaseItem>();
    for (const c of this.publishedStatusCases) {
      merged.set(c.id, c);
    }
    for (const c of this.dueScheduledCases) {
      if (isCasePubliclyVisible(c, nowMs) && !merged.has(c.id)) {
        merged.set(c.id, c);
      }
    }
    const list = Array.from(merged.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    this.publicCases = this.applyRatingsToCaseList(list);
    this.notifySubscribers();
  }

  private async fetchDueScheduledCases(): Promise<void> {
    try {
      await this.syncServerClockOffset();
      // 5s safety margin ensures queryTimestamp <= Firestore request.time even with minor NTP drift
      const safeNowMs = this.getApproxServerNowMs() - 5000;
      const q = query(
        collection(db, 'cases'),
        where('publicFrom', '<=', Timestamp.fromMillis(safeNowMs))
      );
      const snap = await getDocs(q);
      const exactNowMs = this.getApproxServerNowMs();
      this.dueScheduledCases = snap.docs
        .map((d) =>
          this.stripConfidentialVault(
            this.mapFirestoreDocToCase(d.id, d.data() as Record<string, unknown>)
          )
        )
        .filter((item) => isCasePubliclyVisible(item, exactNowMs));
      this.rebuildPublicCases();
    } catch {
      // Non-blocking fallback before updated Firestore rules are published
    }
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

    const effectiveStatus: PublicationStatus =
      item.status === 'AGENDADO' && isCasePubliclyVisible(item, this.getApproxServerNowMs())
        ? 'PUBLICADO'
        : item.status;

    return {
      ...item,
      status: effectiveStatus,
      evidenceImages: visibleEvidence,
      vault: strippedVault
    };
  }

  private mapFirestoreDocToCase(id: string, data: Record<string, unknown>): ColdCaseItem {
    const victims = extractNormalizedVictims({
      victims: data.victims,
      victim: data.victim
    });
    const primaryVictim: VictimProfile = victims[0] || {
      name: 'Sem vítima fatal registada',
      age: null,
      occupation: '',
      biography: '',
      photoUrl: ''
    };
    const parsedPlayers = parsePlayerRange(data.playerCount, data.minPlayers, data.maxPlayers);
    const formattedPlayers = formatPlayersLabel(
      parsedPlayers.minPlayers,
      parsedPlayers.maxPlayers,
      typeof data.playerCount === 'string' ? data.playerCount : undefined
    );
    const pdfSummary = (
      data.pdfSummary && typeof data.pdfSummary === 'object' ? data.pdfSummary : {}
    ) as Record<string, unknown>;
    const rawRating = this.ratingsMap[id];
    const parsedStatus = (data.status as PublicationStatus) || 'RASCUNHO';
    const rawScheduledAt =
      parsedStatus === 'AGENDADO' && data.scheduledAt
        ? toIsoString(data.scheduledAt, '')
        : '';

    const base: ColdCaseItem = {
      id,
      caseNumber: String(data.caseNumber || 'CASO #0001'),
      title: String(data.title || 'Sem Título'),
      subtitle: String(data.subtitle || ''),
      category: normalizeCaseCategory(data.category),
      status: parsedStatus,
      scheduledAt: rawScheduledAt || null,
      featured: Boolean(data.featured),
      isPromotional: Boolean(data.isPromotional),
      coverImage: normalizeImageUrl(data.coverImage),
      victim: primaryVictim,
      victims,
      countryRegion: String(data.countryRegion || 'Internacional'),
      location: String(data.location || ''),
      crimeDate: String(data.crimeDate || ''),
      shortSummary: String(data.shortSummary || ''),
      fullDescription: String(data.fullDescription || ''),
      difficulty: normalizeCaseDifficulty(data.difficulty),
      estimatedDuration: String(data.estimatedDuration || '90 - 120 min'),
      playerCount: formattedPlayers,
      minPlayers: parsedPlayers.minPlayers,
      maxPlayers: parsedPlayers.maxPlayers,
      priceKz:
        typeof data.priceKz === 'number' && Number.isFinite(data.priceKz) && data.priceKz >= 0
          ? data.priceKz
          : 2500,
      gamePriceKz:
        typeof data.gamePriceKz === 'number' &&
        Number.isFinite(data.gamePriceKz) &&
        data.gamePriceKz >= 0
          ? Math.round(data.gamePriceKz)
          : null,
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
      createdAt: toIsoString(data.createdAt),
      updatedAt: toIsoString(data.updatedAt)
    };

    return base;
  }

  private applyRatingsToCaseList(list: ColdCaseItem[]): ColdCaseItem[] {
    return list.map((c) => {
      const r = this.ratingsMap[c.id];
      return {
        ...c,
        ratingAverage: r ? r.ratingAverage : 0,
        ratingCount: r ? r.ratingCount : 0
      };
    });
  }

  private startRatingSummariesListener(): void {
    if (this.unsubRatingSummarySnapshot) {
      this.unsubRatingSummarySnapshot();
    }
    const q = query(collection(db, 'caseRatingSummaries'), where('ratingCount', '>=', 0));
    this.unsubRatingSummarySnapshot = onSnapshot(
      q,
      (snapshot) => {
        const nextMap: RatingSummaryMap = {};
        for (const docSnap of snapshot.docs) {
          const data = docSnap.data() as Record<string, unknown>;
          const ratingCount = typeof data.ratingCount === 'number' ? data.ratingCount : 0;
          const ratingAverage = typeof data.ratingAverage === 'number' ? data.ratingAverage : 0;
          nextMap[docSnap.id] = {
            ratingAverage: Math.round(ratingAverage * 10) / 10,
            ratingCount
          };
        }
        this.ratingsMap = nextMap;
        this.publicCases = this.applyRatingsToCaseList(this.publicCases);
        this.adminCases = this.applyRatingsToCaseList(this.adminCases);
        this.notifySubscribers();
      },
      () => {
        // Silent non-blocking fallback before rules are published
      }
    );
  }

  public async refreshRatings(): Promise<void> {
    try {
      const q = query(collection(db, 'caseRatingSummaries'), where('ratingCount', '>=', 0));
      const snap = await getDocs(q);
      const nextMap: RatingSummaryMap = {};
      for (const docSnap of snap.docs) {
        const data = docSnap.data() as Record<string, unknown>;
        const ratingCount = typeof data.ratingCount === 'number' ? data.ratingCount : 0;
        const ratingAverage = typeof data.ratingAverage === 'number' ? data.ratingAverage : 0;
        nextMap[docSnap.id] = {
          ratingAverage: Math.round(ratingAverage * 10) / 10,
          ratingCount
        };
      }
      this.ratingsMap = nextMap;
      this.publicCases = this.applyRatingsToCaseList(this.publicCases);
      this.adminCases = this.applyRatingsToCaseList(this.adminCases);
      this.notifySubscribers();
    } catch {
      // Non-blocking: ratings default to 0 until rules are published
    }
  }

  private startPublicListener(): void {
    if (this.unsubPublicSnapshot) {
      this.unsubPublicSnapshot();
    }
    void this.fetchDueScheduledCases();
    const q = query(collection(db, 'cases'), where('status', '==', 'PUBLICADO'));
    this.unsubPublicSnapshot = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          this.publishedStatusCases = [];
        } else {
          this.publishedStatusCases = snapshot.docs
            .map((d) =>
              this.stripConfidentialVault(
                this.mapFirestoreDocToCase(d.id, d.data() as Record<string, unknown>)
              )
            )
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        }
        this.rebuildPublicCases();
      },
      (error) => {
        console.warn('Erro ao sincronizar catálogo público no Firestore:', error);
      }
    );
  }

  private scheduleNextAdminPromotion(loadedCases: ColdCaseItem[]): void {
    if (this.nextScheduledTimer) {
      clearTimeout(this.nextScheduledTimer);
      this.nextScheduledTimer = null;
    }
    if (!authService.isAuthenticated()) return;

    const nowMs = this.getApproxServerNowMs();
    let earliestFutureMs: number | null = null;
    for (const c of loadedCases) {
      if (c.status === 'AGENDADO' && c.scheduledAt) {
        const ms = Date.parse(c.scheduledAt);
        if (!Number.isNaN(ms) && ms > nowMs) {
          if (earliestFutureMs === null || ms < earliestFutureMs) {
            earliestFutureMs = ms;
          }
        }
      }
    }

    if (earliestFutureMs !== null) {
      const delayMs = earliestFutureMs - nowMs + 800;
      if (delayMs <= 24 * 60 * 60 * 1000) {
        this.nextScheduledTimer = setTimeout(() => {
          void this.promoteDueScheduledCases();
        }, Math.max(500, delayMs));
      }
    }
  }

  private async promoteDueScheduledCases(): Promise<void> {
    if (!authService.isAuthenticated()) return;
    await this.syncServerClockOffset();
    const nowMs = this.getApproxServerNowMs();
    const dueCases = this.adminCases.filter((c) => {
      if (c.status !== 'AGENDADO' || !c.scheduledAt) return false;
      if (this.promotingScheduledIds.has(c.id)) return false;
      const ms = Date.parse(c.scheduledAt);
      return !Number.isNaN(ms) && ms <= nowMs;
    });

    if (dueCases.length === 0) {
      this.scheduleNextAdminPromotion(this.adminCases);
      return;
    }

    try {
      const batch = writeBatch(db);
      for (const c of dueCases) {
        this.promotingScheduledIds.add(c.id);
        batch.update(doc(db, 'cases', c.id), {
          status: 'PUBLICADO',
          scheduledAt: null,
          publicFrom: null,
          category: normalizeCaseCategory(c.category),
          difficulty: normalizeCaseDifficulty(c.difficulty),
          updatedAt: serverTimestamp()
        });
      }
      await batch.commit();
    } catch (err) {
      console.warn('Aviso ao promover caso agendado:', err);
    } finally {
      for (const c of dueCases) {
        this.promotingScheduledIds.delete(c.id);
      }
    }
  }

  private startAdminListener(): void {
    if (this.unsubAdminSnapshot) {
      this.unsubAdminSnapshot();
    }
    this.unsubAdminSnapshot = onSnapshot(
      collection(db, 'cases'),
      (snapshot) => {
        if (snapshot.empty) {
          this.adminCases = [];
          this.notifySubscribers();
          return;
        }
        const loaded = snapshot.docs
          .map((d) => this.mapFirestoreDocToCase(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        this.adminCases = this.applyRatingsToCaseList(loaded);
        this.notifySubscribers();

        void this.promoteDueScheduledCases();
        this.scheduleNextAdminPromotion(loaded);

        if (!this.hasMigratedLegacyCategories) {
          this.hasMigratedLegacyCategories = true;
          void this.migrateLegacyCategoriesIfNeeded(snapshot.docs);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'cases');
      }
    );
  }

  private async migrateLegacyCategoriesIfNeeded(
    docs: Array<{ ref: ReturnType<typeof doc>; data: () => Record<string, unknown> }>
  ): Promise<void> {
    if (!authService.isAuthenticated()) return;
    const legacyDocs = docs.filter((d) => {
      const data = d.data();
      const rawCat = typeof data.category === 'string' ? data.category : '';
      const rawDiff = typeof data.difficulty === 'string' ? data.difficulty : '';
      return (
        !(CASE_CATEGORIES as readonly string[]).includes(rawCat) ||
        rawDiff.toLowerCase() === 'normal'
      );
    });
    if (legacyDocs.length === 0) return;

    try {
      const batch = writeBatch(db);
      for (const docSnap of legacyDocs) {
        const data = docSnap.data();
        batch.update(docSnap.ref, {
          category: normalizeCaseCategory(data.category),
          difficulty: normalizeCaseDifficulty(data.difficulty),
          updatedAt: serverTimestamp()
        });
      }
      await batch.commit();
    } catch (err) {
      console.warn('Aviso ao migrar categorias antigas:', err);
    }
  }

  public async refreshPublicCases(): Promise<void> {
    await this.refreshRatings();
    await this.fetchDueScheduledCases();
    try {
      const q = query(collection(db, 'cases'), where('status', '==', 'PUBLICADO'));
      const snap = await getDocs(q);
      this.publishedStatusCases = snap.docs
        .map((d) =>
          this.stripConfidentialVault(
            this.mapFirestoreDocToCase(d.id, d.data() as Record<string, unknown>)
          )
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      this.rebuildPublicCases();
    } catch (err) {
      console.warn('Aviso ao atualizar casos públicos:', err);
    }
  }

  public async refreshAdminCases(): Promise<void> {
    if (!authService.isAuthenticated()) return;
    try {
      const snap = await getDocs(collection(db, 'cases'));
      if (snap.empty) {
        this.adminCases = [];
        this.notifySubscribers();
        return;
      }
      const loaded = snap.docs
        .map((d) => this.mapFirestoreDocToCase(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      this.adminCases = this.applyRatingsToCaseList(loaded);
      this.notifySubscribers();
      void this.promoteDueScheduledCases();
      this.scheduleNextAdminPromotion(loaded);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'cases');
    }
  }

  public cleanupAdminData(): void {
    if (this.unsubAdminSnapshot) {
      this.unsubAdminSnapshot();
      this.unsubAdminSnapshot = null;
    }
    if (this.nextScheduledTimer) {
      clearTimeout(this.nextScheduledTimer);
      this.nextScheduledTimer = null;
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

  public getFeaturedPublicCases(): ColdCaseItem[] {
    const regularPublic = this.publicCases.filter((c) => !isPromotionalCase(c));
    const featuredList = regularPublic
      .filter((c) => c.featured)
      .slice(0, 3)
      .map((c) => ({ ...c }));
    if (featuredList.length > 0) return featuredList;
    return regularPublic.length > 0 ? [{ ...regularPublic[0] }] : [];
  }

  public getFeaturedFreePublicCases(): ColdCaseItem[] {
    return this.publicCases
      .filter((c) => isPromotionalCase(c) && c.featured)
      .map((c) => ({ ...c }));
  }

  public getFeaturedPublicCase(): ColdCaseItem | null {
    const list = this.getFeaturedPublicCases();
    return list.length > 0 ? list[0] : null;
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

  public async getUserRating(caseId: string): Promise<number | null> {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified || !caseId) {
      return null;
    }
    try {
      const ratingId = `${caseId}__${fbUser.uid}`;
      const snap = await getDoc(doc(db, 'ratings', ratingId));
      if (!snap.exists()) return null;
      const val = snap.data()?.rating;
      return typeof val === 'number' && val >= 1 && val <= 5 ? val : null;
    } catch {
      return null;
    }
  }

  public async rateCase(
    caseId: string,
    stars: number
  ): Promise<{
    success: boolean;
    rating?: number;
    previousRating?: number | null;
    isUpdate?: boolean;
    noChange?: boolean;
    ratingAverage?: number;
    ratingCount?: number;
    error?: string;
  }> {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified) {
      return {
        success: false,
        error: 'Inicie sessão com uma conta Google verificada para atribuir estrelas.'
      };
    }

    const validatedStars = Math.round(Number(stars));
    if (!Number.isInteger(validatedStars) || validatedStars < 1 || validatedStars > 5) {
      return {
        success: false,
        error: 'Seleccione uma classificação válida entre 1 e 5 estrelas.'
      };
    }

    const ratingId = `${caseId}__${fbUser.uid}`;
    const rawName = (fbUser.displayName || 'Investigador').trim().slice(0, 80);
    const authorName = rawName || 'Investigador';

    try {
      const txResult = await runTransaction(db, async (tx) => {
        const caseRef = doc(db, 'cases', caseId);
        const summaryRef = doc(db, 'caseRatingSummaries', caseId);
        const ratingRef = doc(db, 'ratings', ratingId);

        const [caseSnap, summarySnap, existingRatingSnap] = await Promise.all([
          tx.get(caseRef),
          tx.get(summaryRef),
          tx.get(ratingRef)
        ]);

        if (
          !caseSnap.exists() ||
          !isRawFirestoreCaseLive(
            caseSnap.data() as Record<string, unknown>,
            this.getApproxServerNowMs()
          )
        ) {
          throw new Error('CASE_UNAVAILABLE');
        }

        const caseData = caseSnap.data() as Record<string, unknown>;
        const caseNumber = String(caseData.caseNumber || '').slice(0, 40);
        const caseTitle = String(caseData.title || '').slice(0, 180);

        const summaryData = summarySnap.exists()
          ? (summarySnap.data() as Record<string, unknown>)
          : {};
        const prevSum =
          typeof summaryData.ratingSum === 'number' && Number.isFinite(summaryData.ratingSum)
            ? summaryData.ratingSum
            : 0;
        const prevCount =
          typeof summaryData.ratingCount === 'number' && Number.isInteger(summaryData.ratingCount)
            ? summaryData.ratingCount
            : 0;

        const isUpdate = existingRatingSnap.exists();
        const previousRating = isUpdate
          ? Number(existingRatingSnap.data()?.rating || 0)
          : null;

        if (isUpdate && previousRating === validatedStars) {
          const currentAvg =
            prevCount > 0 ? Math.round((prevSum / prevCount) * 10) / 10 : validatedStars;
          return {
            rating: validatedStars,
            previousRating,
            isUpdate: true,
            noChange: true,
            ratingAverage: currentAvg,
            ratingCount: prevCount
          };
        }

        let newSum: number;
        let newCount: number;

        if (isUpdate) {
          newCount = prevCount > 0 ? prevCount : 1;
          newSum = summarySnap.exists()
            ? Math.max(validatedStars, prevSum - (previousRating || 0) + validatedStars)
            : validatedStars;
        } else {
          newCount = prevCount + 1;
          newSum = prevSum + validatedStars;
        }

        const newAverage =
          newCount === 1 ? newSum : Math.round((newSum / newCount) * 10) / 10;

        if (isUpdate) {
          tx.update(ratingRef, {
            rating: validatedStars,
            authorName,
            caseNumber,
            caseTitle,
            updatedAt: serverTimestamp()
          });
        } else {
          tx.set(ratingRef, {
            id: ratingId,
            caseId,
            caseNumber,
            caseTitle,
            authorUid: fbUser.uid,
            authorName,
            rating: validatedStars,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
        }

        if (!summarySnap.exists()) {
          tx.set(summaryRef, {
            caseId,
            ratingSum: newSum,
            ratingCount: newCount,
            ratingAverage: newAverage,
            lastRatingId: ratingId,
            updatedAt: serverTimestamp()
          });
        } else {
          tx.update(summaryRef, {
            ratingSum: newSum,
            ratingCount: newCount,
            ratingAverage: newAverage,
            lastRatingId: ratingId,
            updatedAt: serverTimestamp()
          });
        }

        return {
          rating: validatedStars,
          previousRating,
          isUpdate,
          noChange: false,
          ratingAverage: newAverage,
          ratingCount: newCount
        };
      });

      this.updateCaseRatingInMemory(caseId, txResult.ratingAverage, txResult.ratingCount);
      return {
        success: true,
        rating: txResult.rating,
        previousRating: txResult.previousRating,
        isUpdate: txResult.isUpdate,
        noChange: txResult.noChange,
        ratingAverage: txResult.ratingAverage,
        ratingCount: txResult.ratingCount
      };
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const msg = err instanceof Error ? err.message : String(err);

      if (msg === 'CASE_UNAVAILABLE') {
        return {
          success: false,
          error: 'Este caso ainda não está publicado no Firestore para avaliação.'
        };
      }

      if (
        code === 'permission-denied' ||
        msg.toLowerCase().includes('permission') ||
        msg.toLowerCase().includes('insufficient permissions')
      ) {
        return {
          success: false,
          error:
            'Permissão recusada no Firestore: publique as regras actualizadas (/ratings e /caseRatingSummaries) na Consola do Firebase.'
        };
      }

      console.error('Erro ao submeter avaliação:', err);
      return {
        success: false,
        error: 'Erro de ligação ao enviar a sua avaliação. Tente novamente.'
      };
    }
  }

  private updateCaseRatingInMemory(
    caseId: string,
    ratingAverage?: number,
    ratingCount?: number
  ) {
    if (ratingCount === 0) {
      delete this.ratingsMap[caseId];
    } else {
      this.ratingsMap[caseId] = {
        ratingAverage: ratingAverage ?? this.ratingsMap[caseId]?.ratingAverage ?? 0,
        ratingCount: ratingCount ?? this.ratingsMap[caseId]?.ratingCount ?? 0
      };
    }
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
    const normalizedVictims = extractNormalizedVictims({
      victims: data.victims,
      victim: data.victim
    }).map((v, idx) => ({
      id: v.id || `victim-${idx + 1}`,
      name: v.name.slice(0, 140),
      age: typeof v.age === 'number' && v.age > 0 ? Math.min(130, Math.round(v.age)) : null,
      occupation: String(v.occupation || '').slice(0, 140),
      biography: String(v.biography || '').slice(0, 3000),
      circumstances: String(v.circumstances || '').slice(0, 2000),
      crimeDate: String(v.crimeDate || '').slice(0, 120),
      location: String(v.location || '').slice(0, 200),
      photoUrl: normalizeImageUrl(v.photoUrl)
    }));

    const primaryVictim = normalizedVictims[0];
    const parsedPlayers = parsePlayerRange(data.playerCount, data.minPlayers, data.maxPlayers);
    const formattedPlayerCount = formatPlayersLabel(
      parsedPlayers.minPlayers,
      parsedPlayers.maxPlayers,
      data.playerCount
    );

    let scheduledTimestamp: Timestamp | null = null;
    if (data.status === 'AGENDADO') {
      const parsedDate = data.scheduledAt ? new Date(data.scheduledAt) : null;
      if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
        throw new Error('Indique uma data e hora válidas para agendar o lançamento do caso.');
      }
      scheduledTimestamp = Timestamp.fromDate(parsedDate);
    }

    return {
      id: caseId,
      caseNumber: String(data.caseNumber || 'CASO #0001').slice(0, 40),
      title: String(data.title || 'Novo Inquérito').slice(0, 180),
      subtitle: String(data.subtitle || '').slice(0, 240),
      category: normalizeCaseCategory(data.category),
      status: data.status,
      scheduledAt: scheduledTimestamp,
      publicFrom: scheduledTimestamp,
      featured: Boolean(data.featured),
      ...(data.isPromotional ? { isPromotional: true } : {}),
      coverImage: normalizeImageUrl(data.coverImage),
      victim: primaryVictim
        ? {
            name: primaryVictim.name.slice(0, 140),
            age: primaryVictim.age ?? 0,
            occupation: primaryVictim.occupation.slice(0, 140),
            biography: primaryVictim.biography.slice(0, 2000),
            photoUrl: primaryVictim.photoUrl || ''
          }
        : {
            name: 'Sem vítima fatal registada',
            age: 0,
            occupation: '',
            biography: '',
            photoUrl: ''
          },
      victims: normalizedVictims,
      countryRegion: String(data.countryRegion || 'Internacional').slice(0, 80),
      location: String(data.location || '').slice(0, 200),
      crimeDate: String(data.crimeDate || '').slice(0, 120),
      shortSummary: String(data.shortSummary || '').slice(0, 1500),
      fullDescription: String(data.fullDescription || '').slice(0, 6000),
      difficulty: normalizeCaseDifficulty(data.difficulty),
      estimatedDuration: String(data.estimatedDuration || '90 - 120 min').slice(0, 80),
      playerCount: formattedPlayerCount.slice(0, 100),
      minPlayers: parsedPlayers.minPlayers,
      maxPlayers: parsedPlayers.maxPlayers,
      priceKz: (() => {
        const rawKz = typeof data.priceKz === 'number' ? data.priceKz : Number(data.priceKz);
        return Number.isFinite(rawKz) && rawKz >= 0
          ? Math.min(10000000, Math.round(rawKz))
          : 0;
      })(),
      ...(typeof data.gamePriceKz === 'number' &&
      Number.isFinite(data.gamePriceKz) &&
      data.gamePriceKz >= 0
        ? { gamePriceKz: Math.min(10000000, Math.round(data.gamePriceKz)) }
        : data.gamePriceKz === null
          ? { gamePriceKz: null }
          : {}),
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

      if (
        newCaseData.featured &&
        !isPromotionalCase({
          isPromotional: Boolean(newCaseData.isPromotional),
          priceKz: publicPayload.priceKz
        })
      ) {
        await this.enforceFeaturedLimit(caseId, 3);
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
      const code = (error as { code?: string })?.code || '';
      if (code === 'permission-denied') {
        if (typeof newCaseData.gamePriceKz === 'number') {
          throw new Error(
            'Para guardar um preço separado para o jogo interativo (gamePriceKz), publique as regras actualizadas do Firestore na Consola do Firebase.'
          );
        }
        if (newCaseData.isPromotional && Number(newCaseData.priceKz) > 0) {
          throw new Error(
            'Para guardar um caso promocional com valor acima de 0 Kz, publique as regras actualizadas do Firestore (campo isPromotional).'
          );
        }
      }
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
        victims: updates.victims !== undefined ? updates.victims : existingCase.victims,
        victim: updates.victim
          ? {
              ...existingCase.victim,
              ...updates.victim
            }
          : existingCase.victim,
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

      if (
        mergedInput.featured &&
        !isPromotionalCase({
          isPromotional: Boolean(mergedInput.isPromotional),
          priceKz: payload.priceKz
        })
      ) {
        await this.enforceFeaturedLimit(id, 3);
      }
      await this.refreshAdminCases();
      return {
        ...mergedInput,
        id,
        createdAt: existingCase.createdAt,
        updatedAt: new Date().toISOString()
      };
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'permission-denied') {
        if (typeof updates.gamePriceKz === 'number') {
          throw new Error(
            'Para guardar um preço separado para o jogo interativo (gamePriceKz), publique as regras actualizadas do Firestore na Consola do Firebase.'
          );
        }
        if (updates.isPromotional && Number(updates.priceKz ?? 0) > 0) {
          throw new Error(
            'Para guardar um caso promocional com valor acima de 0 Kz, publique as regras actualizadas do Firestore (campo isPromotional).'
          );
        }
      }
      handleFirestoreError(error, OperationType.UPDATE, casePath);
    }
  }

  public async setCaseStatus(
    id: string,
    status: PublicationStatus,
    scheduledAtIso?: string | null
  ): Promise<boolean> {
    if (!authService.isAuthenticated()) return false;
    try {
      let scheduledTimestamp: Timestamp | null = null;
      if (status === 'AGENDADO') {
        const parsedDate = scheduledAtIso ? new Date(scheduledAtIso) : null;
        if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
          throw new Error('Defina uma data e hora válidas para agendar o lançamento.');
        }
        scheduledTimestamp = Timestamp.fromDate(parsedDate);
      }

      const targetRef = doc(db, 'cases', id);
      const snap = await getDoc(targetRef);
      const rawData = snap.exists() ? (snap.data() as Record<string, unknown>) : {};
      await updateDoc(targetRef, {
        status,
        scheduledAt: scheduledTimestamp,
        publicFrom: scheduledTimestamp,
        category: normalizeCaseCategory(rawData.category),
        difficulty: normalizeCaseDifficulty(rawData.difficulty),
        updatedAt: serverTimestamp()
      });
      await this.refreshAdminCases();
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `cases/${id}`);
    }
  }

  private async enforceFeaturedLimit(keepId: string, maxFeatured = 3): Promise<void> {
    const snap = await getDocs(collection(db, 'cases'));
    const otherFeaturedRegular = snap.docs.filter((docSnap) => {
      if (docSnap.id === keepId) return false;
      const d = docSnap.data();
      return (
        Boolean(d?.featured) &&
        !isPromotionalCase({
          isPromotional: Boolean(d?.isPromotional),
          priceKz: d?.priceKz
        })
      );
    });
    const maxOthers = Math.max(0, maxFeatured - 1);
    if (otherFeaturedRegular.length <= maxOthers) return;

    const excess = otherFeaturedRegular.slice(maxOthers);
    const batch = writeBatch(db);
    for (const docSnap of excess) {
      batch.update(docSnap.ref, {
        featured: false,
        updatedAt: serverTimestamp()
      });
    }
    await batch.commit();
  }

  public async setFeaturedCase(
    id: string
  ): Promise<{ featured: boolean; count: number; limitReached?: boolean; isFree?: boolean }> {
    if (!authService.isAuthenticated()) {
      return { featured: false, count: 0 };
    }
    try {
      const targetRef = doc(db, 'cases', id);
      const targetSnap = await getDoc(targetRef);
      if (!targetSnap.exists()) {
        return { featured: false, count: 0 };
      }

      const rawData = targetSnap.data() as Record<string, unknown>;
      const isTargetPromo = isPromotionalCase({
        isPromotional: Boolean(rawData.isPromotional),
        priceKz: rawData.priceKz
      });
      const currentlyFeatured = Boolean(rawData.featured);
      const normalizedPatch = {
        category: normalizeCaseCategory(rawData.category),
        difficulty: normalizeCaseDifficulty(rawData.difficulty)
      };
      const allSnap = await getDocs(collection(db, 'cases'));
      const featuredSameGroupDocs = allSnap.docs.filter((d) => {
        const docData = d.data();
        return (
          Boolean(docData?.featured) &&
          isPromotionalCase({
            isPromotional: Boolean(docData?.isPromotional),
            priceKz: docData?.priceKz
          }) === isTargetPromo
        );
      });

      if (currentlyFeatured) {
        await updateDoc(targetRef, {
          featured: false,
          ...normalizedPatch,
          updatedAt: serverTimestamp()
        });
        await this.refreshAdminCases();
        return {
          featured: false,
          count: Math.max(0, featuredSameGroupDocs.length - 1),
          isFree: isTargetPromo
        };
      }

      if (!isTargetPromo && featuredSameGroupDocs.length >= 3) {
        return {
          featured: false,
          count: featuredSameGroupDocs.length,
          limitReached: true,
          isFree: false
        };
      }

      await updateDoc(targetRef, {
        featured: true,
        ...normalizedPatch,
        updatedAt: serverTimestamp()
      });
      await this.refreshAdminCases();
      return {
        featured: true,
        count: featuredSameGroupDocs.length + 1,
        isFree: isTargetPromo
      };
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
        if (Array.isArray(data.victims)) {
          for (const v of data.victims) {
            if (v && typeof v === 'object' && typeof (v as { photoUrl?: unknown }).photoUrl === 'string') {
              urlsToClean.push((v as { photoUrl: string }).photoUrl);
            }
          }
        }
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
}

export const caseStorage = new CaseStorageService();
