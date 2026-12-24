import React, { useState, useMemo, useEffect } from 'react';
import { ColdCaseItem, PublicEvidenceImage, InvestigationDocument } from '../types/case';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  MessageSquare,
  MapPin,
  Lock,
  ZoomIn,
  X,
  Check,
  CheckCheck,
  Bookmark,
  FileText,
  Image as ImageIcon,
  Search,
  Info,
  AlertTriangle,
  Share2,
  Copy,
  Home,
  Users,
  Calendar,
  Play,
  Gamepad2,
  KeyRound,
  Unlock,
  CheckCircle2
} from 'lucide-react';
import { RatingBadge, CaseRatingBox } from './StarRating';
import { CaseCommentsSection } from './CaseCommentsSection';
import { useVisitorMarks } from '../services/visitorProgress';
import { SafeImage } from './SafeImage';
import { CaseFolderCard } from './CaseFolderCard';
import { isCasePubliclyVisible } from '../utils/schedule';
import { CategoryBadge, DifficultyPlate } from './DossierMetaPlates';
import { formatCasePlayers, formatVictimAge, getCaseVictims } from '../utils/caseStyles';
import { useCurrency } from '../context/CurrencyContext';
import {
  CURRENCY_MAP,
  formatPriceParts,
  getEffectiveGamePriceKz,
  isFreeCasePrice,
  isPromotionalCase
} from '../utils/currency';
import { CurrencyPrice, CurrencySelector, FreeCaseBadge } from './CurrencyControls';
import { analyticsService } from '../services/analyticsService';
import { AnalyticsCaseTabKey } from '../types/analytics';
import { CaseGameConfig } from '../types/game';
import { caseGameStorage } from '../services/caseGameStorage';
import { authService } from '../services/authService';
import { InteractiveCaseGame } from './game/InteractiveCaseGame';
import { GameUnlockModal } from './game/GameUnlockModal';
import { isPaginaViradaCase } from '../data/paginaViradaGame';

interface CaseDetailViewProps {
  caseItem: ColdCaseItem;
  allCases?: ColdCaseItem[];
  onSelectCase?: (caseId: string) => void;
  onBackToCatalog: () => void;
  onGoHome?: () => void;
}

type DetailTab = 'descricao' | 'evidencias' | 'pistas' | 'instrucoes';

export const CaseDetailView: React.FC<CaseDetailViewProps> = ({
  caseItem,
  allCases = [],
  onSelectCase,
  onBackToCatalog,
  onGoHome
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('descricao');
  const [selectedImage, setSelectedImage] = useState<PublicEvidenceImage | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [gameConfig, setGameConfig] = useState<CaseGameConfig | null>(() =>
    isFreeCasePrice(caseItem.priceKz) || isPaginaViradaCase(caseItem)
      ? caseGameStorage.getInitialGameForCase(caseItem)
      : null
  );
  const [isGameOpen, setIsGameOpen] = useState(false);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [hasGameAccess, setHasGameAccess] = useState(false);
  const [visitorUid, setVisitorUid] = useState<string | null>(
    () => authService.getVisitorUser()?.uid || null
  );
  const [isAdminUser, setIsAdminUser] = useState<boolean>(() =>
    authService.isAdminAccountActive()
  );
  const { marks, toggleMark } = useVisitorMarks();
  const { currency } = useCurrency();
  const isFree = isFreeCasePrice(caseItem.priceKz);
  const effectiveGamePriceKz = getEffectiveGamePriceKz(caseItem);
  const isPaidGame = !isFree && !isPaginaViradaCase(caseItem) && effectiveGamePriceKz > 0;
  const activePrice = formatPriceParts(caseItem.priceKz, currency);
  const activeGamePrice = formatPriceParts(effectiveGamePriceKz, currency);
  const activeCurrencyMeta = CURRENCY_MAP[currency];
  const currentMark = marks[caseItem.id] || null;

  const relatedCases = useMemo(() => {
    const others = allCases.filter(
      (c) => c.id !== caseItem.id && isCasePubliclyVisible(c) && !isPromotionalCase(c)
    );
    if (others.length === 0) return [];
    return [...others]
      .sort((a, b) => {
        const score = (c: ColdCaseItem) => {
          let s = 0;
          if (c.category === caseItem.category) s += 3;
          if ((c.countryRegion || '') === (caseItem.countryRegion || '')) s += 2;
          if (c.difficulty === caseItem.difficulty) s += 1;
          return s;
        };
        const diff = score(b) - score(a);
        if (diff !== 0) return diff;
        return (b.ratingAverage || 0) - (a.ratingAverage || 0);
      })
      .slice(0, 3);
  }, [allCases, caseItem]);

  const whatsappNumber = '244942957433';
  const whatsappPaymentHint =
    currency === 'AOA'
      ? 'Pretendo efectuar o pagamento em Kwanzas e enviar o comprovativo para receber o PDF.'
      : currency === 'BRL'
      ? 'Pretendo efectuar o pagamento em Reais (BRL) e gostaria de receber os dados de pagamento para receber o PDF.'
      : 'Pretendo efectuar o pagamento em Euros (EUR) e gostaria de receber os dados de pagamento para receber o PDF.';

  const whatsappText = encodeURIComponent(
    isFree
      ? `Olá! Gostaria de receber o Dossiê Criminal gratuito do ${caseItem.caseNumber}: ${caseItem.title} (Dificuldade: ${caseItem.difficulty} · Edição Gratuita · 0 Kz).`
      : `Olá! Gostaria de adquirir o Dossiê Criminal em PDF do ${caseItem.caseNumber}: ${caseItem.title} (Dificuldade: ${caseItem.difficulty} · Moeda: ${activeCurrencyMeta.label} · Valor PDF: ${activePrice.fullText}). ${whatsappPaymentHint}`
  );
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${whatsappText}`;

  const whatsappGameText = encodeURIComponent(
    `Olá! Gostaria de adquirir o JOGO INTERATIVO no site do ${caseItem.caseNumber}: ${caseItem.title} (Dificuldade: ${caseItem.difficulty} · Moeda: ${activeCurrencyMeta.label} · Valor Jogo: ${activeGamePrice.fullText}). Após pagamento, por favor envie o código único para vincular à minha conta Google.`
  );
  const whatsappGameUrl = `https://wa.me/${whatsappNumber}?text=${whatsappGameText}`;

  const shareText = encodeURIComponent(
    `Investigue o dossiê ${caseItem.caseNumber} — ${caseItem.title} na COLD CASE:`
  );

  useEffect(() => {
    analyticsService.trackCaseOpen(caseItem);
  }, [caseItem]);

  useEffect(() => {
    const unsubVisitor = authService.subscribeVisitor((u) => {
      setVisitorUid(u?.uid || null);
    });
    const unsubAdmin = authService.subscribe((admin) => {
      setIsAdminUser(Boolean(admin) || authService.isAdminAccountActive());
    });
    return () => {
      unsubVisitor();
      unsubAdmin();
    };
  }, []);

  useEffect(() => {
    // Free games (like A Página Virada) remain publicly open with zero friction
    if (!isPaidGame) {
      setHasGameAccess(true);
      const unsubscribe = caseGameStorage.subscribeToCaseGame(caseItem, (cfg) => {
        setGameConfig(cfg);
      });
      return () => unsubscribe();
    }

    // Paid games: strictly load full game only if admin or verified owner in /gameAccess/{caseId}__{uid}
    let cancelled = false;
    const loadPaidState = async () => {
      if (isAdminUser) {
        setHasGameAccess(true);
        const full =
          (await caseGameStorage.loadFullGameAfterUnlock(caseItem)) ||
          caseGameStorage.getInitialGameForCase(caseItem);
        if (!cancelled) setGameConfig(full);
        return;
      }

      if (visitorUid) {
        const owns = await caseGameStorage.hasUserGameAccess(caseItem.id, visitorUid);
        if (owns) {
          const full = await caseGameStorage.loadFullGameAfterUnlock(caseItem);
          if (!cancelled && full) {
            setHasGameAccess(true);
            setGameConfig(full);
            return;
          }
        }
      }

      if (!cancelled) setHasGameAccess(false);
      const preview = await caseGameStorage.loadPreviewForCase(caseItem.id);
      if (!cancelled) setGameConfig(preview);
    };

    void loadPaidState();
    return () => {
      cancelled = true;
    };
  }, [caseItem, isPaidGame, isAdminUser, visitorUid]);

  const handleGameUnlocked = async () => {
    setIsUnlockModalOpen(false);
    setHasGameAccess(true);
    const full = await caseGameStorage.loadFullGameAfterUnlock(caseItem);
    if (full) {
      setGameConfig(full);
      setIsGameOpen(true);
    }
  };

  useEffect(() => {
    if (!selectedImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedImage(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedImage]);

  const handleSelectTab = (tab: AnalyticsCaseTabKey) => {
    setActiveTab(tab);
    analyticsService.trackCaseTab(caseItem.id, tab);
  };

  const handleCopyShareLink = async () => {
    analyticsService.trackCaseShareClick(caseItem.id);
    try {
      const shareUrl = `${window.location.origin}/#case=${encodeURIComponent(caseItem.id)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  };

  const isAngola = (caseItem.countryRegion || '').toLowerCase().includes('angola');

  const docsToRender: InvestigationDocument[] =
    caseItem.investigationDocs && caseItem.investigationDocs.length > 0
      ? caseItem.investigationDocs
      : [
          {
            id: 'doc-auto-1',
            title: 'Laudo Médico-Legal & Relatório Toxicológico',
            category: 'Laudo Pericial',
            previewSnippet:
              'Análise minuciosa de absorção bioquímica, janela temporal de colapso físico e verificação de marcas sem sinais de luta corporal.',
            securityLevel: 'CONFIDENCIAL'
          },
          {
            id: 'doc-auto-2',
            title: 'Auto de Apreensão & Registo de Vestígios',
            category: 'Vestígios & Balística',
            previewSnippet:
              'Vestígios materiais colhidos na cena do crime, impressões digitais latentes e análise de campo.',
            securityLevel: 'CONFIDENCIAL'
          },
          {
            id: 'doc-auto-3',
            title: 'Transcrição do Interrogatório dos Suspeitos',
            category: 'Interrogatório',
            previewSnippet:
              'Declarações formais com incongruências nos horários de permanência e contradições nos álibis.',
            securityLevel: 'PARCIAL'
          },
          {
            id: 'doc-auto-4',
            title: 'Envelope Selado com Solução Oficial Minuto a Minuto',
            category: 'Envelope Selado',
            previewSnippet:
              'Envelope lacrado que desvenda o autor, o motivo irrefutável e a cronologia exacta para verificação final.',
            securityLevel: 'LACRADO'
          }
        ];

  const visibleEvidence = caseItem.evidenceImages
    .filter((img) => img.isVisible !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  return (
    <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-8 sm:py-10 space-y-10">
      {/* Breadcrumb de Navegação Editorial */}
      <nav
        aria-label="Navegação estrutural"
        className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-800/90 pb-4 text-xs font-mono"
      >
        <div className="flex flex-wrap items-center gap-2 text-stone-400 min-w-0">
          <button
            onClick={onGoHome || onBackToCatalog}
            type="button"
            className="inline-flex items-center gap-1.5 hover:text-[#F2EFE9] transition-colors cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Início</span>
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-stone-600 shrink-0" />
          <button
            onClick={onBackToCatalog}
            type="button"
            className="hover:text-[#F2EFE9] transition-colors cursor-pointer"
          >
            Arquivo
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-stone-600 shrink-0" />
          <span className="text-[#F2EFE9] font-bold truncate max-w-[220px] sm:max-w-xs">
            {caseItem.title}
          </span>
        </div>

        <button
          onClick={onBackToCatalog}
          type="button"
          className="inline-flex items-center gap-1.5 text-stone-300 hover:text-red-400 transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Voltar ao Arquivo</span>
        </button>
      </nav>

      {/* Cabeçalho Atmosférico do Processo */}
      <section className="border border-stone-800/90 bg-[#101014] overflow-hidden shadow-[0_18px_45px_rgba(0,0,0,0.55)]">
        <div className="relative min-h-[270px] sm:min-h-[340px] lg:min-h-[380px] flex flex-col justify-end bg-[#0B0B0E]">
          {caseItem.coverImage && (
            <SafeImage
              src={caseItem.coverImage}
              alt={caseItem.title}
              loading="eager"
              fallbackLabel={caseItem.caseNumber}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0C0C10] via-[#0C0C10]/75 to-[#0A0A0C]/35" />

          <div className="relative z-10 p-6 sm:p-8 lg:p-10 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-block bg-red-700 text-white font-mono text-xs font-black tracking-widest px-3 py-1 tabular-nums">
                {caseItem.caseNumber}
              </span>
              <CategoryBadge category={caseItem.category} size="sm" />
              {isFree && <FreeCaseBadge size="sm" label="EDIÇÃO GRATUITA · 0 KZ" />}
              {isAngola && (
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-400">
                  · Edição Angola
                </span>
              )}
            </div>

            <h1
              className="text-2xl sm:text-4xl lg:text-5xl font-cinzel font-black text-[#F2EFE9] leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              {caseItem.title}
            </h1>

            <p className="text-xs sm:text-sm font-mono text-stone-300">
              {caseItem.subtitle}
            </p>

            {gameConfig?.enabled && (
              <div className="pt-2 flex flex-wrap items-center gap-3">
                {isPaidGame && !hasGameAccess && !isAdminUser ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsGameOpen(true)}
                      className="inline-flex items-center gap-2.5 px-6 py-3 rounded-[2px] bg-[#991B1B] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-white" />
                      <span>Jogar Prévia Grátis</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsUnlockModalOpen(true)}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-[2px] border border-amber-500/80 bg-amber-950/50 hover:bg-amber-900/60 text-amber-200 font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>Já comprei · Desbloquear Jogo</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsGameOpen(true)}
                    className="inline-flex items-center gap-2.5 px-6 py-3 rounded-[2px] bg-[#991B1B] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>{isPaidGame ? 'Continuar Jogo Completo' : 'Jogar Agora no Site'}</span>
                  </button>
                )}
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => analyticsService.trackCaseWhatsAppClick(caseItem.id)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-[2px] border border-stone-500/80 bg-[#0D0D11]/85 hover:border-[#F2EFE9] text-[#F2EFE9] font-mono text-xs font-bold uppercase tracking-wider transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>{isFree ? 'Pedir PDF Grátis' : `Pedir PDF (${activePrice.fullText})`}</span>
                </a>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#C4A46B]">
                  {isPaidGame && (hasGameAccess || isAdminUser) ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300">
                        {isAdminUser && !hasGameAccess
                          ? 'Acesso Admin'
                          : 'Desbloqueado na sua conta'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Gamepad2 className="w-3.5 h-3.5" />
                      <span>
                        Conduzido pelo Inspetor ·{' '}
                        {gameConfig.totalStepsCount || gameConfig.steps.length} etapas
                      </span>
                    </>
                  )}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Faixa de 4 Colunas: Dificuldade · Jogadores · Local · Preço */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-800/90 bg-[#0D0D11] border-t border-stone-800/90">
          <div className="px-6 py-4 flex items-center justify-between sm:block space-y-1.5">
            <dt className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
              Dificuldade
            </dt>
            <dd className="flex items-center gap-2.5 font-mono text-sm">
              <DifficultyPlate difficulty={caseItem.difficulty} size="md" showLevelBars />
              <span className="text-xs text-stone-400 hidden xl:inline">
                ({caseItem.estimatedDuration})
              </span>
            </dd>
          </div>

          <div className="px-6 py-4 flex items-center justify-between sm:block space-y-1">
            <dt className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
              Jogadores
            </dt>
            <dd className="flex items-center gap-2 font-mono text-sm text-[#F2EFE9]">
              <Users className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-bold">{formatCasePlayers(caseItem)}</span>
            </dd>
          </div>

          <div className="px-6 py-4 flex items-center justify-between sm:block space-y-1 min-w-0">
            <dt className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
              Local do Inquérito
            </dt>
            <dd className="flex items-center gap-1.5 font-mono text-sm text-[#F2EFE9] min-w-0">
              <MapPin
                className={`w-4 h-4 shrink-0 ${
                  isAngola ? 'text-emerald-400' : 'text-red-500'
                }`}
              />
              <span className="truncate font-bold">{caseItem.location}</span>
            </dd>
          </div>

          <div className="px-6 py-4 flex flex-col justify-between space-y-2">
            <dt className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
              {isFree ? 'Acesso & Avaliação' : 'Preço & Avaliação'}
            </dt>
            <dd className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <CurrencyPrice
                  priceKz={caseItem.priceKz}
                  amountClassName="font-mono text-lg font-bold text-[#F2EFE9]"
                  symbolClassName="text-xs text-emerald-400"
                />
                <RatingBadge
                  average={caseItem.ratingAverage}
                  count={caseItem.ratingCount}
                  compact
                />
              </div>
              {isFree ? (
                <div className="text-[11px] font-mono text-emerald-400/90">
                  0 Kz · Sem pagamento necessário
                </div>
              ) : (
                <CurrencySelector compact label="" />
              )}
            </dd>
          </div>
        </dl>
      </section>

      {/* Painel Principal com Separadores: Descrição · Evidências · Pistas · Instruções */}
      <section className="border border-stone-800/90 bg-[#111116]">
        {/* Barra de Separadores */}
        <div
          role="tablist"
          aria-label="Secções do dossiê"
          className="grid grid-cols-2 sm:grid-cols-4 border-b border-stone-800 bg-[#0D0D11]"
        >
          <button
            role="tab"
            aria-selected={activeTab === 'descricao'}
            onClick={() => handleSelectTab('descricao')}
            type="button"
            className={`px-4 py-3.5 text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer border-b-2 ${
              activeTab === 'descricao'
                ? 'border-red-600 bg-[#15151B] text-[#F2EFE9]'
                : 'border-transparent text-stone-400 hover:text-[#F2EFE9] hover:bg-[#131318]'
            }`}
          >
            <FileText className="w-4 h-4 text-red-500 shrink-0" />
            <span>Descrição</span>
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'evidencias'}
            onClick={() => handleSelectTab('evidencias')}
            type="button"
            className={`px-4 py-3.5 text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer border-b-2 ${
              activeTab === 'evidencias'
                ? 'border-red-600 bg-[#15151B] text-[#F2EFE9]'
                : 'border-transparent text-stone-400 hover:text-[#F2EFE9] hover:bg-[#131318]'
            }`}
          >
            <ImageIcon className="w-4 h-4 text-red-500 shrink-0" />
            <span>Evidências ({visibleEvidence.length})</span>
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'pistas'}
            onClick={() => handleSelectTab('pistas')}
            type="button"
            className={`px-4 py-3.5 text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer border-b-2 ${
              activeTab === 'pistas'
                ? 'border-red-600 bg-[#15151B] text-[#F2EFE9]'
                : 'border-transparent text-stone-400 hover:text-[#F2EFE9] hover:bg-[#131318]'
            }`}
          >
            <Search className="w-4 h-4 text-red-500 shrink-0" />
            <span>Pistas ({docsToRender.length})</span>
          </button>

          <button
            role="tab"
            aria-selected={activeTab === 'instrucoes'}
            onClick={() => handleSelectTab('instrucoes')}
            type="button"
            className={`px-4 py-3.5 text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer border-b-2 ${
              activeTab === 'instrucoes'
                ? 'border-red-600 bg-[#15151B] text-[#F2EFE9]'
                : 'border-transparent text-stone-400 hover:text-[#F2EFE9] hover:bg-[#131318]'
            }`}
          >
            <Info className="w-4 h-4 text-red-500 shrink-0" />
            <span>Instruções</span>
          </button>
        </div>

        {/* Conteúdo do Separador Activo */}
        <div className="p-6 sm:p-8 space-y-8">
          {activeTab === 'descricao' && (() => {
            const caseVictims = getCaseVictims(caseItem);
            const playersLabel = formatCasePlayers(caseItem);

            return (
              <div className="space-y-8">
                <div className="space-y-3">
                  <h2 className="text-xl font-cinzel font-bold text-[#F2EFE9]">
                    Sobre o Caso
                  </h2>
                  <p className="text-sm sm:text-base text-stone-300 leading-relaxed">
                    {caseItem.fullDescription}
                  </p>
                </div>

                {/* Secção Adaptativa de Vítimas (0, 1 ou Múltiplas Vítimas) */}
                {caseVictims.length === 1 && (() => {
                  const v = caseVictims[0];
                  const ageText = formatVictimAge(v.age);
                  return (
                    <div className="border-t border-stone-800 pt-7 space-y-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
                          Ficha Forense da Vítima
                        </h3>
                        {(v.crimeDate || caseItem.crimeDate) && (
                          <span className="text-xs font-mono text-stone-400">
                            {v.crimeDate || caseItem.crimeDate}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-6 items-start">
                        {v.photoUrl && (
                          <div className="w-28 h-36 shrink-0 border border-stone-700 overflow-hidden p-1 bg-[#18181E]">
                            <SafeImage
                              src={v.photoUrl}
                              alt={v.name}
                              fallbackLabel="Vítima"
                              className="w-full h-full object-cover grayscale contrast-125"
                            />
                          </div>
                        )}

                        <dl className="flex-1 w-full divide-y divide-stone-800 border-t border-b border-stone-800 text-xs font-mono">
                          <div className="py-2.5 flex justify-between gap-4">
                            <dt className="text-stone-500 uppercase">Vítima</dt>
                            <dd className="text-[#F2EFE9] font-bold text-right">
                              {v.name}
                              {ageText ? ` (${ageText})` : ''}
                            </dd>
                          </div>
                          {v.occupation && (
                            <div className="py-2.5 flex justify-between gap-4">
                              <dt className="text-stone-500 uppercase">Ocupação</dt>
                              <dd className="text-stone-300 text-right">{v.occupation}</dd>
                            </div>
                          )}
                          {v.location && (
                            <div className="py-2.5 flex justify-between gap-4">
                              <dt className="text-stone-500 uppercase">Local da Ocorrência</dt>
                              <dd className="text-stone-300 text-right">{v.location}</dd>
                            </div>
                          )}
                          <div className="py-2.5 flex justify-between gap-4">
                            <dt className="text-stone-500 uppercase">Região do Caso</dt>
                            <dd className="text-stone-300 text-right">
                              {caseItem.countryRegion || 'Internacional'} · {caseItem.location}
                            </dd>
                          </div>
                          <div className="py-2.5 flex justify-between gap-4">
                            <dt className="text-stone-500 uppercase">Participantes</dt>
                            <dd className="text-stone-300 text-right">{playersLabel}</dd>
                          </div>
                          <div className="py-2.5 flex justify-between gap-4">
                            <dt className="text-stone-500 uppercase">Duração Estimada</dt>
                            <dd className="text-stone-300 text-right tabular-nums">
                              {caseItem.estimatedDuration}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      {v.circumstances && (
                        <div className="p-4 bg-[#0B0B0E] border border-stone-800/90 space-y-1.5">
                          <div className="text-[11px] font-mono uppercase tracking-wider text-red-400 font-bold">
                            Circunstâncias da Morte / Ocorrência
                          </div>
                          <p className="text-sm text-stone-300 leading-relaxed">
                            {v.circumstances}
                          </p>
                        </div>
                      )}

                      {v.biography && (
                        <p className="text-sm text-stone-300 leading-relaxed">
                          {v.biography}
                        </p>
                      )}
                    </div>
                  );
                })()}

                {caseVictims.length > 1 && (
                  <div className="border-t border-stone-800 pt-7 space-y-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="space-y-1">
                        <div className="text-[11px] font-mono uppercase tracking-widest text-red-500 font-bold">
                          Registo Individual das Pessoas Envolvidas
                        </div>
                        <h3 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
                          Vítimas do Caso ({caseVictims.length})
                        </h3>
                      </div>
                      <span className="text-xs font-mono text-stone-400">
                        {caseItem.crimeDate}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {caseVictims.map((v, idx) => {
                        const ageText = formatVictimAge(v.age);
                        return (
                          <article
                            key={v.id || `${v.name}-${idx}`}
                            className="border border-stone-800 bg-[#0B0B0F] p-5 flex flex-col justify-between gap-4"
                          >
                            <div className="space-y-4">
                              <div className="flex items-start gap-4">
                                {v.photoUrl && (
                                  <div className="w-20 h-24 shrink-0 border border-stone-700 overflow-hidden p-0.5 bg-[#18181E]">
                                    <SafeImage
                                      src={v.photoUrl}
                                      alt={v.name}
                                      fallbackLabel={`#${idx + 1}`}
                                      className="w-full h-full object-cover grayscale contrast-125"
                                    />
                                  </div>
                                )}

                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-2 py-0.5 bg-red-950/60 border border-red-800/80 text-[10px] font-mono font-bold text-red-300 uppercase tabular-nums">
                                      Vítima #{String(idx + 1).padStart(2, '0')}
                                    </span>
                                    {ageText && (
                                      <span className="text-[11px] font-mono text-stone-400">
                                        {ageText}
                                      </span>
                                    )}
                                  </div>

                                  <h4 className="text-base font-cinzel font-bold text-[#F2EFE9] leading-snug">
                                    {v.name}
                                  </h4>

                                  {v.occupation && (
                                    <p className="text-xs font-mono text-stone-400">
                                      {v.occupation}
                                    </p>
                                  )}
                                </div>
                              </div>

                              {(v.crimeDate || v.location) && (
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 border-t border-stone-800/80 text-[11px] font-mono text-stone-400">
                                  {v.crimeDate && (
                                    <span className="inline-flex items-center gap-1.5">
                                      <Calendar className="w-3 h-3 text-red-400 shrink-0" />
                                      <span>{v.crimeDate}</span>
                                    </span>
                                  )}
                                  {v.location && (
                                    <span className="inline-flex items-center gap-1.5">
                                      <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                                      <span>{v.location}</span>
                                    </span>
                                  )}
                                </div>
                              )}

                              {v.circumstances && (
                                <div className="p-3 bg-[#111117] border border-stone-800/80 space-y-1">
                                  <div className="text-[10px] font-mono uppercase tracking-wider text-red-400 font-bold">
                                    Circunstâncias da Morte / Ocorrência
                                  </div>
                                  <p className="text-xs text-stone-300 leading-relaxed">
                                    {v.circumstances}
                                  </p>
                                </div>
                              )}

                              {v.biography && (
                                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                                  {v.biography}
                                </p>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    {/* Parâmetros Gerais do Inquérito */}
                    <dl className="divide-y divide-stone-800 border-t border-b border-stone-800 text-xs font-mono">
                      <div className="py-2.5 flex justify-between gap-4">
                        <dt className="text-stone-500 uppercase">Região & Cenário</dt>
                        <dd className="text-stone-300 text-right">
                          {caseItem.countryRegion || 'Internacional'} · {caseItem.location}
                        </dd>
                      </div>
                      <div className="py-2.5 flex justify-between gap-4">
                        <dt className="text-stone-500 uppercase">Participantes</dt>
                        <dd className="text-stone-300 text-right">{playersLabel}</dd>
                      </div>
                      <div className="py-2.5 flex justify-between gap-4">
                        <dt className="text-stone-500 uppercase">Duração Estimada</dt>
                        <dd className="text-stone-300 text-right tabular-nums">
                          {caseItem.estimatedDuration}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}

                {caseVictims.length === 0 && (
                  <div className="border-t border-stone-800 pt-7 space-y-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-lg font-cinzel font-bold text-[#F2EFE9]">
                        Parâmetros do Inquérito
                      </h3>
                      <span className="text-xs font-mono text-stone-400">
                        {caseItem.crimeDate}
                      </span>
                    </div>

                    <p className="text-xs font-mono text-stone-400 bg-[#0B0B0E] border border-stone-800/90 px-4 py-3">
                      Investigação sem registo individual de vítima fatal — examine as evidências e documentos confidenciais para apurar os factos.
                    </p>

                    <dl className="divide-y divide-stone-800 border-t border-b border-stone-800 text-xs font-mono">
                      <div className="py-2.5 flex justify-between gap-4">
                        <dt className="text-stone-500 uppercase">Região</dt>
                        <dd className="text-stone-300 text-right">
                          {caseItem.countryRegion || 'Internacional'} · {caseItem.location}
                        </dd>
                      </div>
                      <div className="py-2.5 flex justify-between gap-4">
                        <dt className="text-stone-500 uppercase">Participantes</dt>
                        <dd className="text-stone-300 text-right">{playersLabel}</dd>
                      </div>
                      <div className="py-2.5 flex justify-between gap-4">
                        <dt className="text-stone-500 uppercase">Duração Estimada</dt>
                        <dd className="text-stone-300 text-right tabular-nums">
                          {caseItem.estimatedDuration}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
              </div>
            );
          })()}

          {activeTab === 'evidencias' && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-xl font-cinzel font-bold text-[#F2EFE9]">
                  Pranchas e Registos da Perícia
                </h2>
                <p className="text-xs sm:text-sm text-stone-400">
                  Amostras visuais autorizadas para consulta antes da abertura do processo completo. Clique em qualquer imagem para ampliar.
                </p>
              </div>

              {visibleEvidence.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {visibleEvidence.map((img, index) => (
                    <figure
                      key={img.id}
                      onClick={() => {
                        analyticsService.trackClick('case_evidence_zoom');
                        setSelectedImage(img);
                      }}
                      className="group cursor-pointer border border-stone-800 bg-[#0B0B0E] p-3.5 space-y-3 hover:border-stone-600 transition-colors"
                    >
                      <div className="relative aspect-[16/10] bg-[#0A0A0C] border border-stone-800 overflow-hidden">
                        <SafeImage
                          src={img.imageUrl}
                          alt={img.title}
                          fallbackLabel={img.tag}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                        <div className="absolute bottom-2.5 right-2.5 bg-[#0A0A0C]/90 border border-stone-700 p-1.5 text-stone-300 group-hover:text-[#F2EFE9]">
                          <ZoomIn className="w-4 h-4" />
                        </div>
                      </div>

                      <figcaption className="space-y-1">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-red-400 font-bold">
                          Fig. {String(index + 1).padStart(2, '0')} · {img.tag}
                        </div>
                        <h3 className="text-sm font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors">
                          {img.title}
                        </h3>
                        <p className="text-xs text-stone-400 leading-relaxed">
                          {img.caption}
                        </p>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                <div className="border border-stone-800 bg-[#0B0B0E] p-8 text-center text-xs font-mono text-stone-400">
                  As fotografias periciais deste processo constam integralmente no dossiê PDF lacrado.
                </div>
              )}
            </div>
          )}

          {activeTab === 'pistas' && (
            <div className="space-y-8">
              <div className="space-y-1">
                <h2 className="text-xl font-cinzel font-bold text-[#F2EFE9]">
                  Peças e Documentos do Dossiê Completo
                </h2>
                <p className="text-xs sm:text-sm text-stone-400">
                  Pré-visualização dos autos periciais e relatórios incluídos no ficheiro PDF enviado após confirmação.
                </p>
              </div>

              <div className="divide-y divide-stone-800 border-t border-b border-stone-800">
                {docsToRender.map((doc, idx) => (
                  <div key={doc.id || idx} className="py-5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span className="text-stone-400 uppercase">{doc.category}</span>
                      <span className="text-red-400 font-bold">[{doc.securityLevel}]</span>
                    </div>
                    <h3 className="text-base font-cinzel font-bold text-[#F2EFE9]">
                      {doc.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
                      {doc.previewSnippet}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-stone-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Lock className="w-3 h-3 text-red-500 shrink-0" />
                        <span>Conteúdo integral no PDF completo</span>
                      </span>
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => analyticsService.trackCaseWhatsAppClick(caseItem.id)}
                        className="text-red-400 hover:text-red-300 underline underline-offset-4"
                      >
                        {isFree ? 'Pedir processo gratuito' : 'Pedir processo completo'}
                      </a>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-4">
                <h3 className="text-base font-cinzel font-bold text-[#F2EFE9]">
                  O que vai receber no Arquivo PDF
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-xs sm:text-sm text-stone-300">
                  {caseItem.includedItems.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'instrucoes' && (
            <div className="space-y-6">
              <div className="space-y-1">
                <h2 className="text-xl font-cinzel font-bold text-[#F2EFE9]">
                  {isFree ? 'Como Receber Grátis e Jogar' : 'Como Adquirir, Pagar e Jogar'}
                </h2>
                <p className="text-xs sm:text-sm text-stone-400">
                  Processo simples sem criação de conta nem subscrições.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-stone-800 pt-6">
                {isFree ? (
                  <div className="border border-emerald-800/70 bg-emerald-950/20 p-5 space-y-2">
                    <div className="text-xs font-mono font-bold text-emerald-400 uppercase">
                      Passo 01 · Acesso Gratuito
                    </div>
                    <h3 className="text-sm font-cinzel font-bold text-[#F2EFE9]">
                      Sem Pagamento (0 Kz)
                    </h3>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      Este inquérito faz parte da{' '}
                      <strong className="text-emerald-300">Edição Gratuita</strong> da COLD CASE. Não é necessário efectuar qualquer pagamento ou transferência.
                    </p>
                  </div>
                ) : (
                  <div className="border border-stone-800 bg-[#0B0B0E] p-5 space-y-2">
                    <div className="text-xs font-mono font-bold text-red-500 uppercase">
                      Passo 01 · Pagamento
                    </div>
                    <h3 className="text-sm font-cinzel font-bold text-[#F2EFE9]">
                      {currency === 'AOA'
                        ? 'Multicaixa Express ou Transferência'
                        : `Pagamento em ${activeCurrencyMeta.shortLabel} (${activeCurrencyMeta.symbol})`}
                    </h3>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      {currency === 'AOA' ? (
                        <>
                          Efectue o pagamento antecipado de{' '}
                          <strong className="text-[#F2EFE9] tabular-nums">
                            {activePrice.fullText}
                          </strong>{' '}
                          via Multicaixa Express para{' '}
                          <strong className="text-emerald-400 select-all tabular-nums">942874297</strong>{' '}
                          ou por Transferência Bancária.
                        </>
                      ) : (
                        <>
                          Solicite no WhatsApp os dados para efectuar o pagamento de{' '}
                          <strong className="text-[#F2EFE9] tabular-nums">
                            {activePrice.fullText}
                          </strong>{' '}
                          em {activeCurrencyMeta.label}.
                        </>
                      )}
                    </p>
                  </div>
                )}

                <div className="border border-stone-800 bg-[#0B0B0E] p-5 space-y-2">
                  <div className="text-xs font-mono font-bold text-red-500 uppercase">
                    Passo 02 · Entrega em até 24h
                  </div>
                  <h3 className="text-sm font-cinzel font-bold text-[#F2EFE9]">
                    {isFree ? 'Pedido via WhatsApp' : 'Comprovativo via WhatsApp'}
                  </h3>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    {isFree ? (
                      <>
                        Solicite o ficheiro no WhatsApp oficial{' '}
                        <strong className="text-[#F2EFE9] tabular-nums">+244 942 957 433</strong>. O PDF completo será enviado manualmente para si em até 24 horas, sem custos.
                      </>
                    ) : (
                      <>
                        Envie o comprovativo para o WhatsApp oficial{' '}
                        <strong className="text-[#F2EFE9] tabular-nums">+244 942 957 433</strong>. Após validação manual, o PDF completo é enviado directamente para si em até 24 horas.
                      </>
                    )}
                  </p>
                </div>

                <div className="border border-stone-800 bg-[#0B0B0E] p-5 space-y-2">
                  <div className="text-xs font-mono font-bold text-red-500 uppercase">
                    Passo 03 · Investigação
                  </div>
                  <h3 className="text-sm font-cinzel font-bold text-[#F2EFE9]">
                    Dinâmica por Envelopes
                  </h3>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    Leia no telemóvel, tablet, computador ou imprima em A4. A solução oficial fica isolada no último envelope (Envelope Selado) para ser aberta apenas após a sua dedução.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Aviso de Pagamento / Acesso Gratuito e Entrega do PDF */}
          {isFree ? (
            <div className="border border-emerald-800/75 bg-emerald-950/20 px-5 py-4 flex items-start gap-3 text-xs font-mono text-emerald-100">
              <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Este dossiê completo em PDF faz parte da{' '}
                <strong className="text-emerald-300">Edição Gratuita (0 Kz)</strong>. Não requer pagamento: solicite pelo WhatsApp e receba o ficheiro manualmente em até 24 horas.
              </p>
            </div>
          ) : (
            <div className="border border-stone-700/80 bg-[#0C0C10] px-5 py-4 flex items-start gap-3 text-xs font-mono text-stone-300">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Este é um dossiê completo em PDF com pagamento prévio via{' '}
                <strong className="text-[#F2EFE9]">Multicaixa Express (942874297)</strong> ou{' '}
                <strong className="text-[#F2EFE9]">Transferência Bancária</strong>. Após envio e confirmação do comprovativo pelo WhatsApp, o ficheiro é entregue manualmente em até 24 horas.
              </p>
            </div>
          )}
        </div>

        {/* Bloco Destacado de Aquisição + Partilha + Diário Pessoal */}
        <div className="border-t border-stone-800 bg-[#0C0C10] px-6 sm:px-8 py-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
                {isFree
                  ? `Acesso Gratuito ao Dossiê PDF · ${caseItem.caseNumber}`
                  : `Aquisição do Dossiê PDF · ${caseItem.caseNumber}`}
              </div>
              <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {gameConfig?.enabled && isPaidGame && (
                    <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                      PDF:
                    </span>
                  )}
                  <CurrencyPrice
                    priceKz={caseItem.priceKz}
                    amountClassName="text-3xl font-mono font-bold text-[#F2EFE9]"
                    symbolClassName="text-base text-emerald-400"
                  />
                </div>
                {gameConfig?.enabled && isPaidGame && (
                  <div className="flex flex-wrap items-center gap-2 pl-4 border-l border-stone-700/80">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                      Jogo no Site:
                    </span>
                    <CurrencyPrice
                      priceKz={effectiveGamePriceKz}
                      amountClassName="text-2xl font-mono font-bold text-amber-200"
                      symbolClassName="text-sm text-amber-400"
                    />
                  </div>
                )}
                {isFree ? (
                  <span className="text-xs font-mono text-emerald-300 font-bold">
                    · 0 Kz (Edição Aberta ao Público)
                  </span>
                ) : (
                  currency === 'AOA' &&
                  isAngola && (
                    <span className="text-xs font-mono text-emerald-400 font-bold">
                      · Tarifa Nacional Angola
                    </span>
                  )
                )}
              </div>
              {!isFree && (
                <div className="flex flex-wrap items-center gap-3">
                  <CurrencySelector compact label="Moeda" />
                </div>
              )}
              <div className="text-[11px] font-mono text-stone-400 flex flex-wrap items-center gap-2">
                {isFree ? (
                  <span className="text-emerald-300/90">
                    Envio gratuito do PDF completo via WhatsApp em até 24h
                  </span>
                ) : currency === 'AOA' ? (
                  <span>
                    Express: <strong className="text-[#F2EFE9] select-all">942874297</strong>
                  </span>
                ) : (
                  <span>
                    Pagamento em <strong className="text-[#F2EFE9]">{activeCurrencyMeta.label}</strong> combinado no WhatsApp
                  </span>
                )}
                <span aria-hidden="true">·</span>
                <RatingBadge
                  average={caseItem.ratingAverage}
                  count={caseItem.ratingCount}
                  compact
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 shrink-0">
              {gameConfig?.enabled && isPaidGame && !hasGameAccess && !isAdminUser && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsGameOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-4 rounded-[2px] bg-[#991B1B] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>Jogar Prévia Grátis</span>
                  </button>
                  <a
                    href={whatsappGameUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => analyticsService.trackCaseWhatsAppClick(caseItem.id)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-4 rounded-[2px] bg-amber-600 hover:bg-amber-500 text-black font-mono text-xs font-bold uppercase tracking-wider transition-colors shrink-0"
                  >
                    <Gamepad2 className="w-4 h-4" />
                    <span>Pedir Jogo ({activeGamePrice.fullText})</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setIsUnlockModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-4 rounded-[2px] border border-amber-500/80 bg-amber-950/40 hover:bg-amber-900/60 text-amber-200 font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>Desbloquear com Código</span>
                  </button>
                </>
              )}

              {gameConfig?.enabled && (!isPaidGame || hasGameAccess || isAdminUser) && (
                <button
                  type="button"
                  onClick={() => setIsGameOpen(true)}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-[2px] bg-[#991B1B] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>{isPaidGame ? 'Jogar Jogo Completo' : 'Jogar no Site'}</span>
                </button>
              )}

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => analyticsService.trackCaseWhatsAppClick(caseItem.id)}
                className={`inline-flex items-center justify-center gap-2.5 px-7 py-4 text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors shrink-0 ${
                  isFree
                    ? 'bg-emerald-700 hover:bg-emerald-600 active:bg-emerald-800 shadow-[0_6px_24px_rgba(5,150,105,0.35)]'
                    : 'bg-red-700 hover:bg-red-600 active:bg-red-800 shadow-[0_6px_24px_rgba(185,28,28,0.35)]'
                }`}
              >
                <MessageSquare className="w-4 h-4 fill-white" />
                <span>
                  {isFree
                    ? 'Pedir PDF Grátis no WhatsApp'
                    : `Pedir PDF no WhatsApp (${activePrice.fullText})`}
                </span>
              </a>
            </div>
          </div>

          <div className="pt-4 border-t border-stone-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            {/* Botões de Diário Pessoal (guardados no navegador) */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono uppercase text-stone-500 mr-1">
                O seu diário:
              </span>
              <button
                onClick={() => {
                  analyticsService.trackClick('case_diary_mark');
                  toggleMark(caseItem.id, 'played');
                }}
                type="button"
                aria-pressed={currentMark === 'played'}
                className={`py-1.5 px-3 border text-xs font-mono inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  currentMark === 'played'
                    ? 'border-emerald-700 bg-emerald-950/50 text-emerald-300 font-bold'
                    : 'border-stone-800 bg-[#111116] text-stone-400 hover:text-[#F2EFE9] hover:border-stone-700'
                }`}
              >
                <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Já Jogado</span>
              </button>
              <button
                onClick={() => {
                  analyticsService.trackClick('case_diary_mark');
                  toggleMark(caseItem.id, 'wishlist');
                }}
                type="button"
                aria-pressed={currentMark === 'wishlist'}
                className={`py-1.5 px-3 border text-xs font-mono inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  currentMark === 'wishlist'
                    ? 'border-amber-700 bg-amber-950/50 text-amber-300 font-bold'
                    : 'border-stone-800 bg-[#111116] text-stone-400 hover:text-[#F2EFE9] hover:border-stone-700'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5 shrink-0" />
                <span>Quero Jogar</span>
              </button>
            </div>

            {/* Partilha rápida */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-stone-400">
              <span className="inline-flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5" />
                <span>Partilhar:</span>
              </span>
              <a
                href={`https://wa.me/?text=${shareText}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => analyticsService.trackCaseShareClick(caseItem.id)}
                className="px-2.5 py-1 border border-stone-800 bg-[#111116] hover:border-stone-600 hover:text-[#F2EFE9] transition-colors"
              >
                WhatsApp
              </a>
              <button
                onClick={handleCopyShareLink}
                type="button"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-stone-800 bg-[#111116] hover:border-stone-600 hover:text-[#F2EFE9] transition-colors cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>{copiedLink ? 'Ligação copiada' : 'Copiar ligação'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Avaliações Verificadas (1-5 estrelas) */}
      <CaseRatingBox
        caseId={caseItem.id}
        caseNumber={caseItem.caseNumber}
        ratingAverage={caseItem.ratingAverage}
        ratingCount={caseItem.ratingCount}
      />

      {/* Comentários Públicos (Login Google obrigatório) */}
      <CaseCommentsSection caseItem={caseItem} />

      {/* Outros Casos para Investigar */}
      {relatedCases.length > 0 && onSelectCase && (
        <section className="space-y-6 pt-2">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-stone-800 pb-4">
            <div className="space-y-1">
              <div className="text-xs font-mono uppercase tracking-widest text-red-500">
                Continuidade da Investigação
              </div>
              <h2 className="text-2xl font-cinzel font-bold text-[#F2EFE9]">
                Outros Casos para Investigar
              </h2>
            </div>

            <button
              onClick={onBackToCatalog}
              type="button"
              className="text-xs font-mono text-stone-400 hover:text-[#F2EFE9] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Ver arquivo completo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {relatedCases.map((rel) => (
              <CaseFolderCard
                key={rel.id}
                caseItem={rel}
                onSelect={onSelectCase}
                mark={marks[rel.id] || null}
                onToggleMark={toggleMark}
              />
            ))}
          </div>
        </section>
      )}

      {/* Modal Lightbox das Pranchas de Perícia */}
      {selectedImage && (
        <div
          onClick={() => setSelectedImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selectedImage.title}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl bg-[#111116] border border-stone-700 overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-stone-800 bg-[#0A0A0C]">
              <span className="text-xs font-mono text-stone-300 uppercase truncate">
                {selectedImage.tag} · {selectedImage.title}
              </span>
              <button
                onClick={() => setSelectedImage(null)}
                type="button"
                aria-label="Fechar ampliação"
                className="p-1 text-stone-400 hover:text-[#F2EFE9] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto p-6 bg-black/75 flex items-center justify-center">
              <SafeImage
                src={selectedImage.imageUrl}
                alt={selectedImage.title}
                loading="eager"
                fallbackLabel={selectedImage.tag}
                className="max-h-[55vh] w-auto object-contain border border-stone-800"
              />
            </div>

            <div className="p-5 border-t border-stone-800 space-y-1">
              <h4 className="text-base font-cinzel font-bold text-[#F2EFE9]">
                {selectedImage.title}
              </h4>
              <p className="text-xs text-stone-400 font-mono">
                {selectedImage.caption}
              </p>
            </div>
          </div>
        </div>
      )}
      {/* Jogo Interativo (Prévia Grátis em casos pagos ou Jogo Completo para donos/gratuitos) */}
      {isGameOpen && gameConfig?.enabled && (
        <InteractiveCaseGame
          game={gameConfig}
          isPreviewLocked={isPaidGame && !hasGameAccess && !isAdminUser}
          totalStepsCount={gameConfig.totalStepsCount}
          onRequestUnlock={() => setIsUnlockModalOpen(true)}
          onClose={() => setIsGameOpen(false)}
        />
      )}

      {/* Modal de Desbloqueio por Conta Google + Código Único */}
      {isUnlockModalOpen && (
        <GameUnlockModal
          caseId={caseItem.id}
          caseNumber={caseItem.caseNumber}
          caseTitle={caseItem.title}
          gamePriceText={activeGamePrice.fullText}
          pdfPriceText={activePrice.fullText}
          whatsappGameUrl={whatsappGameUrl}
          whatsappPdfUrl={whatsappUrl}
          onClose={() => setIsUnlockModalOpen(false)}
          onUnlocked={() => {
            void handleGameUnlocked();
          }}
        />
      )}
    </div>
  );
};
