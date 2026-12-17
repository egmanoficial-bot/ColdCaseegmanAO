export type AnalyticsPageSection = 'home' | 'catalog' | 'case-detail' | 'how-it-works';

export type AnalyticsClickKey =
  | 'hero_explore'
  | 'hero_how_it_works'
  | 'hero_detective'
  | 'hero_detective_case'
  | 'home_free_case'
  | 'home_featured_case'
  | 'catalog_case_card'
  | 'catalog_free_filter'
  | 'case_whatsapp_cta'
  | 'case_share'
  | 'case_diary_mark'
  | 'case_evidence_zoom'
  | 'nav_google_login'
  | 'nav_links';

export type AnalyticsCaseTabKey = 'descricao' | 'evidencias' | 'pistas' | 'instrucoes';

export interface AnalyticsSessionRecord {
  id: string;
  visitorId: string;
  dateKey: string;
  monthKey: string;
  yearKey: string;
  entryPath: AnalyticsPageSection;
  lastPath: AnalyticsPageSection;
  deviceType: 'mobile' | 'desktop';
  referrerHost: string;
  pageViews: number;
  durationSec: number;
  retained: boolean;
  pagesVisited: Partial<Record<AnalyticsPageSection, number>>;
  clickCounts: Partial<Record<AnalyticsClickKey, number>>;
  casesViewed: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsCaseVisitRecord {
  id: string;
  sessionId: string;
  visitorId: string;
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  dateKey: string;
  monthKey: string;
  yearKey: string;
  views: number;
  durationSec: number;
  whatsappClicks: number;
  shareClicks: number;
  tabClicks: Partial<Record<AnalyticsCaseTabKey, number>>;
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsFetchResult {
  sessions: AnalyticsSessionRecord[];
  caseVisits: AnalyticsCaseVisitRecord[];
  permissionError: string | null;
  fetchedAt: string;
  truncatedSessions: boolean;
  truncatedCaseVisits: boolean;
}
