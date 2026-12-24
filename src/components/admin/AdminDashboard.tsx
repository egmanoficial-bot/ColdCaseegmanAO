import React, { useState, useMemo, useEffect } from 'react';
import {
  ColdCaseItem,
  PublicationStatus,
  AdminUser,
  PurchaseRecord,
  AdminRatingRecord,
  CaseCommentRecord
} from '../../types/case';
import { caseStorage } from '../../services/caseStorage';
import { purchaseStorage } from '../../services/purchaseStorage';
import { ratingStorage } from '../../services/ratingStorage';
import { commentStorage } from '../../services/commentStorage';
import { AdminPurchasesSection } from './AdminPurchasesSection';
import { AdminRatingsSection } from './AdminRatingsSection';
import { AdminCommentsSection } from './AdminCommentsSection';
import { AdminAnalyticsSection } from './AdminAnalyticsSection';
import { AdminGameEditor } from './AdminGameEditor';
import { AdminAssistantSection } from './AdminAssistantSection';
import { RatingBadge } from '../StarRating';
import { SafeImage } from '../SafeImage';
import { CategoryBadge, DifficultyPlate } from '../DossierMetaPlates';
import { formatCasePlayers, getCaseVictims } from '../../utils/caseStyles';
import { isFreeCasePrice, isPromotionalCase } from '../../utils/currency';
import { isPaginaViradaCase } from '../../data/paginaViradaGame';
import {
  combineLocalDateAndTimeToIso,
  formatScheduledCountdownPt,
  formatScheduledDateTimePt,
  getTodayLocalDateStr,
  splitIsoToLocalDateAndTime
} from '../../utils/schedule';
import {
  FolderPlus,
  Eye,
  Edit3,
  Trash2,
  Star,
  Search,
  LogOut,
  FileText,
  Lock,
  MapPin,
  Receipt,
  FolderOpen,
  MessageSquareText,
  ShieldAlert,
  ChevronDown,
  Users,
  BarChart3,
  CalendarClock,
  Clock,
  Gamepad2,
  Bot,
  X
} from 'lucide-react';

const ADMIN_BANNER_BG_IMG = '/assets/aistudio/archive_folders_drawer.jpg';

interface AdminDashboardProps {
  adminUser: AdminUser;
  onLogout: () => void;
  onOpenCreateCase: () => void;
  onEditCase: (caseItem: ColdCaseItem) => void;
  onPreviewCase: (caseItem: ColdCaseItem) => void;
  onViewAsClient: () => void;
  cases: ColdCaseItem[];
  onCasesUpdated: () => void;
  onNotify?: (message: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  adminUser,
  onLogout,
  onOpenCreateCase,
  onEditCase,
  onPreviewCase,
  onViewAsClient,
  cases,
  onCasesUpdated,
  onNotify
}) => {
  const [activeTab, setActiveTab] = useState<'cases' | 'assistant' | 'game' | 'analytics' | 'purchases' | 'ratings' | 'comments'>('cases');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('TODOS');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [scheduleModalCase, setScheduleModalCase] = useState<ColdCaseItem | null>(null);
  const [scheduleDate, setScheduleDate] = useState<string>('');
  const [scheduleTime, setScheduleTime] = useState<string>('18:00');
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [isSavingSchedule, setIsSavingSchedule] = useState(false);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>(() => purchaseStorage.getPurchases());
  const [purchasePermissionError, setPurchasePermissionError] = useState<string | null>(() =>
    purchaseStorage.getPermissionError()
  );
  const [ratings, setRatings] = useState<AdminRatingRecord[]>(() => ratingStorage.getRatings());
  const [ratingPermissionError, setRatingPermissionError] = useState<string | null>(() =>
    ratingStorage.getPermissionError()
  );
  const [comments, setComments] = useState<CaseCommentRecord[]>(() =>
    commentStorage.getAdminComments()
  );
  const [commentPermissionError, setCommentPermissionError] = useState<string | null>(() =>
    commentStorage.getPermissionError()
  );

  useEffect(() => {
    setPurchases(purchaseStorage.getPurchases());
    setPurchasePermissionError(purchaseStorage.getPermissionError());
    const unsubPurchases = purchaseStorage.subscribe(() => {
      setPurchases(purchaseStorage.getPurchases());
      setPurchasePermissionError(purchaseStorage.getPermissionError());
    });

    setRatings(ratingStorage.getRatings());
    setRatingPermissionError(ratingStorage.getPermissionError());
    const unsubRatings = ratingStorage.subscribe(() => {
      setRatings(ratingStorage.getRatings());
      setRatingPermissionError(ratingStorage.getPermissionError());
    });

    setComments(commentStorage.getAdminComments());
    setCommentPermissionError(commentStorage.getPermissionError());
    const unsubComments = commentStorage.subscribeAdmin(() => {
      setComments(commentStorage.getAdminComments());
      setCommentPermissionError(commentStorage.getPermissionError());
    });

    return () => {
      unsubPurchases();
      unsubRatings();
      unsubComments();
    };
  }, []);

  const metrics = useMemo(() => {
    return {
      total: cases.length,
      published: cases.filter((c) => c.status === 'PUBLICADO').length,
      scheduled: cases.filter((c) => c.status === 'AGENDADO').length,
      review: cases.filter((c) => c.status === 'EM_REVISAO').length,
      draft: cases.filter((c) => c.status === 'RASCUNHO').length,
      archived: cases.filter((c) => c.status === 'ARQUIVADO').length
    };
  }, [cases]);

  const filteredCases = useMemo(() => {
    return cases.filter((c) => {
      if (selectedStatusFilter === 'PROMO') {
        if (!isPromotionalCase(c)) return false;
      } else if (selectedStatusFilter === 'PROMO_DESTAQUE') {
        if (!isPromotionalCase(c) || !c.featured) return false;
      } else if (selectedStatusFilter !== 'TODOS' && c.status !== selectedStatusFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = c.title.toLowerCase().includes(q);
        const matchesNumber = c.caseNumber.toLowerCase().includes(q);
        const matchesVictim = getCaseVictims(c).some(
          (v) =>
            v.name.toLowerCase().includes(q) ||
            (v.occupation || '').toLowerCase().includes(q) ||
            (v.location || '').toLowerCase().includes(q)
        );
        const matchesLocation = c.location.toLowerCase().includes(q);
        const matchesRegion = (c.countryRegion || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesNumber && !matchesVictim && !matchesLocation && !matchesRegion) {
          return false;
        }
      }
      return true;
    });
  }, [cases, selectedStatusFilter, searchQuery]);

  const featuredRankMap = useMemo(() => {
    const map = new Map<string, number>();
    let rank = 1;
    cases.forEach((c) => {
      if (!isPromotionalCase(c) && c.featured && rank <= 3) {
        map.set(c.id, rank++);
      }
    });
    return map;
  }, [cases]);

  const paidFeaturedCount = useMemo(
    () => cases.filter((c) => !isPromotionalCase(c) && c.featured).length,
    [cases]
  );

  const freeFeaturedCount = useMemo(
    () => cases.filter((c) => isPromotionalCase(c) && c.featured).length,
    [cases]
  );

  const freeTotalCount = useMemo(
    () => cases.filter((c) => isPromotionalCase(c)).length,
    [cases]
  );

  const openScheduleModal = (caseItem: ColdCaseItem) => {
    const split = splitIsoToLocalDateAndTime(caseItem.scheduledAt);
    setScheduleDate(split.date);
    setScheduleTime(split.time);
    setScheduleError(null);
    setScheduleModalCase(caseItem);
  };

  const handleConfirmQuickSchedule = async () => {
    if (!scheduleModalCase) return;
    const iso = combineLocalDateAndTimeToIso(scheduleDate, scheduleTime);
    if (!iso) {
      setScheduleError('Seleccione um dia e uma hora válidos.');
      return;
    }
    if (Date.parse(iso) <= Date.now()) {
      setScheduleError('Escolha uma data e hora no futuro para o lançamento automático.');
      return;
    }
    setIsSavingSchedule(true);
    setScheduleError(null);
    try {
      await caseStorage.setCaseStatus(scheduleModalCase.id, 'AGENDADO', iso);
      onCasesUpdated();
      onNotify?.(
        `Caso "${scheduleModalCase.title}" agendado para lançamento automático em ${formatScheduledDateTimePt(iso)}.`
      );
      setScheduleModalCase(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao guardar o agendamento.';
      setScheduleError(msg);
    } finally {
      setIsSavingSchedule(false);
    }
  };

  const handleStatusChange = async (id: string, newStatus: PublicationStatus) => {
    if (newStatus === 'AGENDADO') {
      const target = cases.find((c) => c.id === id);
      if (target) {
        openScheduleModal(target);
      }
      return;
    }
    await caseStorage.setCaseStatus(id, newStatus);
    onCasesUpdated();
  };

  const handleToggleFeatured = async (id: string) => {
    const res = await caseStorage.setFeaturedCase(id);
    if (res.limitReached) {
      onNotify?.('Já existem 3 casos normais em destaque (máximo permitido). Remova um antes de adicionar outro.');
      return;
    }
    if (res.isFree) {
      onNotify?.(
        res.featured
          ? `Caso promocional priorizado no início do carrossel (${res.count} em destaque).`
          : 'Destaque prioritário removido (o caso continua em Casos Promocionais).'
      );
    } else {
      onNotify?.(
        res.featured
          ? `Caso adicionado aos destaques do Início (${res.count}/3).`
          : 'Caso removido dos destaques da página inicial.'
      );
    }
    onCasesUpdated();
  };

  const handleDeleteCase = async (id: string) => {
    await caseStorage.deleteCase(id);
    setDeleteConfirmId(null);
    onCasesUpdated();
  };

  return (
    <div className="bg-[#08080B] pb-16">
      {/* 1. CABEÇALHO CINEMATOGRÁFICO DO PAINEL ADMINISTRATIVO */}
      <header className="relative overflow-hidden border-b border-stone-800/80 bg-[#070709]">
        <div className="absolute inset-0 pointer-events-none select-none">
          <img
            src={ADMIN_BANNER_BG_IMG}
            alt=""
            aria-hidden="true"
            loading="eager"
            decoding="async"
            className="w-full h-full object-cover object-right opacity-35 sm:opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#070709] via-[#070709]/92 to-[#070709]/40" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08080B] via-transparent to-[#070709]/70" />
        </div>

        <div className="relative z-10 w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-10 sm:py-12 flex flex-col lg:flex-row lg:items-end justify-between gap-7">
          <div className="flex items-start gap-4 sm:gap-5 max-w-3xl">
            <div className="shrink-0 pt-1">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-red-950/60 border border-red-700/50 flex items-center justify-center shadow-[0_8px_24px_rgba(185,28,28,0.22)]">
                <ShieldAlert className="w-7 h-7 sm:w-8 sm:h-8 text-red-500" />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono text-stone-400">
                <span className="w-5 h-0.5 bg-red-600 shrink-0" aria-hidden="true" />
                <span className="text-red-500 font-bold uppercase tracking-[0.2em]">
                  Área Administrativa
                </span>
                <span className="text-stone-600" aria-hidden="true">·</span>
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-950/45 border border-emerald-800/60 text-emerald-300 text-[11px]">
                  Sessão: <strong>{adminUser.email}</strong>
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-cinzel font-black text-[#F2EFE9] tracking-tight uppercase">
                GESTÃO DE CASOS & <span className="text-red-500">ARQUIVO PRIVADO</span>
              </h1>

              <p className="text-xs sm:text-sm text-stone-300 max-w-2xl leading-relaxed">
                Adicione processos, defina o país ou região e tarifa de venda, carregue fotografias de divulgação autorizada e proteja a solução no cofre privado.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto shrink-0">
            <button
              onClick={onViewAsClient}
              type="button"
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#111216]/90 hover:bg-[#191B22] text-stone-200 hover:text-[#F2EFE9] border border-stone-800 text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4 text-red-400" />
              <span>Ver Catálogo</span>
            </button>

            <button
              onClick={onOpenCreateCase}
              type="button"
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-red-700 hover:bg-red-600 active:bg-red-800 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer shadow-[0_6px_18px_rgba(185,28,28,0.32)]"
            >
              <FolderPlus className="w-4 h-4" />
              <span>+ Novo Caso</span>
            </button>

            <button
              onClick={onLogout}
              type="button"
              title="Encerrar sessão de administrador"
              aria-label="Encerrar sessão de administrador"
              className="p-2.5 rounded-lg bg-[#111216]/90 hover:bg-red-950/70 text-stone-300 hover:text-red-400 border border-stone-800 hover:border-red-700 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 pt-8 space-y-8">
        {/* 2. INDICADORES (METRICS CARDS) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col justify-between">
            <div className="text-[11px] font-mono text-stone-400 uppercase tracking-wider">
              Total de Casos
            </div>
            <div className="text-2xl sm:text-3xl font-cinzel font-bold text-[#F2EFE9] mt-2 tabular-nums">
              {metrics.total}
            </div>
            <div className="text-[10px] font-mono text-stone-500 mt-1">Base de dados</div>
          </div>

          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col justify-between">
            <div className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider">
              Publicados
            </div>
            <div className="text-2xl sm:text-3xl font-cinzel font-bold text-emerald-300 mt-2 tabular-nums">
              {metrics.published}
            </div>
            <div className="text-[10px] font-mono text-emerald-500/80 mt-1">Visíveis no catálogo</div>
          </div>

          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col justify-between">
            <div className="text-[11px] font-mono text-sky-400 uppercase tracking-wider">
              Agendados
            </div>
            <div className="text-2xl sm:text-3xl font-cinzel font-bold text-sky-300 mt-2 tabular-nums">
              {metrics.scheduled}
            </div>
            <div className="text-[10px] font-mono text-sky-400/80 mt-1">Lançamento programado</div>
          </div>

          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col justify-between">
            <div className="text-[11px] font-mono text-red-400 uppercase tracking-wider">
              Em Revisão
            </div>
            <div className="text-2xl sm:text-3xl font-cinzel font-bold text-red-300 mt-2 tabular-nums">
              {metrics.review}
            </div>
            <div className="text-[10px] font-mono text-red-400/80 mt-1">A verificar prévia</div>
          </div>

          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col justify-between">
            <div className="text-[11px] font-mono text-stone-400 uppercase tracking-wider">
              Rascunhos
            </div>
            <div className="text-2xl sm:text-3xl font-cinzel font-bold text-stone-300 mt-2 tabular-nums">
              {metrics.draft}
            </div>
            <div className="text-[10px] font-mono text-stone-500 mt-1">Em preparação</div>
          </div>

          <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-5 flex flex-col justify-between">
            <div className="text-[11px] font-mono text-stone-500 uppercase tracking-wider">
              Arquivados
            </div>
            <div className="text-2xl sm:text-3xl font-cinzel font-bold text-stone-400 mt-2 tabular-nums">
              {metrics.archived}
            </div>
            <div className="text-[10px] font-mono text-stone-500 mt-1">Fora de catálogo</div>
          </div>
        </div>

        {/* 3. SEPARADORES DE TRABALHO */}
        <div className="rounded-xl bg-[#101116] border border-stone-800/90 p-1.5 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('cases')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
              activeTab === 'cases'
                ? 'bg-red-700 text-white font-bold shadow-[0_4px_14px_rgba(185,28,28,0.28)]'
                : 'text-stone-400 hover:text-[#F2EFE9] hover:bg-[#17181E]'
            }`}
          >
            <FolderOpen className={`w-4 h-4 ${activeTab === 'cases' ? 'text-white' : 'text-red-500'}`} />
            <span>Casos & Dossiês ({cases.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('assistant')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
              activeTab === 'assistant'
                ? 'bg-red-700 text-white font-bold shadow-[0_4px_14px_rgba(185,28,28,0.28)]'
                : 'text-stone-400 hover:text-[#F2EFE9] hover:bg-[#17181E]'
            }`}
          >
            <Bot className={`w-4 h-4 ${activeTab === 'assistant' ? 'text-white' : 'text-red-400'}`} />
            <span>Assistente IA</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-red-700 text-white font-bold shadow-[0_4px_14px_rgba(185,28,28,0.28)]'
                : 'text-stone-400 hover:text-[#F2EFE9] hover:bg-[#17181E]'
            }`}
          >
            <BarChart3 className={`w-4 h-4 ${activeTab === 'analytics' ? 'text-white' : 'text-amber-400'}`} />
            <span>Estudo & Tráfego</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('purchases')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
              activeTab === 'purchases'
                ? 'bg-red-700 text-white font-bold shadow-[0_4px_14px_rgba(185,28,28,0.28)]'
                : 'text-stone-400 hover:text-[#F2EFE9] hover:bg-[#17181E]'
            }`}
          >
            <Receipt className={`w-4 h-4 ${activeTab === 'purchases' ? 'text-white' : 'text-emerald-400'}`} />
            <span>Registo de Compras ({purchases.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('ratings')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
              activeTab === 'ratings'
                ? 'bg-red-700 text-white font-bold shadow-[0_4px_14px_rgba(185,28,28,0.28)]'
                : 'text-stone-400 hover:text-[#F2EFE9] hover:bg-[#17181E]'
            }`}
          >
            <Star className={`w-4 h-4 ${activeTab === 'ratings' ? 'text-white' : 'text-amber-400'}`} />
            <span>Avaliações ({ratings.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('comments')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
              activeTab === 'comments'
                ? 'bg-red-700 text-white font-bold shadow-[0_4px_14px_rgba(185,28,28,0.28)]'
                : 'text-stone-400 hover:text-[#F2EFE9] hover:bg-[#17181E]'
            }`}
          >
            <MessageSquareText className={`w-4 h-4 ${activeTab === 'comments' ? 'text-white' : 'text-red-500'}`} />
            <span>Comentários ({comments.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('game')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer ${
              activeTab === 'game'
                ? 'bg-red-700 text-white font-bold shadow-[0_4px_14px_rgba(185,28,28,0.28)]'
                : 'text-stone-400 hover:text-[#F2EFE9] hover:bg-[#17181E]'
            }`}
          >
            <Gamepad2 className={`w-4 h-4 ${activeTab === 'game' ? 'text-white' : 'text-amber-400'}`} />
            <span>Jogo Interativo</span>
          </button>
        </div>

        {activeTab === 'assistant' ? (
          <AdminAssistantSection
            cases={cases}
            purchases={purchases}
            ratings={ratings}
            comments={comments}
            onCasesUpdated={onCasesUpdated}
            onNotify={(msg) => onNotify?.(msg)}
          />
        ) : activeTab === 'analytics' ? (
          <AdminAnalyticsSection
            cases={cases}
            purchases={purchases}
            ratings={ratings}
            comments={comments}
          />
        ) : activeTab === 'purchases' ? (
          <AdminPurchasesSection
            cases={cases}
            purchases={purchases}
            permissionError={purchasePermissionError}
            onNotify={(msg) => onNotify?.(msg)}
          />
        ) : activeTab === 'ratings' ? (
          <AdminRatingsSection
            cases={cases}
            ratings={ratings}
            permissionError={ratingPermissionError}
            onNotify={(msg) => onNotify?.(msg)}
          />
        ) : activeTab === 'comments' ? (
          <AdminCommentsSection
            cases={cases}
            comments={comments}
            permissionError={commentPermissionError}
            onNotify={(msg) => onNotify?.(msg)}
          />
        ) : activeTab === 'game' ? (
          <AdminGameEditor
            cases={cases}
            onNotify={(msg) => onNotify?.(msg)}
          />
        ) : (
          <div className="space-y-6">
            {/* Aviso de Protecção do Cofre Privado */}
            <div className="rounded-xl bg-[#111216] border border-red-900/60 p-5 flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-lg bg-red-950/60 border border-red-800/60 flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4 text-red-500" />
              </div>
              <div className="text-xs text-stone-300 leading-relaxed space-y-1">
                <div className="font-mono font-bold text-red-400 uppercase tracking-wider">
                  Proteção da Área Privada & Entrega Manual
                </div>
                <p>
                  A solução confidencial permanece isolada no servidor privado. Os clientes consultam apenas os dados públicos autorizados e solicitam o PDF completo manualmente via WhatsApp.
                </p>
              </div>
            </div>

            {/* Barra de Pesquisa e Filtro de Estado */}
            <div className="rounded-xl bg-[#101116] border border-stone-800/90 p-3 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-lg">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar por número, título, vítima, país ou local..."
                  className="w-full bg-[#0A0A0E] border border-stone-800 rounded-lg pl-10 pr-4 py-2.5 text-xs font-mono text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-red-600 transition-colors"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
                {(['TODOS', 'PUBLICADO', 'AGENDADO', 'EM_REVISAO', 'RASCUNHO', 'ARQUIVADO', 'PROMO', 'PROMO_DESTAQUE'] as const).map((st) => {
                  const isPromoFilter = st === 'PROMO' || st === 'PROMO_DESTAQUE';
                  return (
                    <button
                      key={st}
                      onClick={() => setSelectedStatusFilter(st)}
                      type="button"
                      className={`px-3 py-2 rounded-lg text-xs font-mono transition-colors whitespace-nowrap cursor-pointer border ${
                        selectedStatusFilter === st
                          ? isPromoFilter
                            ? 'bg-emerald-700 text-white border-emerald-500 font-bold'
                            : 'bg-red-700 text-white border-red-600 font-bold'
                          : isPromoFilter
                          ? 'bg-[#0A1210] text-emerald-300/90 hover:text-emerald-200 border-emerald-900/70 hover:border-emerald-700'
                          : 'bg-[#0A0A0E] text-stone-400 hover:text-[#F2EFE9] border-stone-800 hover:border-stone-700'
                      }`}
                    >
                      {st === 'TODOS'
                        ? 'Todos os Casos'
                        : st === 'PUBLICADO'
                        ? 'Publicados'
                        : st === 'AGENDADO'
                        ? 'Agendados'
                        : st === 'EM_REVISAO'
                        ? 'Em Revisão'
                        : st === 'RASCUNHO'
                        ? 'Rascunhos'
                        : st === 'ARQUIVADO'
                        ? 'Arquivados'
                        : st === 'PROMO'
                        ? `Promocionais (${freeTotalCount})`
                        : `Promoc. em Destaque (${freeFeaturedCount})`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lista de Casos */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-stone-400 px-1 tabular-nums">
                <span>
                  Inquéritos Registados: <strong className="text-[#F2EFE9]">{filteredCases.length}</strong>
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    Destaques Normais: <strong className="text-red-400">{paidFeaturedCount}/3</strong>
                  </span>
                  <span className="text-stone-700">·</span>
                  <span>
                    Promocionais Prioritários:{' '}
                    <strong className="text-emerald-400">{freeFeaturedCount}</strong>
                  </span>
                </div>
              </div>

              {filteredCases.length === 0 ? (
                <div className="rounded-xl bg-[#111216] border border-stone-800/90 p-12 text-center space-y-4">
                  <p className="font-mono text-sm text-stone-400">
                    Nenhum caso encontrado com os filtros aplicados.
                  </p>
                  <div className="flex justify-center gap-3">
                    <button
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedStatusFilter('TODOS');
                      }}
                      type="button"
                      className="text-xs font-mono text-red-400 hover:underline cursor-pointer"
                    >
                      Limpar filtros
                    </button>
                    <span className="text-stone-600">·</span>
                    <button
                      onClick={onOpenCreateCase}
                      type="button"
                      className="text-xs font-mono text-emerald-400 hover:underline cursor-pointer font-bold"
                    >
                      + Novo Caso
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredCases.map((c) => {
                    const isAngola = (c.countryRegion || '').toLowerCase().includes('angola');
                    const isPromoRow = isPromotionalCase(c);
                    return (
                      <div
                        key={c.id}
                        className={`rounded-xl border p-5 sm:p-6 transition-colors ${
                          c.featured
                            ? isPromoRow
                              ? 'bg-[#0E1613] border-emerald-700/65 shadow-[0_8px_24px_rgba(16,185,129,0.08)]'
                              : 'bg-[#141216] border-red-700/60 shadow-[0_8px_24px_rgba(185,28,28,0.08)]'
                            : 'bg-[#111216] border-stone-800/90 hover:border-stone-700'
                        }`}
                      >
                        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                          {/* Thumbnail & Informações */}
                          <div className="flex items-start sm:items-center gap-4 flex-1 min-w-0">
                            <div className="relative w-20 h-26 sm:w-24 sm:h-28 rounded-lg overflow-hidden shrink-0 border border-stone-800 bg-[#0A0A0E] flex items-center justify-center">
                              {c.coverImage ? (
                                <SafeImage
                                  src={c.coverImage}
                                  alt={c.title}
                                  fallbackLabel={c.caseNumber}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-[9px] font-mono text-stone-500 uppercase text-center px-1">
                                  Sem Capa
                                </span>
                              )}
                              {c.featured && (
                                <span
                                  className={`absolute top-1.5 left-1.5 rounded text-white text-[9px] font-bold px-1.5 py-0.5 uppercase font-mono shadow ${
                                    isPromoRow ? 'bg-emerald-600' : 'bg-red-600'
                                  }`}
                                >
                                  {isPromoRow
                                    ? 'Promoc. · 1º'
                                    : `Destaque #${featuredRankMap.get(c.id) || '·'}`}
                                </span>
                              )}
                            </div>

                            <div className="space-y-1.5 flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                                <span className="font-bold text-red-500 tracking-wider">{c.caseNumber}</span>
                                <span className="text-stone-600">·</span>
                                <span className={isAngola ? 'text-emerald-400 font-bold' : 'text-stone-300'}>
                                  {c.countryRegion || 'Internacional'}
                                </span>
                                <span className="text-stone-600">·</span>
                                <CategoryBadge category={c.category} size="xs" />
                                <DifficultyPlate difficulty={c.difficulty} size="xs" showLevelBars />
                              </div>

                              <h2 className="text-lg sm:text-xl font-cinzel font-bold text-[#F2EFE9] truncate">
                                {c.title}
                              </h2>

                              {(() => {
                                const caseVictims = getCaseVictims(c);
                                const victimSummary =
                                  caseVictims.length === 0
                                    ? 'Sem vítima registada'
                                    : caseVictims.length === 1
                                    ? caseVictims[0].name
                                    : `${caseVictims.length} vítimas (${caseVictims[0].name} +${caseVictims.length - 1})`;
                                return (
                                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-stone-400">
                                    <span>
                                      {caseVictims.length > 1 ? 'Vítimas:' : 'Vítima:'}{' '}
                                      <strong className="text-stone-200">{victimSummary}</strong>
                                    </span>
                                    <span className="text-stone-600">·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <Users className="w-3 h-3 text-amber-400" />
                                      <strong className="text-stone-200">{formatCasePlayers(c)}</strong>
                                    </span>
                                    <span className="text-stone-600">·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="w-3 h-3 text-red-500" />
                                      <strong className="text-stone-200 truncate max-w-[180px]">{c.location}</strong>
                                    </span>
                                    <span className="text-stone-600">·</span>
                                    <span className="tabular-nums inline-flex flex-wrap items-center gap-1.5">
                                      Preço:{' '}
                                      {isFreeCasePrice(c.priceKz) ? (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-700/80 text-emerald-300 font-bold text-[11px]">
                                          PROMOCIONAL · GRÁTIS
                                        </span>
                                      ) : isPromoRow ? (
                                        <>
                                          <strong className="text-emerald-300 font-bold">
                                            {c.priceKz.toLocaleString('pt-AO')} Kz
                                          </strong>
                                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-700/80 text-emerald-300 font-bold text-[10px] uppercase">
                                            Promocional
                                          </span>
                                        </>
                                      ) : (
                                        <strong className="text-red-400 font-bold">
                                          {c.priceKz.toLocaleString('pt-AO')} Kz
                                        </strong>
                                      )}
                                    </span>
                                    <span className="text-stone-600">·</span>
                                    <RatingBadge average={c.ratingAverage} count={c.ratingCount} compact />
                                  </div>
                                );
                              })()}

                              <div className="pt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-mono">
                                {c.vault?.pdfFileName && (
                                  <div className="flex items-center gap-1.5 rounded-md bg-[#0A0A0E] px-2.5 py-1 border border-stone-800 text-stone-300">
                                    <FileText className="w-3.5 h-3.5 text-red-400" />
                                    <span>
                                      Manual: <strong>{c.vault.pdfFileName}</strong> ({c.vault.pdfFileSize || '2.4 MB'})
                                    </span>
                                  </div>
                                )}

                                <div className="flex items-center gap-1.5 rounded-md bg-[#0A0A0E] px-2.5 py-1 border border-stone-800 text-stone-400">
                                  <Lock className="w-3.5 h-3.5 text-red-500" />
                                  <span>
                                    Cofre:{' '}
                                    <span className="text-red-400 font-bold">
                                      {c.vault?.culpritName || 'Sob Segredo'}
                                    </span>
                                  </span>
                                </div>

                                {c.status === 'AGENDADO' && (
                                  <div className="flex flex-wrap items-center gap-2 rounded-md bg-sky-950/45 px-2.5 py-1 border border-sky-700/70 text-sky-200 tabular-nums">
                                    <CalendarClock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                    <span>
                                      Lançamento:{' '}
                                      <strong className="text-white">
                                        {formatScheduledDateTimePt(c.scheduledAt)}
                                      </strong>{' '}
                                      · <span className="text-sky-300">{formatScheduledCountdownPt(c.scheduledAt)}</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => openScheduleModal(c)}
                                      className="ml-1 text-[10px] font-bold uppercase tracking-wider text-sky-300 hover:text-white underline cursor-pointer"
                                    >
                                      Alterar data
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Controlos Laterais */}
                          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-end border-t lg:border-t-0 pt-3.5 lg:pt-0 border-stone-800/80">
                            <div className="relative">
                              <select
                                value={c.status}
                                onChange={(e) => handleStatusChange(c.id, e.target.value as PublicationStatus)}
                                aria-label="Estado de publicação"
                                className={`appearance-none text-xs font-mono font-bold pl-3 pr-8 py-2 rounded-lg border focus:outline-none transition-colors cursor-pointer ${
                                  c.status === 'PUBLICADO'
                                    ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700'
                                    : c.status === 'AGENDADO'
                                    ? 'bg-sky-950/60 text-sky-300 border-sky-700'
                                    : c.status === 'EM_REVISAO'
                                    ? 'bg-amber-950/60 text-amber-300 border-amber-700'
                                    : c.status === 'RASCUNHO'
                                    ? 'bg-[#0A0A0E] text-stone-300 border-stone-700'
                                    : 'bg-[#0A0A0E] text-stone-500 border-stone-800'
                                }`}
                              >
                                <option value="RASCUNHO" className="bg-[#0A0A0C] text-stone-300">
                                  RASCUNHO
                                </option>
                                <option value="EM_REVISAO" className="bg-[#0A0A0C] text-amber-400">
                                  EM REVISÃO
                                </option>
                                <option value="AGENDADO" className="bg-[#0A0A0C] text-sky-400">
                                  AGENDADO
                                </option>
                                <option value="PUBLICADO" className="bg-[#0A0A0C] text-emerald-400">
                                  PUBLICADO
                                </option>
                                <option value="ARQUIVADO" className="bg-[#0A0A0C] text-stone-500">
                                  ARQUIVADO
                                </option>
                              </select>
                              <ChevronDown className="w-3.5 h-3.5 text-current opacity-70 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </div>

                            <button
                              onClick={() => handleToggleFeatured(c.id)}
                              type="button"
                              title={
                                isPromoRow
                                  ? c.featured
                                    ? 'Remover prioridade no início do carrossel Casos Promocionais'
                                    : 'Colocar este caso promocional primeiro no carrossel do Início'
                                  : c.featured
                                  ? `Remover dos destaques (Destaque #${featuredRankMap.get(c.id) || ''})`
                                  : 'Adicionar aos destaques da página inicial (até 3)'
                              }
                              aria-label={
                                isPromoRow
                                  ? c.featured
                                    ? 'Remover prioridade promocional'
                                    : 'Priorizar caso promocional no Início'
                                  : c.featured
                                  ? 'Remover dos destaques'
                                  : 'Adicionar aos destaques da página inicial'
                              }
                              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-mono font-bold transition-colors cursor-pointer ${
                                isPromoRow
                                  ? c.featured
                                    ? 'bg-emerald-950/70 border-emerald-500 text-emerald-300'
                                    : 'bg-[#0A0A0E] border-stone-800 text-stone-400 hover:text-emerald-300 hover:border-emerald-800'
                                  : c.featured
                                  ? 'bg-red-950/60 border-red-600 text-red-400'
                                  : 'bg-[#0A0A0E] border-stone-800 text-stone-500 hover:text-red-400 hover:border-stone-700'
                              }`}
                            >
                              <Star
                                className={`w-4 h-4 shrink-0 ${
                                  c.featured
                                    ? isPromoRow
                                      ? 'fill-emerald-400 text-emerald-400'
                                      : 'fill-red-500 text-red-500'
                                    : ''
                                }`}
                              />
                              {isPromoRow && (
                                <span className="hidden xl:inline whitespace-nowrap">
                                  {c.featured ? 'Prioritário' : 'Destacar'}
                                </span>
                              )}
                            </button>

                            {isPaginaViradaCase(c) && (
                              <button
                                onClick={() => setActiveTab('game')}
                                type="button"
                                title="Gerir Jogo Interativo de A Página Virada"
                                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-950/60 hover:bg-amber-900/70 text-amber-200 border border-amber-700/80 text-xs font-mono font-bold transition-colors cursor-pointer"
                              >
                                <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
                                <span>Gerir Jogo</span>
                              </button>
                            )}

                            <button
                              onClick={() => onPreviewCase(c)}
                              type="button"
                              title="Pré-visualizar"
                              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A0A0E] hover:bg-[#1A1C23] text-stone-200 border border-stone-700 text-xs font-mono font-bold transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-red-400" />
                              <span>Prévia</span>
                            </button>

                            <button
                              onClick={() => onEditCase(c)}
                              type="button"
                              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-700/90 hover:bg-red-600 text-white border border-red-600 text-xs font-mono font-bold transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>

                            {deleteConfirmId === c.id ? (
                              <div className="flex items-center gap-1.5 rounded-lg bg-red-950 px-2 py-1 border border-red-700">
                                <span className="text-[10px] font-mono text-red-200 px-1">Eliminar?</span>
                                <button
                                  onClick={() => handleDeleteCase(c.id)}
                                  type="button"
                                  className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-mono font-bold hover:bg-red-500 cursor-pointer"
                                >
                                  Sim
                                </button>
                                <button
                                  onClick={() => setDeleteConfirmId(null)}
                                  type="button"
                                  className="px-2 py-0.5 rounded bg-stone-800 text-stone-300 text-[10px] font-mono hover:bg-stone-700 cursor-pointer"
                                >
                                  Não
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setDeleteConfirmId(c.id)}
                                type="button"
                                title="Eliminar caso"
                                aria-label="Eliminar caso"
                                className="p-2 rounded-lg bg-[#0A0A0E] hover:bg-red-950 text-stone-500 hover:text-red-400 border border-stone-800 hover:border-red-900 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal Rápido de Agendamento */}
      {scheduleModalCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl bg-[#111216] border border-sky-700/70 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
            <div className="px-6 py-4 border-b border-stone-800 bg-[#0A0A0E] flex items-center justify-between gap-4">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-mono text-sky-400 font-bold uppercase tracking-wider">
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>Agendar Lançamento Automático</span>
                </div>
                <h3 className="text-base font-cinzel font-bold text-[#F2EFE9] truncate">
                  {scheduleModalCase.caseNumber} · {scheduleModalCase.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setScheduleModalCase(null)}
                aria-label="Fechar janela de agendamento"
                className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <p className="text-xs font-mono text-stone-400 leading-relaxed">
                O caso permanecerá oculto para os visitantes até ao dia e hora exactos definidos abaixo, sendo lançado automaticamente no catálogo assim que o horário chegar.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                    Dia do Lançamento
                  </label>
                  <input
                    type="date"
                    value={scheduleDate}
                    min={getTodayLocalDateStr()}
                    onChange={(e) => {
                      setScheduleDate(e.target.value);
                      setScheduleError(null);
                    }}
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2.5 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-sky-500 [color-scheme:dark] tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                    Hora Exacta
                  </label>
                  <input
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => {
                      setScheduleTime(e.target.value);
                      setScheduleError(null);
                    }}
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2.5 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-sky-500 [color-scheme:dark] tabular-nums"
                  />
                </div>
              </div>

              {(() => {
                const previewIso = combineLocalDateAndTimeToIso(scheduleDate, scheduleTime);
                if (!previewIso) return null;
                const isFuture = Date.parse(previewIso) > Date.now();
                return (
                  <div className="rounded-lg bg-[#0A0A0E] border border-stone-800 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                    <span className="flex items-center gap-2 text-sky-300">
                      <Clock className="w-3.5 h-3.5 text-sky-400" />
                      <strong>{formatScheduledDateTimePt(previewIso)}</strong>
                    </span>
                    <span className={isFuture ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                      {isFuture
                        ? formatScheduledCountdownPt(previewIso)
                        : 'Escolha uma hora futura'}
                    </span>
                  </div>
                );
              })()}

              {scheduleError && (
                <div className="rounded-lg bg-red-950/60 border border-red-800 px-3.5 py-2.5 text-xs font-mono text-red-200">
                  {scheduleError}
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-stone-800 bg-[#0A0A0E] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setScheduleModalCase(null)}
                disabled={isSavingSchedule}
                className="px-4 py-2 rounded-lg bg-[#17181E] hover:bg-stone-800 border border-stone-700 text-xs font-mono text-stone-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmQuickSchedule}
                disabled={isSavingSchedule}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-sky-700 hover:bg-sky-600 disabled:opacity-50 text-white text-xs font-mono font-bold uppercase tracking-wider cursor-pointer"
              >
                <CalendarClock className="w-4 h-4" />
                <span>{isSavingSchedule ? 'A agendar...' : 'Confirmar Agendamento'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
