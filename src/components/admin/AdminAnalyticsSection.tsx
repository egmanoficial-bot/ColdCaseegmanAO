import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdminRatingRecord,
  CaseCommentRecord,
  ColdCaseItem,
  PurchaseRecord
} from '../../types/case';
import {
  AnalyticsCaseTabKey,
  AnalyticsCaseVisitRecord,
  AnalyticsClickKey,
  AnalyticsPageSection,
  AnalyticsSessionRecord
} from '../../types/analytics';
import { analyticsService } from '../../services/analyticsService';
import { isFreeCasePrice } from '../../utils/currency';
import {
  Activity,
  AlertTriangle,
  ArrowUpDown,
  BarChart3,
  Clock,
  Eye,
  Globe2,
  MousePointerClick,
  RefreshCw,
  Search,
  Smartphone,
  Monitor,
  TrendingUp,
  UserCheck,
  Users,
  MessageSquare,
  Calendar
} from 'lucide-react';

interface AdminAnalyticsSectionProps {
  cases: ColdCaseItem[];
  purchases: PurchaseRecord[];
  ratings: AdminRatingRecord[];
  comments: CaseCommentRecord[];
}

type PeriodFilter =
  | 'today'
  | 'yesterday'
  | '7d'
  | '30d'
  | 'year'
  | 'all'
  | `date:${string}`
  | `month:${string}`
  | `year:${string}`;
type TimeGranularity = 'hour' | 'day' | 'month' | 'year';
type CaseSortKey = 'views' | 'uniqueVisitors' | 'avgDuration' | 'whatsappClicks' | 'conversion';

const SECTION_LABELS: Record<AnalyticsPageSection, string> = {
  home: 'Página Inicial (Início)',
  catalog: 'Arquivo / Catálogo',
  'case-detail': 'Dossiê do Caso',
  'how-it-works': 'Como Funciona'
};

const CLICK_LABELS: Record<AnalyticsClickKey, string> = {
  case_whatsapp_cta: 'Botão WhatsApp (Pedido / Compra)',
  catalog_case_card: 'Abertura de Caso no Arquivo / Home',
  home_free_case: 'Destaque Caso Grátis (Início)',
  home_featured_case: 'Carrossel Destaques (Início)',
  hero_explore: 'Botão "Explorar Casos" (Topo)',
  hero_how_it_works: 'Botão "Como Funciona" (Topo)',
  hero_detective: 'Clique no Investigador Animado',
  hero_detective_case: 'Atalho do Cartão do Investigador',
  catalog_free_filter: 'Filtro Rápido "Grátis" (Arquivo)',
  case_evidence_zoom: 'Ampliar Foto de Evidência',
  case_share: 'Partilhar / Copiar Ligação',
  case_diary_mark: 'Diário ("Já Jogado" / "Quero Jogar")',
  nav_links: 'Navegação no Menu Superior',
  nav_google_login: 'Botão "Entrar com Google"'
};

const TAB_LABELS: Record<AnalyticsCaseTabKey, string> = {
  descricao: 'Descrição',
  evidencias: 'Evidências',
  pistas: 'Pistas',
  instrucoes: 'Instruções'
};

const FULL_MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
];

function formatDurationPt(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const remSec = sec % 60;
  if (mins < 60) return `${mins}m ${String(remSec).padStart(2, '0')}s`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${String(remMins).padStart(2, '0')}m`;
}

function getLocalDateKeyOffset(daysAgo = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getHourBucketKey(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '00';
  return String(d.getHours()).padStart(2, '0');
}

function formatDatePt(dateKey: string): string {
  const [y, m, d] = dateKey.split('-');
  if (!y || !m || !d) return dateKey;
  return `${d}/${m}/${y}`;
}

function formatMonthPt(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const idx = Number(m) - 1;
  const name = FULL_MONTH_NAMES[idx] || m;
  return `${name} de ${y}`;
}

function formatDateBucketLabel(key: string, granularity: TimeGranularity): string {
  if (granularity === 'hour') return `${key}h`;
  if (granularity === 'year') return key;
  if (granularity === 'month') {
    const [y, m] = key.split('-');
    const monthNames = [
      'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
      'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
    ];
    const idx = Number(m) - 1;
    return `${monthNames[idx] || m}/${y?.slice(2) || ''}`;
  }
  const [, m, d] = key.split('-');
  return `${d}/${m}`;
}

function formatBucketTableTitle(key: string, granularity: TimeGranularity): string {
  if (granularity === 'hour') return `${key}:00 – ${key}:59`;
  if (granularity === 'day') return formatDatePt(key);
  if (granularity === 'month') return formatMonthPt(key);
  return `Ano ${key}`;
}

export const AdminAnalyticsSection: React.FC<AdminAnalyticsSectionProps> = ({
  cases,
  purchases,
  ratings,
  comments
}) => {
  const [baseSessions, setBaseSessions] = useState<AnalyticsSessionRecord[]>([]);
  const [baseCaseVisits, setBaseCaseVisits] = useState<AnalyticsCaseVisitRecord[]>([]);
  const [scopedSessions, setScopedSessions] = useState<AnalyticsSessionRecord[] | null>(null);
  const [scopedCaseVisits, setScopedCaseVisits] = useState<AnalyticsCaseVisitRecord[] | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [baseTruncated, setBaseTruncated] = useState(false);

  const initialToday = getLocalDateKeyOffset(0);
  const [period, setPeriod] = useState<PeriodFilter>('30d');
  const [granularity, setGranularity] = useState<TimeGranularity>('day');
  const [calendarDate, setCalendarDate] = useState<string>(initialToday);
  const [pickerYear, setPickerYear] = useState<string>(initialToday.slice(0, 4));
  const [caseSearch, setCaseSearch] = useState('');
  const [caseSortBy, setCaseSortBy] = useState<CaseSortKey>('views');

  const getScopeFromPeriod = useCallback((p: PeriodFilter) => {
    if (p === 'today') return { dateKey: getLocalDateKeyOffset(0) };
    if (p === 'yesterday') return { dateKey: getLocalDateKeyOffset(1) };
    if (p.startsWith('date:')) return { dateKey: p.slice('date:'.length) };
    if (p.startsWith('month:')) return { monthKey: p.slice('month:'.length) };
    if (p.startsWith('year:')) return { yearKey: p.slice('year:'.length) };
    if (p === 'year') return { yearKey: getLocalDateKeyOffset(0).slice(0, 4) };
    return undefined;
  }, []);

  const loadAnalytics = useCallback(
    async (explicitScope?: { dateKey?: string; monthKey?: string; yearKey?: string }) => {
      setIsLoading(true);
      try {
        const result = await analyticsService.fetchAdminAnalytics(explicitScope);
        if (explicitScope) {
          setScopedSessions(result.sessions);
          setScopedCaseVisits(result.caseVisits);
        } else {
          setBaseSessions(result.sessions);
          setBaseCaseVisits(result.caseVisits);
          setScopedSessions(null);
          setScopedCaseVisits(null);
          setBaseTruncated(result.truncatedSessions || result.truncatedCaseVisits);
        }
        setPermissionError(result.permissionError);
        setFetchedAt(result.fetchedAt);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const handleSelectPeriod = useCallback(
    (nextPeriod: PeriodFilter) => {
      setPeriod(nextPeriod);

      if (
        nextPeriod === 'today' ||
        nextPeriod === 'yesterday' ||
        nextPeriod.startsWith('date:')
      ) {
        setGranularity('hour');
        if (nextPeriod === 'today') {
          const t = getLocalDateKeyOffset(0);
          setCalendarDate(t);
          setPickerYear(t.slice(0, 4));
        } else if (nextPeriod === 'yesterday') {
          const yest = getLocalDateKeyOffset(1);
          setCalendarDate(yest);
          setPickerYear(yest.slice(0, 4));
        } else {
          const chosen = nextPeriod.slice('date:'.length);
          setCalendarDate(chosen);
          setPickerYear(chosen.slice(0, 4));
        }
      } else if (nextPeriod.startsWith('month:')) {
        setPickerYear(nextPeriod.slice('month:'.length, 'month:'.length + 4));
        if (granularity === 'hour' || granularity === 'year') {
          setGranularity('day');
        }
      } else if (nextPeriod === 'year' || nextPeriod.startsWith('year:')) {
        const yr =
          nextPeriod === 'year'
            ? getLocalDateKeyOffset(0).slice(0, 4)
            : nextPeriod.slice('year:'.length);
        setPickerYear(yr);
        if (granularity === 'hour' || granularity === 'day') {
          setGranularity('month');
        }
      } else if (granularity === 'hour') {
        setGranularity('day');
      }

      const scope = getScopeFromPeriod(nextPeriod);
      if (baseTruncated && scope) {
        void loadAnalytics(scope);
      } else {
        setScopedSessions(null);
        setScopedCaseVisits(null);
      }
    },
    [baseTruncated, getScopeFromPeriod, granularity, loadAnalytics]
  );

  const sessions = scopedSessions ?? baseSessions;
  const caseVisits = scopedCaseVisits ?? baseCaseVisits;

  const availableYears = useMemo(() => {
    const currentYr = new Date().getFullYear();
    const set = new Set<string>();
    for (let y = currentYr - 1; y <= currentYr + 5; y += 1) {
      set.add(String(y));
    }
    if (pickerYear) set.add(pickerYear);
    baseSessions.forEach((s) => {
      if (s.yearKey) set.add(s.yearKey);
    });
    baseCaseVisits.forEach((v) => {
      if (v.yearKey) set.add(v.yearKey);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [baseSessions, baseCaseVisits, pickerYear]);

  const monthOptionsForPickerYear = useMemo(
    () =>
      FULL_MONTH_NAMES.map((name, idx) => {
        const mStr = String(idx + 1).padStart(2, '0');
        return {
          value: `month:${pickerYear}-${mStr}` as PeriodFilter,
          label: `${name} · ${pickerYear}`
        };
      }),
    [pickerYear]
  );

  const periodDescription = useMemo(() => {
    if (period === 'today') return `Dia de hoje (${formatDatePt(getLocalDateKeyOffset(0))})`;
    if (period === 'yesterday') return `Ontem (${formatDatePt(getLocalDateKeyOffset(1))})`;
    if (period === '7d') return 'Últimos 7 dias';
    if (period === '30d') return 'Últimos 30 dias';
    if (period === 'year') return `Ano de ${getLocalDateKeyOffset(0).slice(0, 4)}`;
    if (period === 'all') return 'Todo o histórico disponível';
    if (period.startsWith('date:')) return `Dia ${formatDatePt(period.slice('date:'.length))}`;
    if (period.startsWith('month:')) return formatMonthPt(period.slice('month:'.length));
    if (period.startsWith('year:')) return `Ano de ${period.slice('year:'.length)}`;
    return 'Período selecionado';
  }, [period]);

  const isSingleDayPeriod =
    period === 'today' || period === 'yesterday' || period.startsWith('date:');

  const matchesPeriod = useCallback(
    (dateKey: string, monthKey: string, yearKey: string) => {
      const todayKey = getLocalDateKeyOffset(0);
      const currentYear = todayKey.slice(0, 4);
      if (period === 'all') return true;
      if (period === 'today') return dateKey === todayKey;
      if (period === 'yesterday') return dateKey === getLocalDateKeyOffset(1);
      if (period === '7d') return dateKey >= getLocalDateKeyOffset(6);
      if (period === '30d') return dateKey >= getLocalDateKeyOffset(29);
      if (period === 'year') return yearKey === currentYear;
      if (period.startsWith('date:')) return dateKey === period.slice('date:'.length);
      if (period.startsWith('month:')) return monthKey === period.slice('month:'.length);
      if (period.startsWith('year:')) return yearKey === period.slice('year:'.length);
      return true;
    },
    [period]
  );

  const filteredSessions = useMemo(
    () => sessions.filter((s) => matchesPeriod(s.dateKey, s.monthKey, s.yearKey)),
    [sessions, matchesPeriod]
  );

  const filteredCaseVisits = useMemo(
    () => caseVisits.filter((v) => matchesPeriod(v.dateKey, v.monthKey, v.yearKey)),
    [caseVisits, matchesPeriod]
  );

  // Indicadores Gerais do Site no Período
  const siteSummary = useMemo(() => {
    const totalSessions = filteredSessions.length;
    const uniqueVisitorIds = new Set(filteredSessions.map((s) => s.visitorId).filter(Boolean));
    const uniqueVisitors = uniqueVisitorIds.size;
    const totalViews = filteredSessions.reduce((acc, s) => acc + (s.pageViews || 0), 0);
    const retainedSessions = filteredSessions.filter(
      (s) => s.retained || s.durationSec >= 15 || s.pageViews >= 2
    ).length;
    const retainedVisitors = new Set(
      filteredSessions
        .filter((s) => s.retained || s.durationSec >= 15 || s.pageViews >= 2)
        .map((s) => s.visitorId)
        .filter(Boolean)
    ).size;
    const bouncedSessions = Math.max(0, totalSessions - retainedSessions);
    const retentionRate = totalSessions > 0 ? Math.round((retainedSessions / totalSessions) * 100) : 0;

    const totalDurationSec = filteredSessions.reduce((acc, s) => acc + (s.durationSec || 0), 0);
    const avgDurationSec = totalSessions > 0 ? Math.round(totalDurationSec / totalSessions) : 0;
    const totalWhatsAppClicks = filteredCaseVisits.reduce(
      (acc, v) => acc + (v.whatsappClicks || 0),
      0
    );

    const mobileCount = filteredSessions.filter((s) => s.deviceType === 'mobile').length;
    const desktopCount = Math.max(0, totalSessions - mobileCount);

    return {
      totalSessions,
      uniqueVisitors,
      totalViews,
      retainedSessions,
      retainedVisitors,
      bouncedSessions,
      retentionRate,
      totalDurationSec,
      avgDurationSec,
      totalWhatsAppClicks,
      mobileCount,
      desktopCount
    };
  }, [filteredSessions, filteredCaseVisits]);

  // Série Temporal (Por Hora, Por Dia, Por Mês ou Por Ano)
  const timelineBuckets = useMemo(() => {
    const bucketMap = new Map<
      string,
      {
        key: string;
        sessions: number;
        visitorIds: Set<string>;
        views: number;
        retained: number;
        durationSec: number;
        whatsappClicks: number;
      }
    >();

    const ensureBucket = (key: string) => {
      if (!key) return null;
      let existing = bucketMap.get(key);
      if (!existing) {
        existing = {
          key,
          sessions: 0,
          visitorIds: new Set<string>(),
          views: 0,
          retained: 0,
          durationSec: 0,
          whatsappClicks: 0
        };
        bucketMap.set(key, existing);
      }
      return existing;
    };

    if (granularity === 'hour' && isSingleDayPeriod && (filteredSessions.length > 0 || filteredCaseVisits.length > 0)) {
      for (let h = 0; h < 24; h += 1) {
        ensureBucket(String(h).padStart(2, '0'));
      }
    }

    for (const s of filteredSessions) {
      const k =
        granularity === 'hour'
          ? getHourBucketKey(s.createdAt)
          : granularity === 'year'
          ? s.yearKey
          : granularity === 'month'
          ? s.monthKey
          : s.dateKey;
      const b = ensureBucket(k);
      if (!b) continue;
      b.sessions += 1;
      if (s.visitorId) b.visitorIds.add(s.visitorId);
      b.views += s.pageViews || 0;
      if (s.retained || s.durationSec >= 15 || s.pageViews >= 2) {
        b.retained += 1;
      }
      b.durationSec += s.durationSec || 0;
    }

    for (const v of filteredCaseVisits) {
      const k =
        granularity === 'hour'
          ? getHourBucketKey(v.createdAt)
          : granularity === 'year'
          ? v.yearKey
          : granularity === 'month'
          ? v.monthKey
          : v.dateKey;
      const b = ensureBucket(k);
      if (!b) continue;
      b.whatsappClicks += v.whatsappClicks || 0;
    }

    const sorted = Array.from(bucketMap.values())
      .map((b) => ({
        key: b.key,
        label: formatDateBucketLabel(b.key, granularity),
        tableLabel: formatBucketTableTitle(b.key, granularity),
        sessions: b.sessions,
        uniqueVisitors: b.visitorIds.size,
        views: b.views,
        retained: b.retained,
        avgDurationSec: b.sessions > 0 ? Math.round(b.durationSec / b.sessions) : 0,
        whatsappClicks: b.whatsappClicks
      }))
      .sort((a, b) => a.key.localeCompare(b.key));

    if (granularity === 'hour') return sorted;
    return granularity === 'day' ? sorted.slice(-31) : sorted.slice(-12);
  }, [filteredSessions, filteredCaseVisits, granularity, isSingleDayPeriod]);

  // Estudo Completo por Caso (combinando Analytics + Avaliações + Comentários + Compras)
  const caseStudies = useMemo(() => {
    const ratingsByCase = new Map<string, { sum: number; count: number }>();
    for (const r of ratings) {
      const prev = ratingsByCase.get(r.caseId) || { sum: 0, count: 0 };
      prev.sum += r.rating || 0;
      prev.count += 1;
      ratingsByCase.set(r.caseId, prev);
    }

    const commentsByCase = new Map<string, number>();
    for (const c of comments) {
      commentsByCase.set(c.caseId, (commentsByCase.get(c.caseId) || 0) + 1);
    }

    const purchasesByCase = new Map<string, { count: number; revenueKz: number }>();
    for (const p of purchases) {
      const prev = purchasesByCase.get(p.caseId) || { count: 0, revenueKz: 0 };
      prev.count += 1;
      prev.revenueKz += p.amountPaidKz || 0;
      purchasesByCase.set(p.caseId, prev);
    }

    const visitAgg = new Map<
      string,
      {
        caseId: string;
        caseNumber: string;
        caseTitle: string;
        views: number;
        visitorIds: Set<string>;
        durationSec: number;
        visitRecords: number;
        whatsappClicks: number;
        shareClicks: number;
        tabTotals: Record<AnalyticsCaseTabKey, number>;
      }
    >();

    for (const c of cases) {
      visitAgg.set(c.id, {
        caseId: c.id,
        caseNumber: c.caseNumber,
        caseTitle: c.title,
        views: 0,
        visitorIds: new Set<string>(),
        durationSec: 0,
        visitRecords: 0,
        whatsappClicks: 0,
        shareClicks: 0,
        tabTotals: { descricao: 0, evidencias: 0, pistas: 0, instrucoes: 0 }
      });
    }

    for (const v of filteredCaseVisits) {
      let agg = visitAgg.get(v.caseId);
      if (!agg) {
        agg = {
          caseId: v.caseId,
          caseNumber: v.caseNumber || 'CASO',
          caseTitle: v.caseTitle || v.caseId,
          views: 0,
          visitorIds: new Set<string>(),
          durationSec: 0,
          visitRecords: 0,
          whatsappClicks: 0,
          shareClicks: 0,
          tabTotals: { descricao: 0, evidencias: 0, pistas: 0, instrucoes: 0 }
        };
        visitAgg.set(v.caseId, agg);
      }
      agg.views += v.views || 0;
      if (v.visitorId) agg.visitorIds.add(v.visitorId);
      agg.durationSec += v.durationSec || 0;
      agg.visitRecords += 1;
      agg.whatsappClicks += v.whatsappClicks || 0;
      agg.shareClicks += v.shareClicks || 0;
      if (v.tabClicks) {
        (Object.keys(agg.tabTotals) as AnalyticsCaseTabKey[]).forEach((tKey) => {
          agg!.tabTotals[tKey] += v.tabClicks[tKey] || 0;
        });
      }
    }

    const caseLookup = new Map(cases.map((c) => [c.id, c]));

    const rows = Array.from(visitAgg.values()).map((agg) => {
      const caseObj = caseLookup.get(agg.caseId);
      const avgDurationSec =
        agg.visitRecords > 0 ? Math.round(agg.durationSec / agg.visitRecords) : 0;
      const conversionRate =
        agg.views > 0 ? Math.round((agg.whatsappClicks / agg.views) * 1000) / 10 : 0;

      let topTab: AnalyticsCaseTabKey | null = null;
      let topTabCount = 0;
      (Object.keys(agg.tabTotals) as AnalyticsCaseTabKey[]).forEach((tKey) => {
        if (agg.tabTotals[tKey] > topTabCount) {
          topTabCount = agg.tabTotals[tKey];
          topTab = tKey;
        }
      });

      const ratingStats = ratingsByCase.get(agg.caseId);
      const avgRating =
        ratingStats && ratingStats.count > 0
          ? Math.round((ratingStats.sum / ratingStats.count) * 10) / 10
          : caseObj?.ratingAverage || 0;

      return {
        caseId: agg.caseId,
        caseNumber: caseObj?.caseNumber || agg.caseNumber,
        caseTitle: caseObj?.title || agg.caseTitle,
        priceKz: caseObj?.priceKz ?? 0,
        status: caseObj?.status || 'PUBLICADO',
        views: agg.views,
        uniqueVisitors: agg.visitorIds.size,
        totalDurationSec: agg.durationSec,
        avgDurationSec,
        whatsappClicks: agg.whatsappClicks,
        shareClicks: agg.shareClicks,
        conversionRate,
        topTab,
        ratingCount: ratingStats?.count || caseObj?.ratingCount || 0,
        avgRating,
        commentsCount: commentsByCase.get(agg.caseId) || 0,
        confirmedPurchases: purchasesByCase.get(agg.caseId)?.count || 0,
        confirmedRevenueKz: purchasesByCase.get(agg.caseId)?.revenueKz || 0
      };
    });

    const filtered = caseSearch.trim()
      ? rows.filter((r) => {
          const q = caseSearch.trim().toLowerCase();
          return (
            r.caseTitle.toLowerCase().includes(q) ||
            r.caseNumber.toLowerCase().includes(q)
          );
        })
      : rows;

    return filtered.sort((a, b) => {
      if (caseSortBy === 'uniqueVisitors') {
        if (b.uniqueVisitors !== a.uniqueVisitors) return b.uniqueVisitors - a.uniqueVisitors;
      } else if (caseSortBy === 'avgDuration') {
        if (b.avgDurationSec !== a.avgDurationSec) return b.avgDurationSec - a.avgDurationSec;
      } else if (caseSortBy === 'whatsappClicks') {
        if (b.whatsappClicks !== a.whatsappClicks) return b.whatsappClicks - a.whatsappClicks;
      } else if (caseSortBy === 'conversion') {
        if (b.conversionRate !== a.conversionRate) return b.conversionRate - a.conversionRate;
      }
      if (b.views !== a.views) return b.views - a.views;
      return b.totalDurationSec - a.totalDurationSec || b.ratingCount - a.ratingCount;
    });
  }, [cases, filteredCaseVisits, ratings, comments, purchases, caseSearch, caseSortBy]);

  const topCase = useMemo(() => {
    const withViews = caseStudies.filter((c) => c.views > 0);
    if (withViews.length === 0) return null;
    return [...withViews].sort((a, b) => b.views - a.views || b.totalDurationSec - a.totalDurationSec)[0];
  }, [caseStudies]);

  // Distribuição de secções por onde as pessoas mais andaram
  const sectionFlow = useMemo(() => {
    const totals: Record<AnalyticsPageSection, number> = {
      home: 0,
      catalog: 0,
      'case-detail': 0,
      'how-it-works': 0
    };
    const entries: Record<AnalyticsPageSection, number> = {
      home: 0,
      catalog: 0,
      'case-detail': 0,
      'how-it-works': 0
    };

    for (const s of filteredSessions) {
      if (s.entryPath in entries) {
        entries[s.entryPath] += 1;
      }
      (Object.keys(totals) as AnalyticsPageSection[]).forEach((sec) => {
        totals[sec] += s.pagesVisited?.[sec] || 0;
      });
    }

    const totalPageHits = Object.values(totals).reduce((a, b) => a + b, 0);
    return (Object.keys(totals) as AnalyticsPageSection[])
      .map((key) => ({
        key,
        label: SECTION_LABELS[key],
        views: totals[key],
        entryCount: entries[key],
        sharePct: totalPageHits > 0 ? Math.round((totals[key] / totalPageHits) * 100) : 0
      }))
      .sort((a, b) => b.views - a.views);
  }, [filteredSessions]);

  // Mapa Real de Cliques
  const clickBreakdown = useMemo(() => {
    const totals: Partial<Record<AnalyticsClickKey, number>> = {};
    for (const s of filteredSessions) {
      if (!s.clickCounts) continue;
      (Object.keys(s.clickCounts) as AnalyticsClickKey[]).forEach((k) => {
        if (k in CLICK_LABELS) {
          totals[k] = (totals[k] || 0) + (s.clickCounts[k] || 0);
        }
      });
    }
    const items = (Object.keys(CLICK_LABELS) as AnalyticsClickKey[])
      .map((key) => ({
        key,
        label: CLICK_LABELS[key],
        clicks: totals[key] || 0
      }))
      .filter((item) => item.clicks > 0)
      .sort((a, b) => b.clicks - a.clicks);

    const maxClicks = items[0]?.clicks || 1;
    return { items, maxClicks, totalClicks: items.reduce((acc, i) => acc + i.clicks, 0) };
  }, [filteredSessions]);

  // Origens de Tráfego (Referrers reais)
  const referrerBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of filteredSessions) {
      const host = s.referrerHost || 'direct';
      map.set(host, (map.get(host) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([host, count]) => ({
        host: host === 'direct' ? 'Acesso Directo / Link Partilhado' : host,
        count,
        pct: filteredSessions.length > 0 ? Math.round((count / filteredSessions.length) * 100) : 0
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [filteredSessions]);

  const totalConfirmedRevenueKz = useMemo(
    () => purchases.reduce((acc, p) => acc + (p.amountPaidKz || 0), 0),
    [purchases]
  );

  const maxBucketViews = useMemo(
    () => Math.max(1, ...timelineBuckets.map((b) => b.views)),
    [timelineBuckets]
  );

  return (
    <div className="space-y-8">
      {/* Banner de Permissão se firestore.rules ainda não foi publicado */}
      {permissionError && (
        <div className="rounded-xl bg-amber-950/30 border border-amber-700/80 p-5 flex items-start gap-3.5 text-xs font-mono text-amber-200">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1.5">
            <div className="font-bold uppercase text-amber-300">
              Publicação das Novas Regras do Firestore Necessária
            </div>
            <p className="text-amber-200/90 leading-relaxed">
              {permissionError} Para activar a recolha de tráfego real no site, publique o ficheiro{' '}
              <strong className="text-white">firestore.rules</strong> atualizado na Consola do Firebase (Firestore Database → Regras).
            </p>
          </div>
        </div>
      )}

      {/* Barra Superior de Período, Calendário & Atualização */}
      <div className="rounded-xl bg-[#101116] border border-stone-800/90 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-red-400 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span>Estudo Completo do Site & Audiência Real</span>
            </div>
            <p className="text-xs font-mono text-stone-400">
              A visualizar: <strong className="text-[#F2EFE9]">{periodDescription}</strong>
              {' '}· Conta administrativa ignorada.
              {fetchedAt && (
                <span className="text-stone-500">
                  {' '}· Atualizado às{' '}
                  {new Intl.DateTimeFormat('pt-PT', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                  }).format(new Date(fetchedAt))}
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              const scope = baseTruncated ? getScopeFromPeriod(period) : undefined;
              void loadAnalytics(scope);
            }}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#16171F] hover:bg-[#1E202B] border border-stone-700 text-xs font-mono font-bold text-[#F2EFE9] transition-colors cursor-pointer disabled:opacity-60 shrink-0 self-start sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
        </div>

        <div className="pt-3 border-t border-stone-800/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Atalhos Rápidos */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'today', label: 'Hoje' },
                { id: 'yesterday', label: 'Ontem' },
                { id: '7d', label: '7 Dias' },
                { id: '30d', label: '30 Dias' },
                { id: 'year', label: 'Este Ano' },
                { id: 'all', label: 'Tudo' }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectPeriod(opt.id)}
                className={`px-3 py-2 rounded-lg text-xs font-mono transition-colors cursor-pointer border whitespace-nowrap ${
                  period === opt.id
                    ? 'bg-red-700 text-white border-red-600 font-bold'
                    : 'bg-[#0A0A0E] text-stone-400 hover:text-[#F2EFE9] border-stone-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Seletor Direto de Calendário (Dia), Mês e Ano */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 bg-[#0A0A0E] border rounded-lg px-2.5 py-1.5 text-xs font-mono cursor-pointer transition-colors focus-within:border-red-600 border-stone-800 hover:border-stone-700">
              <Calendar className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span className="text-stone-400 whitespace-nowrap">Dia:</span>
              <input
                type="date"
                aria-label="Escolher dia no calendário"
                value={calendarDate}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val) {
                    setCalendarDate(val);
                    handleSelectPeriod(`date:${val}`);
                  }
                }}
                className={`bg-transparent text-xs font-mono focus:outline-none cursor-pointer [color-scheme:dark] ${
                  period.startsWith('date:') ? 'text-white font-bold' : 'text-stone-200'
                }`}
              />
            </label>

            <div className="inline-flex items-center gap-1.5 bg-[#0A0A0E] border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs font-mono">
              <span className="text-stone-400 whitespace-nowrap">Mês:</span>
              <select
                aria-label="Escolher mês específico"
                value={period.startsWith('month:') ? period : ''}
                onChange={(e) => {
                  if (e.target.value) {
                    handleSelectPeriod(e.target.value as PeriodFilter);
                  }
                }}
                className={`bg-transparent text-xs font-mono focus:outline-none cursor-pointer ${
                  period.startsWith('month:') ? 'text-white font-bold' : 'text-stone-300'
                }`}
              >
                <option value="" className="bg-[#0A0A0E] text-stone-400">
                  Selecionar mês...
                </option>
                {monthOptionsForPickerYear.map((m) => (
                  <option key={m.value} value={m.value} className="bg-[#0A0A0E] text-stone-200">
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex items-center gap-1.5 bg-[#0A0A0E] border border-stone-800 rounded-lg px-2.5 py-1.5 text-xs font-mono">
              <span className="text-stone-400 whitespace-nowrap">Ano:</span>
              <select
                aria-label="Escolher ano específico"
                value={pickerYear}
                onChange={(e) => {
                  const chosenYear = e.target.value;
                  if (chosenYear) {
                    setPickerYear(chosenYear);
                    handleSelectPeriod(`year:${chosenYear}`);
                  }
                }}
                className={`bg-transparent text-xs font-mono focus:outline-none cursor-pointer ${
                  period.startsWith('year:') ? 'text-white font-bold' : 'text-stone-300'
                }`}
              >
                {availableYears.map((y) => (
                  <option key={y} value={y} className="bg-[#0A0A0E] text-stone-200">
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {baseTruncated && !scopedSessions && (
        <div className="rounded-lg border border-stone-800 bg-[#101116] px-4 py-2.5 text-[11px] font-mono text-stone-400">
          Visão geral carregada com os últimos 2.000 registos. Ao escolher um dia, mês ou ano específico, a base de dados consulta esse período diretamente.
        </div>
      )}

      {/* 1. KPIs PRINCIPAIS */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-xl bg-[#111216] border border-stone-800/80 animate-pulse p-5"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-mono text-stone-400 uppercase tracking-wider">
              <span>Entraram no Site</span>
              <Users className="w-4 h-4 text-red-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] mt-2 tabular-nums">
              {siteSummary.uniqueVisitors.toLocaleString('pt-AO')}
            </div>
            <div className="text-[11px] font-mono text-stone-500 mt-1 tabular-nums">
              {siteSummary.totalSessions.toLocaleString('pt-AO')} sessões registadas
            </div>
          </div>

          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-mono text-stone-400 uppercase tracking-wider">
              <span>Views Totais</span>
              <Eye className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] mt-2 tabular-nums">
              {siteSummary.totalViews.toLocaleString('pt-AO')}
            </div>
            <div className="text-[11px] font-mono text-stone-500 mt-1 tabular-nums">
              {siteSummary.totalSessions > 0
                ? `${(siteSummary.totalViews / siteSummary.totalSessions).toFixed(1)} págs/visita`
                : 'Páginas visualizadas'}
            </div>
          </div>

          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-mono text-emerald-400 uppercase tracking-wider">
              <span>Ficaram no Site</span>
              <UserCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-cinzel font-bold text-emerald-300 mt-2 tabular-nums">
              {siteSummary.retainedSessions.toLocaleString('pt-AO')}
            </div>
            <div className="text-[11px] font-mono text-stone-400 mt-1 tabular-nums">
              {siteSummary.retentionRate}% retenção · {siteSummary.bouncedSessions} saídas rápidas
            </div>
          </div>

          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-mono text-stone-400 uppercase tracking-wider">
              <span>Tempo Médio</span>
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] mt-2 tabular-nums">
              {formatDurationPt(siteSummary.avgDurationSec)}
            </div>
            <div className="text-[11px] font-mono text-stone-500 mt-1 tabular-nums">
              Total acumulado: {formatDurationPt(siteSummary.totalDurationSec)}
            </div>
          </div>

          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-mono text-red-400 uppercase tracking-wider">
              <span>Mais Acessado</span>
              <TrendingUp className="w-4 h-4 text-red-500" />
            </div>
            <div className="text-sm sm:text-base font-cinzel font-bold text-[#F2EFE9] mt-2 truncate">
              {topCase ? topCase.caseTitle : 'Sem acessos ainda'}
            </div>
            <div className="text-[11px] font-mono text-stone-400 mt-1 tabular-nums truncate">
              {topCase
                ? `${topCase.caseNumber} · ${topCase.views} views (${formatDurationPt(topCase.avgDurationSec)} média)`
                : 'Aguardar visitas a casos'}
            </div>
          </div>

          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-mono text-emerald-400 uppercase tracking-wider">
              <span>Cliques WhatsApp</span>
              <MessageSquare className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] mt-2 tabular-nums">
              {siteSummary.totalWhatsAppClicks.toLocaleString('pt-AO')}
            </div>
            <div className="text-[11px] font-mono text-stone-400 mt-1 tabular-nums">
              {purchases.length} vendas · {totalConfirmedRevenueKz.toLocaleString('pt-AO')} Kz
            </div>
          </div>
        </div>
      )}

      {/* 2. EVOLUÇÃO TEMPORAL (HORA / DIA / MÊS / ANO) */}
      <section className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-800/90 pb-4">
          <div className="space-y-1">
            <h2 className="text-lg font-cinzel font-bold text-[#F2EFE9] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-red-500" />
              <span>Tráfego por Hora, Dia, Mês e Ano</span>
            </h2>
            <p className="text-xs font-mono text-stone-400">
              {granularity === 'hour'
                ? `Distribuição horária (00h–23h) em ${periodDescription}.`
                : 'Compare visualizações, visitantes retidos e tempo de permanência ao longo do tempo.'}
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#0A0A0E] border border-stone-800 self-start sm:self-auto">
            {(
              [
                { id: 'hour', label: 'Por Hora' },
                { id: 'day', label: 'Por Dia' },
                { id: 'month', label: 'Por Mês' },
                { id: 'year', label: 'Por Ano' }
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGranularity(g.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                  granularity === g.id
                    ? 'bg-red-700 text-white font-bold'
                    : 'text-stone-400 hover:text-white'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        {timelineBuckets.length === 0 ? (
          <div className="py-10 text-center space-y-2 border border-dashed border-stone-800 rounded-lg bg-[#0B0C10]">
            <Activity className="w-6 h-6 text-stone-500 mx-auto" />
            <p className="text-xs font-mono text-stone-300">
              Ainda não existem visitas registadas para {periodDescription}.
            </p>
            <p className="text-[11px] font-mono text-stone-500 max-w-md mx-auto">
              Assim que houver acessos públicos nesta data, mês ou ano selecionados, os dados horários e diários aparecerão aqui automaticamente.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto pb-2">
              <div className="min-w-[560px] h-52 flex items-end gap-1.5 sm:gap-2.5 px-2 pt-6 border-b border-stone-800">
                {timelineBuckets.map((bucket) => {
                  const viewsH =
                    bucket.views > 0
                      ? Math.max(6, Math.round((bucket.views / maxBucketViews) * 100))
                      : 0;
                  const retainedH =
                    bucket.retained > 0
                      ? Math.max(6, Math.round((bucket.retained / maxBucketViews) * 100))
                      : 0;
                  return (
                    <div
                      key={bucket.key}
                      className="flex-1 min-w-[20px] flex flex-col items-center justify-end gap-2 h-full group"
                    >
                      <div className="text-[10px] font-mono text-stone-400 tabular-nums opacity-85 group-hover:text-white">
                        {bucket.views > 0 ? bucket.views : ''}
                      </div>
                      <div
                        className="w-full max-w-[30px] flex items-end justify-center gap-0.5 h-32"
                        title={`${bucket.tableLabel}: ${bucket.views} views · ${bucket.uniqueVisitors} visitantes · ${bucket.retained} ficaram · média ${formatDurationPt(bucket.avgDurationSec)}`}
                      >
                        <div
                          className={`w-1/2 rounded-t transition-all ${
                            viewsH > 0 ? 'bg-red-600/85 hover:bg-red-500' : 'bg-stone-800/50 h-[2px]'
                          }`}
                          style={viewsH > 0 ? { height: `${viewsH}%` } : undefined}
                        />
                        <div
                          className={`w-1/2 rounded-t transition-all ${
                            retainedH > 0 ? 'bg-emerald-500/80 hover:bg-emerald-400' : 'bg-stone-800/30 h-[2px]'
                          }`}
                          style={retainedH > 0 ? { height: `${retainedH}%` } : undefined}
                        />
                      </div>
                      <span className="text-[10px] font-mono text-stone-400 tabular-nums pb-1 whitespace-nowrap">
                        {bucket.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 text-[11px] font-mono text-stone-400">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-red-600 inline-block" aria-hidden="true" />
                  <span>Views Totais</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-emerald-500 inline-block" aria-hidden="true" />
                  <span>Pessoas que Ficaram (Retidos)</span>
                </span>
              </div>
              <span className="text-stone-500">Passe o rato nas colunas para detalhes completos</span>
            </div>

            {/* Tabela Resumo Temporal Compacta */}
            <div className="overflow-x-auto border border-stone-800/80 rounded-lg">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-[#0B0C10] text-stone-400 uppercase text-[10px] border-b border-stone-800">
                  <tr>
                    <th className="py-2.5 px-3">
                      {granularity === 'hour' ? 'Horário' : 'Período'}
                    </th>
                    <th className="py-2.5 px-3 text-right">Visitantes</th>
                    <th className="py-2.5 px-3 text-right">Sessões</th>
                    <th className="py-2.5 px-3 text-right">Views</th>
                    <th className="py-2.5 px-3 text-right">Ficaram</th>
                    <th className="py-2.5 px-3 text-right">Tempo Médio</th>
                    <th className="py-2.5 px-3 text-right">Cliques WhatsApp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/70">
                  {(granularity === 'hour'
                    ? [...timelineBuckets].filter((b) => b.sessions > 0 || b.views > 0 || b.whatsappClicks > 0).reverse()
                    : [...timelineBuckets].reverse().slice(0, 12)
                  ).map((b) => (
                    <tr key={b.key} className="hover:bg-[#16171F]/70 transition-colors">
                      <td className="py-2.5 px-3 text-[#F2EFE9] font-bold tabular-nums">
                        {b.tableLabel}
                      </td>
                      <td className="py-2.5 px-3 text-right text-stone-300 tabular-nums">{b.uniqueVisitors}</td>
                      <td className="py-2.5 px-3 text-right text-stone-300 tabular-nums">{b.sessions}</td>
                      <td className="py-2.5 px-3 text-right text-amber-300 font-bold tabular-nums">{b.views}</td>
                      <td className="py-2.5 px-3 text-right text-emerald-400 tabular-nums">{b.retained}</td>
                      <td className="py-2.5 px-3 text-right text-stone-300 tabular-nums">
                        {formatDurationPt(b.avgDurationSec)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-red-400 font-bold tabular-nums">
                        {b.whatsappClicks}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* 3. ESTUDO COMPLETO POR CASO */}
      <section className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-stone-800/90 pb-4">
          <div className="space-y-1">
            <h2 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
              Desempenho por Caso (Views, Permanência & Conversão)
            </h2>
            <p className="text-xs font-mono text-stone-400">
              Veja exatamente qual caso recebe mais cliques, quanto tempo os leitores ficam nele e quantos pedem o PDF.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={caseSearch}
                onChange={(e) => setCaseSearch(e.target.value)}
                placeholder="Filtrar caso..."
                className="bg-[#0A0A0E] border border-stone-800 rounded-lg pl-8 pr-3 py-2 text-xs font-mono text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-red-600"
              />
            </div>

            <div className="inline-flex items-center gap-1.5 text-xs font-mono">
              <ArrowUpDown className="w-3.5 h-3.5 text-stone-400" />
              <select
                aria-label="Ordenar casos por métrica"
                value={caseSortBy}
                onChange={(e) => setCaseSortBy(e.target.value as CaseSortKey)}
                className="bg-[#0A0A0E] border border-stone-800 rounded-lg px-3 py-2 text-xs font-mono text-stone-200 focus:outline-none focus:border-red-600 cursor-pointer"
              >
                <option value="views">Ordenar: Mais Views</option>
                <option value="uniqueVisitors">Ordenar: Visitantes Únicos</option>
                <option value="avgDuration">Ordenar: Maior Tempo Médio</option>
                <option value="whatsappClicks">Ordenar: Cliques WhatsApp</option>
                <option value="conversion">Ordenar: Taxa de Interesse (%)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto border border-stone-800/80 rounded-lg">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#0B0C10] text-stone-400 uppercase text-[10px] border-b border-stone-800">
              <tr>
                <th className="py-3 px-3">#</th>
                <th className="py-3 px-3">Caso</th>
                <th className="py-3 px-3 text-right">Views</th>
                <th className="py-3 px-3 text-right">Pessoas</th>
                <th className="py-3 px-3 text-right">Tempo Médio</th>
                <th className="py-3 px-3 text-right">WhatsApp</th>
                <th className="py-3 px-3 text-right">Interesse</th>
                <th className="py-3 px-3">Separador Top</th>
                <th className="py-3 px-3 text-right">Comunidade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/70">
              {caseStudies.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-stone-500">
                    Nenhum caso corresponde ao filtro atual.
                  </td>
                </tr>
              ) : (
                caseStudies.map((row, idx) => (
                  <tr key={row.caseId} className="hover:bg-[#16171F]/70 transition-colors">
                    <td className="py-3 px-3 text-stone-500 font-bold tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-3 px-3 min-w-[210px]">
                      <div className="flex items-center gap-2">
                        <span className="text-red-400 font-bold">{row.caseNumber}</span>
                        {isFreeCasePrice(row.priceKz) ? (
                          <span className="text-[10px] text-emerald-400 font-bold">GRÁTIS</span>
                        ) : (
                          <span className="text-[10px] text-stone-500 tabular-nums">
                            {row.priceKz.toLocaleString('pt-AO')} Kz
                          </span>
                        )}
                      </div>
                      <div className="text-[#F2EFE9] font-cinzel font-bold text-sm truncate max-w-xs">
                        {row.caseTitle}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-[#F2EFE9] tabular-nums">
                      {row.views}
                    </td>
                    <td className="py-3 px-3 text-right text-stone-300 tabular-nums">
                      {row.uniqueVisitors}
                    </td>
                    <td className="py-3 px-3 text-right text-amber-300 tabular-nums">
                      {formatDurationPt(row.avgDurationSec)}
                    </td>
                    <td className="py-3 px-3 text-right text-emerald-400 font-bold tabular-nums">
                      {row.whatsappClicks}
                    </td>
                    <td className="py-3 px-3 text-right text-stone-300 tabular-nums">
                      {row.conversionRate}%
                    </td>
                    <td className="py-3 px-3 text-stone-400 whitespace-nowrap">
                      {row.topTab ? TAB_LABELS[row.topTab] : '—'}
                    </td>
                    <td className="py-3 px-3 text-right text-stone-400 tabular-nums whitespace-nowrap">
                      {row.ratingCount > 0 ? `${row.avgRating}★ (${row.ratingCount})` : '—'} ·{' '}
                      {row.commentsCount} com.
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. POR ONDE MAIS ANDARAM & ONDE CLICARAM */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Por Onde as Pessoas Mais Andaram */}
        <section className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 sm:p-6 space-y-5">
          <div className="border-b border-stone-800/90 pb-3.5 space-y-1">
            <h2 className="text-lg font-cinzel font-bold text-[#F2EFE9] flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-red-500" />
              <span>Por Onde Mais Andaram</span>
            </h2>
            <p className="text-xs font-mono text-stone-400">
              Secções mais percorridas, dispositivos e portas de entrada no site.
            </p>
          </div>

          <div className="space-y-3.5">
            {sectionFlow.map((sec) => (
              <div key={sec.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[#F2EFE9] font-semibold">{sec.label}</span>
                  <span className="text-stone-400 tabular-nums">
                    <strong className="text-[#F2EFE9]">{sec.views}</strong> views ({sec.sharePct}%) ·{' '}
                    {sec.entryCount} entradas
                  </span>
                </div>
                <div className="h-2 bg-[#090A0D] border border-stone-800 overflow-hidden">
                  <div
                    className="h-full bg-red-600 transition-all"
                    style={{ width: `${sec.sharePct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Dispositivos e Origens */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-stone-800/80">
            <div className="p-3.5 rounded-lg bg-[#0B0C10] border border-stone-800/80 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                Dispositivos
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="inline-flex items-center gap-1.5 text-stone-200">
                  <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Telemóvel</span>
                </span>
                <span className="font-bold text-[#F2EFE9] tabular-nums">
                  {siteSummary.mobileCount} (
                  {siteSummary.totalSessions > 0
                    ? Math.round((siteSummary.mobileCount / siteSummary.totalSessions) * 100)
                    : 0}
                  %)
                </span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="inline-flex items-center gap-1.5 text-stone-200">
                  <Monitor className="w-3.5 h-3.5 text-amber-400" />
                  <span>Computador</span>
                </span>
                <span className="font-bold text-[#F2EFE9] tabular-nums">
                  {siteSummary.desktopCount} (
                  {siteSummary.totalSessions > 0
                    ? Math.round((siteSummary.desktopCount / siteSummary.totalSessions) * 100)
                    : 0}
                  %)
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#0B0C10] border border-stone-800/80 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                Origens de Tráfego
              </div>
              {referrerBreakdown.length === 0 ? (
                <div className="text-xs font-mono text-stone-500">Sem registos neste período</div>
              ) : (
                <ul className="space-y-1 text-xs font-mono">
                  {referrerBreakdown.map((ref) => (
                    <li key={ref.host} className="flex items-center justify-between gap-2">
                      <span className="text-stone-300 truncate">{ref.host}</span>
                      <span className="text-stone-400 tabular-nums shrink-0">
                        {ref.count} ({ref.pct}%)
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* Mapa Real de Cliques */}
        <section className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 sm:p-6 space-y-5">
          <div className="border-b border-stone-800/90 pb-3.5 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-lg font-cinzel font-bold text-[#F2EFE9] flex items-center gap-2">
                <MousePointerClick className="w-4 h-4 text-amber-400" />
                <span>Onde as Pessoas Clicaram</span>
              </h2>
              <p className="text-xs font-mono text-stone-400">
                Interacções reais captadas nos botões, casos e elementos do site.
              </p>
            </div>
            <span className="text-xs font-mono text-amber-300 font-bold tabular-nums shrink-0">
              {clickBreakdown.totalClicks} cliques
            </span>
          </div>

          {clickBreakdown.items.length === 0 ? (
            <div className="py-10 text-center space-y-2 border border-dashed border-stone-800 rounded-lg bg-[#0B0C10]">
              <MousePointerClick className="w-6 h-6 text-stone-500 mx-auto" />
              <p className="text-xs font-mono text-stone-400">
                Ainda sem cliques registados neste período.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {clickBreakdown.items.map((item) => {
                const barWidth = Math.max(
                  4,
                  Math.round((item.clicks / clickBreakdown.maxClicks) * 100)
                );
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-stone-200 truncate">{item.label}</span>
                      <span className="text-amber-300 font-bold tabular-nums shrink-0">
                        {item.clicks}
                      </span>
                    </div>
                    <div className="h-1.5 bg-[#090A0D] border border-stone-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-500/85 transition-all"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
