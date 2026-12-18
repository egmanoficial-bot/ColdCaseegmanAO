import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { ColdCaseItem } from '../types/case';
import {
  AnalyticsCaseTabKey,
  AnalyticsCaseVisitRecord,
  AnalyticsClickKey,
  AnalyticsFetchResult,
  AnalyticsPageSection,
  AnalyticsSessionRecord
} from '../types/analytics';
import { authService } from './authService';
import { isCasePubliclyVisible } from '../utils/schedule';

const VISITOR_STORAGE_KEY = 'coldcase_anon_vid_v1';
const SESSION_STORAGE_KEY = 'coldcase_anon_sid_v1';

const ALLOWED_SECTIONS: AnalyticsPageSection[] = [
  'home',
  'catalog',
  'case-detail',
  'how-it-works'
];

const ALLOWED_CLICK_KEYS: AnalyticsClickKey[] = [
  'hero_explore',
  'hero_how_it_works',
  'hero_detective',
  'hero_detective_case',
  'home_free_case',
  'home_featured_case',
  'catalog_case_card',
  'catalog_free_filter',
  'case_whatsapp_cta',
  'case_share',
  'case_diary_mark',
  'case_evidence_zoom',
  'nav_google_login',
  'nav_links'
];

const ALLOWED_TAB_KEYS: AnalyticsCaseTabKey[] = [
  'descricao',
  'evidencias',
  'pistas',
  'instrucoes'
];

function generateSafeRandomId(prefix: string, len = 18): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let out = `${prefix}_`;
  try {
    const arr = new Uint8Array(len);
    window.crypto.getRandomValues(arr);
    for (let i = 0; i < arr.length; i++) {
      out += chars[arr[i] % chars.length];
    }
    return out;
  } catch {
    for (let i = 0; i < len; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }
}

function getLocalDateKeys(d = new Date()): { dateKey: string; monthKey: string; yearKey: string } {
  const year = String(d.getFullYear());
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return {
    dateKey: `${year}-${month}-${day}`,
    monthKey: `${year}-${month}`,
    yearKey: year
  };
}

function getSafeReferrerHost(): string {
  try {
    const ref = (document.referrer || '').trim();
    if (!ref) return 'direct';
    const parsed = new URL(ref);
    if (parsed.host && parsed.host !== window.location.host) {
      return parsed.host.toLowerCase().replace(/[^a-z0-9.\-:]/g, '').slice(0, 100) || 'direct';
    }
    return 'direct';
  } catch {
    return 'direct';
  }
}

function getDeviceType(): 'mobile' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/Mobi|Android|iPhone|iPad|iPod|Opera Mini|IEMobile/i.test(ua) || window.innerWidth < 768) {
    return 'mobile';
  }
  return 'desktop';
}

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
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

interface StoredSessionMeta {
  sessionId: string;
  dateKey: string;
  monthKey: string;
  yearKey: string;
  entryPath: AnalyticsPageSection;
  referrerHost: string;
}

interface ActiveCaseState {
  visitId: string;
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  views: number;
  durationSec: number;
  whatsappClicks: number;
  shareClicks: number;
  tabClicks: Partial<Record<AnalyticsCaseTabKey, number>>;
  created: boolean;
  dirty: boolean;
}

class AnalyticsService {
  private visitorId = '';
  private sessionMeta: StoredSessionMeta | null = null;
  private initialized = false;
  private sessionCreated = false;
  private sessionCreatePromise: Promise<boolean> | null = null;
  private sessionDirty = false;
  private sessionFlushInFlight = false;

  private activeSection: AnalyticsPageSection | 'admin' = 'home';
  private pageViews = 0;
  private durationSec = 0;
  private lastFlushedDurationSec = 0;
  private pagesVisited: Partial<Record<AnalyticsPageSection, number>> = {};
  private clickCounts: Partial<Record<AnalyticsClickKey, number>> = {};
  private casesViewed: string[] = [];

  private activeCaseId: string | null = null;
  private caseVisitMap = new Map<string, ActiveCaseState>();

  private tickTimerId: number | null = null;
  private flushTimerId: number | null = null;
  private lifecycleBound = false;
  private visibilityHandler: (() => void) | null = null;
  private pagehideHandler: (() => void) | null = null;
  private adminSessionExcluded = false;

  constructor() {
    if (typeof window !== 'undefined') {
      if (authService.isAdminAccountActive()) {
        this.adminSessionExcluded = true;
      }
      authService.subscribe((adminUser) => {
        if (adminUser !== null || authService.isAdminAccountActive()) {
          void this.handleAdminSessionDetected();
        } else if (authService.isAuthInitialized() && this.adminSessionExcluded) {
          this.adminSessionExcluded = false;
        }
      });
    }
  }

  private isAdminExcluded(): boolean {
    return (
      this.adminSessionExcluded ||
      this.activeSection === 'admin' ||
      authService.isAdminAccountActive()
    );
  }

  private clearLifecycle(): void {
    if (this.tickTimerId !== null) {
      window.clearInterval(this.tickTimerId);
      this.tickTimerId = null;
    }
    if (this.flushTimerId !== null) {
      window.clearInterval(this.flushTimerId);
      this.flushTimerId = null;
    }
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
    if (this.pagehideHandler) {
      window.removeEventListener('pagehide', this.pagehideHandler);
      this.pagehideHandler = null;
    }
    this.lifecycleBound = false;
  }

  private async handleAdminSessionDetected(): Promise<void> {
    this.adminSessionExcluded = true;
    this.clearLifecycle();

    // Wait for any in-flight creation write from pre-login browsing before cleaning up
    if (this.sessionCreatePromise) {
      try {
        await this.sessionCreatePromise;
      } catch {
        // ignore
      }
    }

    const sessionIdToDelete =
      this.sessionCreated && this.sessionMeta?.sessionId ? this.sessionMeta.sessionId : null;
    const visitIdsToDelete: string[] = [];
    for (const entry of this.caseVisitMap.values()) {
      if (entry.created && entry.visitId) {
        visitIdsToDelete.push(entry.visitId);
      }
    }

    this.sessionMeta = null;
    this.initialized = false;
    this.sessionCreated = false;
    this.sessionCreatePromise = null;
    this.sessionDirty = false;
    this.pageViews = 0;
    this.durationSec = 0;
    this.lastFlushedDurationSec = 0;
    this.pagesVisited = {};
    this.clickCounts = {};
    this.casesViewed = [];
    this.activeCaseId = null;
    this.caseVisitMap.clear();

    if (sessionIdToDelete || visitIdsToDelete.length > 0) {
      try {
        const batch = writeBatch(db);
        if (sessionIdToDelete) {
          batch.delete(doc(db, 'analyticsSessions', sessionIdToDelete));
        }
        for (const visitId of visitIdsToDelete) {
          batch.delete(doc(db, 'analyticsCaseVisits', visitId));
        }
        await batch.commit();
      } catch {
        // Ignore if session doc did not exist or rules forbid
      }
    }
  }

  private ensureIdentity(initialSection: AnalyticsPageSection): StoredSessionMeta | null {
    if (typeof window === 'undefined') return null;

    if (!this.visitorId) {
      try {
        const stored = localStorage.getItem(VISITOR_STORAGE_KEY) || '';
        if (/^[a-zA-Z0-9_-]{12,64}$/.test(stored)) {
          this.visitorId = stored;
        } else {
          this.visitorId = generateSafeRandomId('v', 18);
          localStorage.setItem(VISITOR_STORAGE_KEY, this.visitorId);
        }
      } catch {
        this.visitorId = generateSafeRandomId('v', 18);
      }
    }

    if (!this.sessionMeta) {
      const keys = getLocalDateKeys();
      this.sessionMeta = {
        sessionId: generateSafeRandomId('sess', 20),
        dateKey: keys.dateKey,
        monthKey: keys.monthKey,
        yearKey: keys.yearKey,
        entryPath: initialSection,
        referrerHost: getSafeReferrerHost()
      };
      try {
        sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(this.sessionMeta));
      } catch {
        // ignore
      }
    }

    return this.sessionMeta;
  }

  private bindLifecycle(): void {
    if (this.lifecycleBound || typeof window === 'undefined' || this.isAdminExcluded()) return;
    this.lifecycleBound = true;

    this.tickTimerId = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (this.isAdminExcluded()) return;

      this.durationSec = clampInt(this.durationSec + 1, 0, 86400);
      if (this.activeSection === 'case-detail' && this.activeCaseId) {
        const activeCase = this.caseVisitMap.get(this.activeCaseId);
        if (activeCase) {
          activeCase.durationSec = clampInt(activeCase.durationSec + 1, 0, 86400);
          activeCase.dirty = true;
        }
      }
      if (this.durationSec - this.lastFlushedDurationSec >= 10) {
        this.sessionDirty = true;
      }
    }, 1000);

    this.flushTimerId = window.setInterval(() => {
      if (!this.isAdminExcluded()) {
        void this.flushAll();
      }
    }, 15000);

    this.visibilityHandler = () => {
      if (document.visibilityState === 'hidden' && !this.isAdminExcluded()) {
        void this.flushAll(true);
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);

    this.pagehideHandler = () => {
      if (!this.isAdminExcluded()) {
        void this.flushAll(true);
      }
    };
    window.addEventListener('pagehide', this.pagehideHandler);
  }

  private sanitizePagesVisited(): Partial<Record<AnalyticsPageSection, number>> {
    const out: Partial<Record<AnalyticsPageSection, number>> = {};
    for (const sec of ALLOWED_SECTIONS) {
      const val = this.pagesVisited[sec];
      if (typeof val === 'number' && val > 0) {
        out[sec] = clampInt(val, 0, 500);
      }
    }
    return out;
  }

  private sanitizeClickCounts(): Partial<Record<AnalyticsClickKey, number>> {
    const out: Partial<Record<AnalyticsClickKey, number>> = {};
    for (const key of ALLOWED_CLICK_KEYS) {
      const val = this.clickCounts[key];
      if (typeof val === 'number' && val > 0) {
        out[key] = clampInt(val, 0, 500);
      }
    }
    return out;
  }

  private sanitizeTabClicks(
    raw: Partial<Record<AnalyticsCaseTabKey, number>>
  ): Partial<Record<AnalyticsCaseTabKey, number>> {
    const out: Partial<Record<AnalyticsCaseTabKey, number>> = {};
    for (const key of ALLOWED_TAB_KEYS) {
      const val = raw[key];
      if (typeof val === 'number' && val > 0) {
        out[key] = clampInt(val, 0, 200);
      }
    }
    return out;
  }

  private async ensureSessionCreated(): Promise<boolean> {
    if (this.isAdminExcluded()) return false;
    if (this.sessionCreated) return true;
    if (this.sessionCreatePromise) return this.sessionCreatePromise;

    const meta = this.sessionMeta;
    if (!meta || !this.visitorId) return false;

    const lastPath: AnalyticsPageSection =
      this.activeSection === 'admin' ? meta.entryPath : this.activeSection;

    this.sessionCreatePromise = (async () => {
      await authService.waitForAuthInitialized();
      if (this.isAdminExcluded()) return false;

      try {
        const ref = doc(db, 'analyticsSessions', meta.sessionId);
        const safePageViews = clampInt(Math.max(1, this.pageViews), 1, 10);
        const safeDuration = clampInt(this.durationSec, 0, 600);
        const retained = safeDuration >= 15 || safePageViews >= 2;

        await setDoc(ref, {
          id: meta.sessionId,
          visitorId: this.visitorId,
          dateKey: meta.dateKey,
          monthKey: meta.monthKey,
          yearKey: meta.yearKey,
          entryPath: meta.entryPath,
          lastPath,
          deviceType: getDeviceType(),
          referrerHost: meta.referrerHost,
          pageViews: safePageViews,
          durationSec: safeDuration,
          retained,
          pagesVisited: this.sanitizePagesVisited(),
          clickCounts: this.sanitizeClickCounts(),
          casesViewed: this.casesViewed.slice(0, 40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        this.sessionCreated = true;
        this.sessionDirty = false;
        this.lastFlushedDurationSec = safeDuration;
        return true;
      } catch {
        // Might already exist on same sessionId after page reload; mark created only if update works
        try {
          const ref = doc(db, 'analyticsSessions', meta.sessionId);
          await updateDoc(ref, {
            lastPath,
            pageViews: clampInt(Math.max(1, this.pageViews), 1, 500),
            durationSec: clampInt(this.durationSec, 0, 86400),
            retained: this.durationSec >= 15 || this.pageViews >= 2,
            pagesVisited: this.sanitizePagesVisited(),
            clickCounts: this.sanitizeClickCounts(),
            casesViewed: this.casesViewed.slice(0, 40),
            updatedAt: serverTimestamp()
          });
          this.sessionCreated = true;
          this.sessionDirty = false;
          this.lastFlushedDurationSec = this.durationSec;
          return true;
        } catch {
          return false;
        }
      } finally {
        this.sessionCreatePromise = null;
      }
    })();

    return this.sessionCreatePromise;
  }

  private async flushSession(): Promise<void> {
    if (this.isAdminExcluded()) return;
    if (!this.sessionMeta || !this.sessionDirty || this.sessionFlushInFlight) return;
    this.sessionFlushInFlight = true;
    try {
      const created = await this.ensureSessionCreated();
      if (!created || !this.sessionMeta || this.isAdminExcluded()) return;
      if (!this.sessionDirty && this.durationSec === this.lastFlushedDurationSec) return;

      const lastPath: AnalyticsPageSection =
        this.activeSection === 'admin' ? this.sessionMeta.entryPath : this.activeSection;
      const safePageViews = clampInt(Math.max(1, this.pageViews), 1, 500);
      const safeDuration = clampInt(this.durationSec, 0, 86400);

      await updateDoc(doc(db, 'analyticsSessions', this.sessionMeta.sessionId), {
        lastPath,
        pageViews: safePageViews,
        durationSec: safeDuration,
        retained: safeDuration >= 15 || safePageViews >= 2,
        pagesVisited: this.sanitizePagesVisited(),
        clickCounts: this.sanitizeClickCounts(),
        casesViewed: this.casesViewed.slice(0, 40),
        updatedAt: serverTimestamp()
      });

      this.sessionDirty = false;
      this.lastFlushedDurationSec = safeDuration;
    } catch {
      // Silently ignore network/offline analytics errors so visitor UX is never impacted
    } finally {
      this.sessionFlushInFlight = false;
    }
  }

  private async flushCaseVisits(): Promise<void> {
    if (this.isAdminExcluded()) return;
    if (!this.sessionMeta || !this.visitorId) return;
    const ready = await this.ensureSessionCreated();
    if (!ready || this.isAdminExcluded()) return;

    for (const entry of this.caseVisitMap.values()) {
      if (!entry.dirty) continue;
      entry.dirty = false;

      const ref = doc(db, 'analyticsCaseVisits', entry.visitId);
      const safeViews = clampInt(entry.views, 1, 200);
      const safeDuration = clampInt(entry.durationSec, 0, 86400);
      const safeWhatsapp = clampInt(entry.whatsappClicks, 0, 100);
      const safeShare = clampInt(entry.shareClicks, 0, 100);
      const safeTabs = this.sanitizeTabClicks(entry.tabClicks);

      try {
        if (!entry.created) {
          await setDoc(ref, {
            id: entry.visitId,
            sessionId: this.sessionMeta.sessionId,
            visitorId: this.visitorId,
            caseId: entry.caseId,
            caseNumber: entry.caseNumber,
            caseTitle: entry.caseTitle,
            dateKey: this.sessionMeta.dateKey,
            monthKey: this.sessionMeta.monthKey,
            yearKey: this.sessionMeta.yearKey,
            views: clampInt(safeViews, 1, 10),
            durationSec: clampInt(safeDuration, 0, 600),
            whatsappClicks: safeWhatsapp,
            shareClicks: safeShare,
            tabClicks: safeTabs,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          entry.created = true;
        } else {
          await updateDoc(ref, {
            views: safeViews,
            durationSec: safeDuration,
            whatsappClicks: safeWhatsapp,
            shareClicks: safeShare,
            tabClicks: safeTabs,
            updatedAt: serverTimestamp()
          });
        }
      } catch {
        // Fallback update in case document already existed in Firestore from earlier same-tab reload
        if (!entry.created) {
          try {
            await updateDoc(ref, {
              views: safeViews,
              durationSec: safeDuration,
              whatsappClicks: safeWhatsapp,
              shareClicks: safeShare,
              tabClicks: safeTabs,
              updatedAt: serverTimestamp()
            });
            entry.created = true;
          } catch {
            // Ignore transient/rules error silently for visitors
          }
        }
      }
    }
  }

  public async flushAll(forceDurationDirty = false): Promise<void> {
    if (this.isAdminExcluded()) return;
    if (forceDurationDirty && this.durationSec > this.lastFlushedDurationSec) {
      this.sessionDirty = true;
    }
    await this.flushSession();
    await this.flushCaseVisits();
  }

  public trackPageView(section: AnalyticsPageSection | 'admin', caseId?: string | null): void {
    if (typeof window === 'undefined') return;
    this.activeSection = section;

    if (section === 'admin' || this.isAdminExcluded()) {
      this.activeCaseId = null;
      return;
    }

    const meta = this.ensureIdentity(section);
    if (!meta) return;
    this.bindLifecycle();

    this.pageViews = clampInt(this.pageViews + 1, 1, 500);
    this.pagesVisited[section] = clampInt((this.pagesVisited[section] || 0) + 1, 1, 500);
    if (section === 'case-detail' && caseId) {
      this.activeCaseId = caseId;
      if (!this.casesViewed.includes(caseId) && this.casesViewed.length < 40) {
        this.casesViewed.push(caseId);
      }
    } else {
      this.activeCaseId = null;
    }
    this.sessionDirty = true;

    if (!this.initialized) {
      this.initialized = true;
      void this.ensureSessionCreated();
    } else if (this.pageViews <= 3) {
      void this.flushSession();
    }
  }

  public trackClick(key: AnalyticsClickKey): void {
    if (typeof window === 'undefined' || this.isAdminExcluded()) return;
    if (!ALLOWED_CLICK_KEYS.includes(key)) return;
    if (!this.sessionMeta) {
      this.ensureIdentity(this.activeSection === 'admin' ? 'home' : this.activeSection);
    }
    this.bindLifecycle();

    this.clickCounts[key] = clampInt((this.clickCounts[key] || 0) + 1, 1, 500);
    this.sessionDirty = true;

    if (key === 'case_whatsapp_cta' || key === 'hero_detective_case') {
      void this.flushAll(true);
    }
  }

  public trackCaseOpen(caseItem: ColdCaseItem): void {
    if (typeof window === 'undefined' || this.isAdminExcluded()) return;
    if (!caseItem?.id || !isCasePubliclyVisible(caseItem)) return;

    const meta = this.ensureIdentity('case-detail');
    if (!meta) return;
    this.bindLifecycle();

    const safeCaseId = caseItem.id.trim().slice(0, 80);
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(safeCaseId)) return;

    this.activeCaseId = safeCaseId;
    if (!this.casesViewed.includes(safeCaseId) && this.casesViewed.length < 40) {
      this.casesViewed.push(safeCaseId);
      this.sessionDirty = true;
    }

    const visitId = `${meta.sessionId}__${safeCaseId}`.slice(0, 128);
    const existing = this.caseVisitMap.get(safeCaseId);
    if (existing) {
      existing.views = clampInt(existing.views + 1, 1, 200);
      existing.dirty = true;
    } else {
      this.caseVisitMap.set(safeCaseId, {
        visitId,
        caseId: safeCaseId,
        caseNumber: (caseItem.caseNumber || 'CASO').trim().slice(0, 40) || 'CASO',
        caseTitle: (caseItem.title || 'Processo').trim().slice(0, 180) || 'Processo',
        views: 1,
        durationSec: 0,
        whatsappClicks: 0,
        shareClicks: 0,
        tabClicks: { descricao: 1 },
        created: false,
        dirty: true
      });
    }

    void this.flushCaseVisits();
  }

  public trackCaseTab(caseId: string, tab: AnalyticsCaseTabKey): void {
    if (this.isAdminExcluded() || !ALLOWED_TAB_KEYS.includes(tab)) return;
    const entry = this.caseVisitMap.get(caseId);
    if (!entry) return;
    entry.tabClicks[tab] = clampInt((entry.tabClicks[tab] || 0) + 1, 1, 200);
    entry.dirty = true;
  }

  public trackCaseWhatsAppClick(caseId: string): void {
    if (this.isAdminExcluded()) return;
    this.trackClick('case_whatsapp_cta');
    const entry = this.caseVisitMap.get(caseId);
    if (!entry) return;
    entry.whatsappClicks = clampInt(entry.whatsappClicks + 1, 1, 100);
    entry.dirty = true;
    void this.flushAll(true);
  }

  public trackCaseShareClick(caseId: string): void {
    if (this.isAdminExcluded()) return;
    this.trackClick('case_share');
    const entry = this.caseVisitMap.get(caseId);
    if (!entry) return;
    entry.shareClicks = clampInt(entry.shareClicks + 1, 1, 100);
    entry.dirty = true;
    void this.flushCaseVisits();
  }

  public async fetchAdminAnalytics(scope?: {
    dateKey?: string;
    monthKey?: string;
    yearKey?: string;
  }): Promise<AnalyticsFetchResult> {
    if (!authService.isAuthenticated()) {
      return {
        sessions: [],
        caseVisits: [],
        permissionError: 'Sessão administrativa necessária para consultar métricas.',
        fetchedAt: new Date().toISOString(),
        truncatedSessions: false,
        truncatedCaseVisits: false
      };
    }

    const SESSIONS_LIMIT = 2000;
    const CASE_VISITS_LIMIT = 3000;

    try {
      const sessionsQuery = scope?.dateKey
        ? query(
            collection(db, 'analyticsSessions'),
            where('dateKey', '==', scope.dateKey),
            limit(SESSIONS_LIMIT)
          )
        : scope?.monthKey
        ? query(
            collection(db, 'analyticsSessions'),
            where('monthKey', '==', scope.monthKey),
            limit(SESSIONS_LIMIT)
          )
        : scope?.yearKey
        ? query(
            collection(db, 'analyticsSessions'),
            where('yearKey', '==', scope.yearKey),
            limit(SESSIONS_LIMIT)
          )
        : query(
            collection(db, 'analyticsSessions'),
            orderBy('createdAt', 'desc'),
            limit(SESSIONS_LIMIT)
          );

      const caseVisitsQuery = scope?.dateKey
        ? query(
            collection(db, 'analyticsCaseVisits'),
            where('dateKey', '==', scope.dateKey),
            limit(CASE_VISITS_LIMIT)
          )
        : scope?.monthKey
        ? query(
            collection(db, 'analyticsCaseVisits'),
            where('monthKey', '==', scope.monthKey),
            limit(CASE_VISITS_LIMIT)
          )
        : scope?.yearKey
        ? query(
            collection(db, 'analyticsCaseVisits'),
            where('yearKey', '==', scope.yearKey),
            limit(CASE_VISITS_LIMIT)
          )
        : query(
            collection(db, 'analyticsCaseVisits'),
            orderBy('createdAt', 'desc'),
            limit(CASE_VISITS_LIMIT)
          );

      const [sessionsSnap, caseVisitsSnap] = await Promise.all([
        getDocs(sessionsQuery),
        getDocs(caseVisitsQuery)
      ]);

      const sessions: AnalyticsSessionRecord[] = sessionsSnap.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          visitorId: String(d.visitorId || ''),
          dateKey: String(d.dateKey || ''),
          monthKey: String(d.monthKey || ''),
          yearKey: String(d.yearKey || ''),
          entryPath: ALLOWED_SECTIONS.includes(d.entryPath as AnalyticsPageSection)
            ? (d.entryPath as AnalyticsPageSection)
            : 'home',
          lastPath: ALLOWED_SECTIONS.includes(d.lastPath as AnalyticsPageSection)
            ? (d.lastPath as AnalyticsPageSection)
            : 'home',
          deviceType: d.deviceType === 'mobile' ? 'mobile' : 'desktop',
          referrerHost: String(d.referrerHost || 'direct'),
          pageViews: typeof d.pageViews === 'number' ? d.pageViews : 1,
          durationSec: typeof d.durationSec === 'number' ? d.durationSec : 0,
          retained: Boolean(d.retained),
          pagesVisited:
            d.pagesVisited && typeof d.pagesVisited === 'object'
              ? (d.pagesVisited as Partial<Record<AnalyticsPageSection, number>>)
              : {},
          clickCounts:
            d.clickCounts && typeof d.clickCounts === 'object'
              ? (d.clickCounts as Partial<Record<AnalyticsClickKey, number>>)
              : {},
          casesViewed: Array.isArray(d.casesViewed)
            ? d.casesViewed.filter((item): item is string => typeof item === 'string')
            : [],
          createdAt: toIsoString(d.createdAt),
          updatedAt: toIsoString(d.updatedAt)
        };
      });

      const caseVisits: AnalyticsCaseVisitRecord[] = caseVisitsSnap.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          sessionId: String(d.sessionId || ''),
          visitorId: String(d.visitorId || ''),
          caseId: String(d.caseId || ''),
          caseNumber: String(d.caseNumber || ''),
          caseTitle: String(d.caseTitle || ''),
          dateKey: String(d.dateKey || ''),
          monthKey: String(d.monthKey || ''),
          yearKey: String(d.yearKey || ''),
          views: typeof d.views === 'number' ? d.views : 1,
          durationSec: typeof d.durationSec === 'number' ? d.durationSec : 0,
          whatsappClicks: typeof d.whatsappClicks === 'number' ? d.whatsappClicks : 0,
          shareClicks: typeof d.shareClicks === 'number' ? d.shareClicks : 0,
          tabClicks:
            d.tabClicks && typeof d.tabClicks === 'object'
              ? (d.tabClicks as Partial<Record<AnalyticsCaseTabKey, number>>)
              : {},
          createdAt: toIsoString(d.createdAt),
          updatedAt: toIsoString(d.updatedAt)
        };
      });

      return {
        sessions,
        caseVisits,
        permissionError: null,
        fetchedAt: new Date().toISOString(),
        truncatedSessions: sessionsSnap.size >= SESSIONS_LIMIT,
        truncatedCaseVisits: caseVisitsSnap.size >= CASE_VISITS_LIMIT
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error('Erro ao carregar estatísticas:', msg);
      if (msg.toLowerCase().includes('permission')) {
        return {
          sessions: [],
          caseVisits: [],
          permissionError:
            'As regras do Firestore para /analyticsSessions e /analyticsCaseVisits ainda não foram publicadas na Consola do Firebase.',
          fetchedAt: new Date().toISOString(),
          truncatedSessions: false,
          truncatedCaseVisits: false
        };
      }
      return {
        sessions: [],
        caseVisits: [],
        permissionError: `Não foi possível ler os registos de tráfego (${msg}).`,
        fetchedAt: new Date().toISOString(),
        truncatedSessions: false,
        truncatedCaseVisits: false
      };
    }
  }
}

export const analyticsService = new AnalyticsService();
