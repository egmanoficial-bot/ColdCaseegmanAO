import React, { useState, useEffect } from 'react';
import { ColdCaseItem } from '../types/case';
import { CaseVisitorMark } from '../services/visitorProgress';
import { CaseFolderCard } from './CaseFolderCard';
import { SafeImage } from './SafeImage';
import { RatingBadge } from './StarRating';
import { CategoryBadge, DifficultyPlate } from './DossierMetaPlates';
import {
  getCategoryStyle,
  getCaseVictims,
  getDifficultyCardStyle,
  formatCasePlayers,
  normalizeCaseCategory
} from '../utils/caseStyles';
import { CurrencyPrice, FreeCaseBadge } from './CurrencyControls';
import { isFreeCasePrice, isPromotionalCase } from '../utils/currency';
import {
  ArrowRight,
  Bookmark,
  Calendar,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FolderOpen,
  GalleryHorizontalEnd,
  LayoutGrid,
  List,
  MapPin,
  PanelRightOpen,
  RectangleVertical,
  Sparkles,
  User,
  Users,
  SlidersHorizontal
} from 'lucide-react';

function getVictimSummaryText(caseItem: ColdCaseItem): string | null {
  const victims = getCaseVictims(caseItem);
  if (victims.length === 0) return null;
  if (victims.length === 1) return victims[0].name;
  return `${victims.length} vítimas (${victims[0].name} +${victims.length - 1})`;
}

export type ArchiveViewMode =
  | 'folder-grid'
  | 'carousel'
  | 'hover-list'
  | 'modern-grid'
  | 'magazine-grid'
  | 'immersive-grid'
  | 'compact-list';

export interface ArchiveViewModeOption {
  id: ArchiveViewMode;
  label: string;
  shortLabel: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const ARCHIVE_VIEW_MODES: ArchiveViewModeOption[] = [
  {
    id: 'folder-grid',
    label: 'Pastas de Arquivo',
    shortLabel: 'Pastas',
    description: 'Pastas manila clássicas com fotografia anexada',
    icon: FolderOpen
  },
  {
    id: 'modern-grid',
    label: 'Grelha Moderna',
    shortLabel: 'Grelha',
    description: 'Cartões interativos com ações rápidas',
    icon: LayoutGrid
  },
  {
    id: 'carousel',
    label: 'Carrossel de Destaques',
    shortLabel: 'Carrossel',
    description: 'Navegação frente/trás com pré-visualização lateral',
    icon: GalleryHorizontalEnd
  },
  {
    id: 'hover-list',
    label: 'Lista Expansível',
    shortLabel: 'Lista Hover',
    description: 'Expande ao passar o rato com painel de inspeção',
    icon: PanelRightOpen
  },
  {
    id: 'magazine-grid',
    label: 'Estilo Revista',
    shortLabel: 'Revista',
    description: 'Cartões verticais editoriais de capa cheia',
    icon: RectangleVertical
  },
  {
    id: 'immersive-grid',
    label: 'Grelha Imersiva',
    shortLabel: 'Imersiva',
    description: 'Fotografia cinematográfica com dados sobrepostos',
    icon: Sparkles
  },
  {
    id: 'compact-list',
    label: 'Lista Compacta',
    shortLabel: 'Compacta',
    description: 'Índice rápido com barra de filtros avançados',
    icon: List
  }
];

interface SharedMarksProps {
  caseId: string;
  mark: CaseVisitorMark | null;
  onToggleMark: (caseId: string, target: CaseVisitorMark) => void;
  compact?: boolean;
}

const QuickMarkActions: React.FC<SharedMarksProps> = ({
  caseId,
  mark,
  onToggleMark,
  compact = false
}) => {
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1.5 shrink-0"
    >
      <button
        type="button"
        onClick={() => onToggleMark(caseId, 'played')}
        aria-pressed={mark === 'played'}
        aria-label={mark === 'played' ? 'Remover marca de já jogado' : 'Marcar como já jogado'}
        title="Já Jogado"
        className={`inline-flex items-center justify-center gap-1 rounded-md border transition-colors cursor-pointer ${
          compact ? 'w-8 h-8' : 'px-2.5 py-1.5 text-[11px] font-mono'
        } ${
          mark === 'played'
            ? 'border-emerald-500/90 bg-emerald-950/80 text-emerald-200 font-bold'
            : 'border-stone-700/90 bg-[#0B0C11]/90 text-stone-300 hover:text-white hover:border-stone-500'
        }`}
      >
        <CheckCheck className="w-3.5 h-3.5 shrink-0" />
        {!compact && <span>Já Jogado</span>}
      </button>

      <button
        type="button"
        onClick={() => onToggleMark(caseId, 'wishlist')}
        aria-pressed={mark === 'wishlist'}
        aria-label={mark === 'wishlist' ? 'Remover dos favoritos' : 'Marcar em Quero Jogar'}
        title="Quero Jogar"
        className={`inline-flex items-center justify-center gap-1 rounded-md border transition-colors cursor-pointer ${
          compact ? 'w-8 h-8' : 'px-2.5 py-1.5 text-[11px] font-mono'
        } ${
          mark === 'wishlist'
            ? 'border-red-500/90 bg-red-950/80 text-red-200 font-bold'
            : 'border-stone-700/90 bg-[#0B0C11]/90 text-stone-300 hover:text-red-300 hover:border-red-700/70'
        }`}
      >
        <Bookmark className={`w-3.5 h-3.5 shrink-0 ${mark === 'wishlist' ? 'fill-current' : ''}`} />
        {!compact && <span>Quero Jogar</span>}
      </button>
    </div>
  );
};

interface PriceDisplayProps {
  priceKz: number;
  size?: 'sm' | 'md' | 'lg';
}

const PriceDisplay: React.FC<PriceDisplayProps> = ({ priceKz, size = 'md' }) => {
  const numClass =
    size === 'lg'
      ? 'text-2xl sm:text-3xl'
      : size === 'sm'
      ? 'text-sm sm:text-base'
      : 'text-base sm:text-lg';

  return (
    <CurrencyPrice
      priceKz={priceKz}
      amountClassName={`font-cinzel font-bold text-white ${numClass}`}
      symbolClassName="text-xs font-mono font-bold text-emerald-400"
    />
  );
};

export interface ArchiveModeCommonProps {
  cases: ColdCaseItem[];
  onSelectCase: (caseId: string) => void;
  marks: Record<string, CaseVisitorMark>;
  onToggleMark: (caseId: string, target: CaseVisitorMark) => void;
}

/* ============================================================================
 * 1. PASTAS DE ARQUIVO (LAYOUT NORMAL CLÁSSICO EM PASTA MANILA COM FOTO ANEXADA)
 * ============================================================================ */
export const ArchiveFolderGridView: React.FC<ArchiveModeCommonProps> = ({
  cases,
  onSelectCase,
  marks,
  onToggleMark
}) => {
  if (cases.length === 0) return null;

  return (
    <div className="archive-view-enter grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {cases.map((c) => (
        <CaseFolderCard
          key={c.id}
          caseItem={c}
          onSelect={onSelectCase}
          mark={marks[c.id] || null}
          onToggleMark={onToggleMark}
        />
      ))}
    </div>
  );
};

/* ============================================================================
 * 2. CARROSSEL DE DESTAQUES COM NAVEGAÇÃO FRENTE/TRÁS E CARTÕES EM PILHA
 * ============================================================================ */
export const ArchiveCarouselView: React.FC<ArchiveModeCommonProps> = ({
  cases,
  onSelectCase,
  marks,
  onToggleMark
}) => {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex((prev) => (prev >= cases.length ? 0 : prev));
  }, [cases.length]);

  if (cases.length === 0) return null;

  const safeIndex = Math.min(activeIndex, cases.length - 1);
  const current = cases[safeIndex];
  const nextOne = cases.length > 1 ? cases[(safeIndex + 1) % cases.length] : null;
  const nextTwo = cases.length > 2 ? cases[(safeIndex + 2) % cases.length] : null;
  const isAngola = (current.countryRegion || '').toLowerCase().includes('angola');

  const goPrev = () => {
    setActiveIndex((prev) => (prev === 0 ? cases.length - 1 : prev - 1));
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % cases.length);
  };

  return (
    <div className="archive-view-enter space-y-6">
      <div className="relative flex items-center gap-3 sm:gap-5">
        {cases.length > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Caso anterior no carrossel"
            className="hidden sm:flex w-11 h-11 rounded-full bg-[#111218] hover:bg-red-700 border border-stone-700 hover:border-red-500 text-stone-200 hover:text-white items-center justify-center transition-colors shrink-0 cursor-pointer shadow-lg"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Palco Principal + Pilha de Cartões Seguintes */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch min-w-0">
          {/* Cartão Principal em Destaque */}
          <article
            onClick={() => onSelectCase(current.id)}
            className={`${
              nextOne ? 'lg:col-span-9' : 'lg:col-span-12'
            } group relative cursor-pointer rounded-2xl overflow-hidden border border-red-600/50 bg-[#0B0C10] min-h-[390px] sm:min-h-[430px] flex flex-col justify-between shadow-[0_22px_60px_rgba(0,0,0,0.75)] transition-all duration-300 hover:border-red-500`}
          >
            {/* Imagem de Fundo Atmosférica */}
            <div className="absolute inset-0 overflow-hidden bg-[#090A0D]">
              {current.coverImage ? (
                <SafeImage
                  src={current.coverImage}
                  alt={current.title}
                  loading="eager"
                  fallbackLabel={current.caseNumber}
                  className="w-full h-full object-cover object-center opacity-70 group-hover:scale-[1.03] transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#191318] via-[#0D0E12] to-[#08080B]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-[#07070A] via-[#07070A]/82 to-[#07070A]/30" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#07070A] via-transparent to-[#07070A]/65" />
            </div>

            {/* Topo do Slide */}
            <div className="relative z-10 p-5 sm:p-8 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <CategoryBadge category={current.category} size="sm" />
                <DifficultyPlate difficulty={current.difficulty} size="sm" showLevelBars />
                <span className="px-2.5 py-1 rounded bg-[#0A0B0F]/85 border border-stone-700/80 text-[11px] font-mono font-bold text-[#F2EFE9] tracking-wider">
                  {current.caseNumber}
                </span>
                {isPromotionalCase(current) && (
                  <FreeCaseBadge
                    size="xs"
                    label={isFreeCasePrice(current.priceKz) ? 'GRÁTIS' : 'PROMOCIONAL'}
                  />
                )}
                {isAngola && (
                  <span className="text-[11px] font-mono font-bold uppercase text-emerald-400">
                    · Edição Angola
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-stone-300 bg-[#0A0B0F]/85 border border-stone-800 px-2.5 py-1 rounded tabular-nums">
                  {safeIndex + 1} / {cases.length}
                </span>
                <QuickMarkActions
                  caseId={current.id}
                  mark={marks[current.id] || null}
                  onToggleMark={onToggleMark}
                  compact
                />
              </div>
            </div>

            {/* Conteúdo Central e Rodapé do Slide */}
            <div className="relative z-10 p-5 sm:p-8 pt-4 space-y-5">
              <div className="max-w-2xl space-y-2.5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-stone-300">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className={`w-3.5 h-3.5 ${isAngola ? 'text-emerald-400' : 'text-red-400'}`} />
                    <span>{current.location || current.countryRegion || 'Internacional'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-stone-400" />
                    <span>{current.estimatedDuration}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-amber-400" />
                    <span>{formatCasePlayers(current)}</span>
                  </span>
                  {current.crimeDate && (
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-stone-400" />
                      <span>{current.crimeDate}</span>
                    </span>
                  )}
                </div>

                <h2
                  className="text-2xl sm:text-4xl font-cinzel font-black text-[#F2EFE9] tracking-tight leading-[1.08]"
                  style={{ textWrap: 'balance' }}
                >
                  {current.title}
                </h2>

                <p className="text-sm sm:text-base text-stone-300 leading-relaxed line-clamp-3">
                  {current.shortSummary}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/10">
                <div className="flex flex-wrap items-center gap-5">
                  <PriceDisplay priceKz={current.priceKz} size="lg" />
                  <RatingBadge
                    average={current.ratingAverage}
                    count={current.ratingCount}
                  />
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectCase(current.id);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors shadow-[0_6px_22px_rgba(185,28,28,0.45)] cursor-pointer"
                >
                  <span>Ver Detalhes</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </div>
          </article>

          {/* Pré-visualização em Pilha dos Próximos Casos (Desktop) */}
          {nextOne && (
            <div className="hidden lg:flex lg:col-span-3 flex-col gap-3 justify-between">
              {[
                { item: nextOne, offset: 1 },
                ...(nextTwo ? [{ item: nextTwo, offset: 2 }] : [])
              ].map(({ item, offset }) => {
                const targetIdx = (safeIndex + offset) % cases.length;
                return (
                  <button
                    key={`${item.id}-${offset}`}
                    type="button"
                    onClick={() => setActiveIndex(targetIdx)}
                    className="group relative flex-1 min-h-[195px] rounded-xl overflow-hidden border border-stone-800 hover:border-red-600/80 bg-[#101116] text-left p-4 flex flex-col justify-between transition-all duration-200 cursor-pointer"
                  >
                    <div className="absolute inset-0 overflow-hidden">
                      {item.coverImage ? (
                        <SafeImage
                          src={item.coverImage}
                          alt={item.title}
                          fallbackLabel={item.caseNumber}
                          className="w-full h-full object-cover opacity-45 group-hover:opacity-65 group-hover:scale-105 transition-all duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-[#121319]" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#08080B] via-[#08080B]/70 to-[#08080B]/35" />
                    </div>

                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-stone-300">
                        Seguinte #{targetIdx + 1}
                      </span>
                      <CategoryBadge category={item.category} size="xs" showIcon={false} />
                    </div>

                    <div className="relative z-10 space-y-1.5">
                      <h3 className="text-sm font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors line-clamp-2">
                        {item.title}
                      </h3>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <DifficultyPlate difficulty={item.difficulty} size="xs" />
                        <PriceDisplay priceKz={item.priceKz} size="sm" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {cases.length > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Caso seguinte no carrossel"
            className="hidden sm:flex w-11 h-11 rounded-full bg-[#111218] hover:bg-red-700 border border-stone-700 hover:border-red-500 text-stone-200 hover:text-white items-center justify-center transition-colors shrink-0 cursor-pointer shadow-lg"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Controlo Inferior: Navegação Mobile + Indicadores */}
      {cases.length > 1 && (
        <div className="flex items-center justify-between sm:justify-center gap-4">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Caso anterior"
            className="sm:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111216] border border-stone-800 text-xs font-mono text-stone-200 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Anterior</span>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {cases.map((c, idx) => {
              const isCurrent = idx === safeIndex;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Ir para o caso ${idx + 1}: ${c.title}`}
                  aria-current={isCurrent ? 'true' : undefined}
                  className={`h-2.5 rounded-full transition-all duration-200 cursor-pointer ${
                    isCurrent
                      ? 'w-7 bg-red-600'
                      : 'w-2.5 bg-stone-700 hover:bg-stone-500'
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={goNext}
            aria-label="Próximo caso"
            className="sm:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111216] border border-stone-800 text-xs font-mono text-stone-200 cursor-pointer"
          >
            <span>Seguinte</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 2. LISTA HORIZONTAL COM ANIMAÇÃO HOVER & PAINEL DE INSPEÇÃO LATERAL
 * ============================================================================ */
export const ArchiveHoverListView: React.FC<ArchiveModeCommonProps> = ({
  cases,
  onSelectCase,
  marks,
  onToggleMark
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(() => cases[0]?.id || null);
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (cases.length === 0) {
      setHoveredId(null);
      return;
    }
    if (!hoveredId || !cases.some((c) => c.id === hoveredId)) {
      setHoveredId(cases[0].id);
    }
  }, [cases, hoveredId]);

  if (cases.length === 0) return null;

  const activeCase = cases.find((c) => c.id === hoveredId) || cases[0];
  const activeIsAngola = (activeCase.countryRegion || '').toLowerCase().includes('angola');

  return (
    <div className="archive-view-enter grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Coluna Esquerda: Lista Horizontal com Expansão Suave no Hover */}
      <div className="lg:col-span-8 space-y-3">
        {cases.map((item) => {
          const isActive = activeCase.id === item.id;
          const isMobileOpen = mobileExpandedId === item.id;
          const isAngola = (item.countryRegion || '').toLowerCase().includes('angola');
          const catStyle = getCategoryStyle(item.category);

          return (
            <article
              key={item.id}
              onMouseEnter={() => setHoveredId(item.id)}
              onFocus={() => setHoveredId(item.id)}
              onClick={() => onSelectCase(item.id)}
              className={`group cursor-pointer rounded-xl border transition-all duration-200 overflow-hidden ${
                isActive
                  ? 'bg-[#14151C] border-red-600/75 shadow-[0_14px_32px_rgba(0,0,0,0.5)]'
                  : 'bg-[#101116] border-stone-800/90 hover:border-stone-700'
              }`}
            >
              <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                {/* Miniatura */}
                <div className="relative w-full sm:w-32 aspect-[16/10] sm:aspect-[4/3] rounded-lg overflow-hidden shrink-0 border border-stone-800 bg-[#0A0A0D]">
                  {item.coverImage ? (
                    <SafeImage
                      src={item.coverImage}
                      alt={item.title}
                      fallbackLabel={item.caseNumber}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs font-mono text-stone-500">
                      {item.caseNumber}
                    </div>
                  )}
                  <span
                    className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono font-bold text-[#F2EFE9]"
                  >
                    {item.caseNumber}
                  </span>
                </div>

                {/* Centro: Categoria, Título, Sinopse e Detalhes expansíveis */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryBadge category={item.category} size="xs" />
                    <DifficultyPlate difficulty={item.difficulty} size="xs" showLevelBars />
                    {isPromotionalCase(item) && (
                      <FreeCaseBadge
                        size="xs"
                        label={isFreeCasePrice(item.priceKz) ? 'GRÁTIS' : 'PROMOCIONAL'}
                      />
                    )}
                    <span
                      className={`text-[10px] font-mono uppercase tracking-wider ${
                        isAngola ? 'text-emerald-400 font-bold' : 'text-stone-400'
                      }`}
                    >
                      {item.countryRegion || 'Internacional'}
                    </span>
                  </div>

                  <h3 className="text-base sm:text-lg font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors truncate">
                    {item.title}
                  </h3>

                  <p className="text-xs text-stone-400 line-clamp-1 group-hover:line-clamp-2 transition-all duration-200">
                    {item.shortSummary}
                  </p>

                  {/* Metadados principais */}
                  <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-stone-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span className="truncate max-w-[160px]">{item.location || item.countryRegion}</span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-stone-500 shrink-0" />
                      <span>{item.estimatedDuration}</span>
                    </span>
                    <RatingBadge average={item.ratingAverage} count={item.ratingCount} compact />
                  </div>

                  {/* Linha extra revelada suavemente no hover em desktop */}
                  <div
                    className={`hidden sm:grid transition-all duration-200 ease-out ${
                      isActive ? 'grid-rows-[1fr] opacity-100 pt-1.5' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-stone-300 border-t border-stone-800/80 pt-1.5">
                      {(() => {
                        const vicSummary = getVictimSummaryText(item);
                        const victimCount = getCaseVictims(item).length;
                        if (!vicSummary) return null;
                        return (
                          <span className="inline-flex items-center gap-1">
                            <User className="w-3 h-3 shrink-0" style={{ color: catStyle.color }} />
                            <span>
                              {victimCount > 1 ? 'Vítimas:' : 'Vítima:'} {vicSummary}
                            </span>
                          </span>
                        );
                      })()}
                      {item.crimeDate && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-stone-400 shrink-0" />
                          <span>{item.crimeDate}</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Users className="w-3 h-3 text-amber-400 shrink-0" />
                        <span>{formatCasePlayers(item)}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Direita: Preço, Marcadores e Botão Ver Caso */}
                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2.5 shrink-0 border-t sm:border-t-0 border-stone-800/80 pt-2.5 sm:pt-0">
                  <PriceDisplay priceKz={item.priceKz} size="md" />

                  <div className="flex items-center gap-1.5">
                    <QuickMarkActions
                      caseId={item.id}
                      mark={marks[item.id] || null}
                      onToggleMark={onToggleMark}
                      compact
                    />

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMobileExpandedId(isMobileOpen ? null : item.id);
                      }}
                      className="lg:hidden px-2.5 h-8 rounded-md border border-stone-700 bg-[#0B0C11] text-[11px] font-mono text-stone-300 cursor-pointer"
                    >
                      {isMobileOpen ? 'Fechar' : 'Resumo'}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCase(item.id);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-md border text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-red-700 border-red-600 text-white'
                          : 'bg-[#0B0C11] border-red-700/70 text-red-400 hover:bg-red-700 hover:text-white'
                      }`}
                    >
                      <span>Ver Caso</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Expansão Mobile ao tocar em "Resumo" */}
              {isMobileOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="lg:hidden px-4 pb-4 pt-2 border-t border-stone-800/80 bg-[#0B0C10] space-y-2 text-xs text-stone-300"
                >
                  <p className="leading-relaxed">{item.shortSummary}</p>
                  <div className="flex flex-wrap gap-3 text-[11px] font-mono text-stone-400">
                    {(() => {
                      const vicSummary = getVictimSummaryText(item);
                      const victimCount = getCaseVictims(item).length;
                      return vicSummary ? (
                        <span>
                          {victimCount > 1 ? 'Vítimas:' : 'Vítima:'} {vicSummary}
                        </span>
                      ) : null;
                    })()}
                    {item.crimeDate && <span>Data: {item.crimeDate}</span>}
                    <span>{formatCasePlayers(item)}</span>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Coluna Direita (Desktop): Painel de Inspeção Rápida sincronizado com Hover */}
      <aside
        aria-label="Pré-visualização rápida do caso"
        className="hidden lg:block lg:col-span-4 sticky top-24 rounded-2xl bg-[#111218] border border-red-700/45 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.65)] transition-all duration-200"
      >
        <div className="relative aspect-[16/10] w-full bg-[#090A0D] overflow-hidden">
          {activeCase.coverImage ? (
            <SafeImage
              key={activeCase.id}
              src={activeCase.coverImage}
              alt={activeCase.title}
              fallbackLabel={activeCase.caseNumber}
              className="w-full h-full object-cover transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full bg-[#13141B] flex items-center justify-center text-xs font-mono text-stone-500">
              {activeCase.caseNumber}
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#111218] via-black/35 to-transparent" />

          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
            <CategoryBadge category={activeCase.category} size="xs" />
            <DifficultyPlate difficulty={activeCase.difficulty} size="xs" showLevelBars />
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-red-400 font-bold tracking-wider">{activeCase.caseNumber}</span>
              <span className={activeIsAngola ? 'text-emerald-400 font-bold' : 'text-stone-400'}>
                {activeCase.countryRegion || 'Internacional'}
              </span>
            </div>

            <h3 className="text-xl font-cinzel font-bold text-[#F2EFE9] leading-snug">
              {activeCase.title}
            </h3>

            {activeCase.subtitle && (
              <p className="text-xs font-mono text-stone-400">{activeCase.subtitle}</p>
            )}
          </div>

          <p className="text-sm text-stone-300 leading-relaxed line-clamp-5">
            {activeCase.shortSummary || activeCase.fullDescription}
          </p>

          <dl className="grid grid-cols-2 gap-2.5 pt-2 border-t border-stone-800 text-[11px] font-mono">
            <div>
              <dt className="text-stone-500 uppercase">
                {getCaseVictims(activeCase).length > 1 ? 'Vítimas' : 'Vítima'}
              </dt>
              <dd className="text-stone-200 font-semibold truncate">
                {getVictimSummaryText(activeCase) || 'Não aplicável'}
              </dd>
            </div>
            <div>
              <dt className="text-stone-500 uppercase">Duração</dt>
              <dd className="text-stone-200 font-semibold truncate">
                {activeCase.estimatedDuration}
              </dd>
            </div>
            <div>
              <dt className="text-stone-500 uppercase">Local</dt>
              <dd className="text-stone-200 font-semibold truncate">
                {activeCase.location || activeCase.countryRegion}
              </dd>
            </div>
            <div>
              <dt className="text-stone-500 uppercase">Jogadores</dt>
              <dd className="text-stone-200 font-semibold truncate">
                {formatCasePlayers(activeCase)}
              </dd>
            </div>
          </dl>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-stone-800">
            <PriceDisplay priceKz={activeCase.priceKz} size="md" />
            <RatingBadge
              average={activeCase.ratingAverage}
              count={activeCase.ratingCount}
              compact
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onSelectCase(activeCase.id)}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <span>Ler Dossiê</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <QuickMarkActions
              caseId={activeCase.id}
              mark={marks[activeCase.id] || null}
              onToggleMark={onToggleMark}
              compact
            />
          </div>
        </div>
      </aside>
    </div>
  );
};

/* ============================================================================
 * 3. GRELHA MODERNA COM CARTÕES INTERATIVOS
 * ============================================================================ */
export const ArchiveModernGridView: React.FC<ArchiveModeCommonProps> = ({
  cases,
  onSelectCase,
  marks,
  onToggleMark
}) => {
  if (cases.length === 0) return null;

  return (
    <div className="archive-view-enter grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {cases.map((item) => {
        const isAngola = (item.countryRegion || '').toLowerCase().includes('angola');
        const mark = marks[item.id] || null;

        return (
          <article
            key={item.id}
            onClick={() => onSelectCase(item.id)}
            className="group cursor-pointer rounded-2xl bg-[#101116] border border-stone-800/95 hover:border-red-600/80 overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 shadow-[0_14px_34px_rgba(0,0,0,0.5)]"
          >
            {/* Imagem + Barra Flutuante de Ações no Hover */}
            <div className="relative aspect-[16/10] w-full bg-[#090A0D] overflow-hidden">
              {item.coverImage ? (
                <SafeImage
                  src={item.coverImage}
                  alt={item.title}
                  fallbackLabel={item.caseNumber}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-mono text-stone-500">
                  {item.caseNumber}
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#101116] via-[#101116]/35 to-black/30" />

              {/* Topo Esquerdo: Código do Caso + Dificuldade */}
              <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded bg-black/75 border border-white/15 text-[10px] font-mono font-bold text-[#F2EFE9]">
                  {item.caseNumber}
                </span>
                <DifficultyPlate difficulty={item.difficulty} size="xs" showLevelBars />
                {isPromotionalCase(item) && (
                  <FreeCaseBadge
                    size="xs"
                    label={isFreeCasePrice(item.priceKz) ? 'GRÁTIS' : 'PROMOCIONAL'}
                  />
                )}
              </div>

              {/* Topo Direito: Dock Interativo de Ações */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute top-3 right-3 flex items-center gap-1.5 opacity-95 sm:opacity-80 sm:group-hover:opacity-100 transition-opacity duration-200"
              >
                <button
                  type="button"
                  onClick={() => onSelectCase(item.id)}
                  aria-label={`Inspecionar ${item.title}`}
                  title="Ver Detalhes"
                  className="w-8 h-8 rounded-full bg-[#0B0C10]/90 hover:bg-red-700 border border-stone-700 hover:border-red-500 text-stone-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleMark(item.id, 'wishlist')}
                  aria-pressed={mark === 'wishlist'}
                  aria-label="Quero Jogar"
                  title="Quero Jogar"
                  className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                    mark === 'wishlist'
                      ? 'bg-red-700 border-red-500 text-white'
                      : 'bg-[#0B0C10]/90 hover:bg-[#191B24] border-stone-700 text-stone-200 hover:text-red-300'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${mark === 'wishlist' ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleMark(item.id, 'played')}
                  aria-pressed={mark === 'played'}
                  aria-label="Já Jogado"
                  title="Já Jogado"
                  className={`w-8 h-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                    mark === 'played'
                      ? 'bg-emerald-700 border-emerald-500 text-white'
                      : 'bg-[#0B0C10]/90 hover:bg-[#191B24] border-stone-700 text-stone-200 hover:text-emerald-300'
                  }`}
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Categoria pousada na base da fotografia */}
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2">
                <CategoryBadge category={item.category} size="xs" />
                <span className="text-[11px] font-mono text-stone-300 bg-black/65 px-2 py-0.5 rounded">
                  {item.estimatedDuration}
                </span>
              </div>
            </div>

            {/* Corpo do Cartão */}
            <div className="p-5 pt-3.5 flex-1 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1 text-stone-400 min-w-0">
                    <MapPin className={`w-3 h-3 shrink-0 ${isAngola ? 'text-emerald-400' : 'text-red-400'}`} />
                    <span className="truncate">{item.location || item.countryRegion}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-stone-300 shrink-0">
                    <Users className="w-3 h-3 text-amber-400/90 shrink-0" />
                    <span>{formatCasePlayers(item)}</span>
                  </span>
                </div>

                <h3 className="text-lg sm:text-xl font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors leading-snug line-clamp-1">
                  {item.title}
                </h3>

                <p className="text-xs sm:text-[13px] text-stone-400 leading-relaxed line-clamp-2 min-h-[2.45rem]">
                  {item.shortSummary}
                </p>
              </div>

              {/* Rodapé: Avaliação, Preço e Botão Seta Interativo */}
              <div className="pt-3.5 border-t border-stone-800/80 flex items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <RatingBadge average={item.ratingAverage} count={item.ratingCount} compact />
                  <div>
                    <PriceDisplay priceKz={item.priceKz} size="md" />
                  </div>
                </div>

                <span className="w-10 h-10 rounded-lg border border-red-600/75 bg-[#161216] text-red-400 group-hover:bg-red-700 group-hover:border-red-600 group-hover:text-white flex items-center justify-center transition-all duration-200 shrink-0">
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};

/* ============================================================================
 * 4. CARTÕES VERTICAIS ESTILO REVISTA
 * ============================================================================ */
export const ArchiveMagazineGridView: React.FC<ArchiveModeCommonProps> = ({
  cases,
  onSelectCase,
  marks,
  onToggleMark
}) => {
  if (cases.length === 0) return null;

  return (
    <div className="archive-view-enter grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
      {cases.map((item) => {
        const isAngola = (item.countryRegion || '').toLowerCase().includes('angola');

        return (
          <article
            key={item.id}
            onClick={() => onSelectCase(item.id)}
            className="group cursor-pointer rounded-xl bg-[#101116] border border-stone-800/95 hover:border-red-600/75 overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 shadow-[0_18px_40px_rgba(0,0,0,0.55)]"
          >
            {/* Capa Vertical de Revista */}
            <div className="relative aspect-[4/5] w-full bg-[#090A0D] overflow-hidden">
              {item.coverImage ? (
                <SafeImage
                  src={item.coverImage}
                  alt={item.title}
                  fallbackLabel={item.caseNumber}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-b from-[#1A1418] to-[#0B0C10] flex items-center justify-center text-xs font-mono text-stone-500">
                  {item.caseNumber}
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0E13] via-[#0D0E13]/30 to-black/35" />

              {/* Cabeçalho da Revista */}
              <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-2">
                <CategoryBadge category={item.category} size="xs" />
                <QuickMarkActions
                  caseId={item.id}
                  mark={marks[item.id] || null}
                  onToggleMark={onToggleMark}
                  compact
                />
              </div>

              {/* Titular Editorial Sobreposto na Base da Capa */}
              <div className="absolute bottom-0 inset-x-0 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-stone-300">
                  <span className="inline-flex items-center gap-2">
                    <span className="font-bold tracking-widest uppercase text-red-400">
                      {item.caseNumber}
                    </span>
                    {isPromotionalCase(item) && (
                      <FreeCaseBadge
                        size="xs"
                        label={isFreeCasePrice(item.priceKz) ? 'GRÁTIS' : 'PROMOCIONAL'}
                      />
                    )}
                  </span>
                  <span className={isAngola ? 'text-emerald-400 font-bold' : 'text-stone-300'}>
                    {item.estimatedDuration}
                  </span>
                </div>

                <h3 className="text-lg font-cinzel font-black text-[#F2EFE9] group-hover:text-red-400 transition-colors leading-snug line-clamp-2">
                  {item.title}
                </h3>
              </div>
            </div>

            {/* Rodapé Editorial da Revista */}
            <div className="p-4 pt-3 space-y-3 bg-[#0D0E13] border-t border-stone-800/80">
              <div className="flex items-center justify-between gap-2">
                <DifficultyPlate difficulty={item.difficulty} size="xs" showLevelBars />
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-stone-300 truncate max-w-[140px]">
                  <Users className="w-3 h-3 text-amber-400/90 shrink-0" />
                  <span className="truncate">{formatCasePlayers(item)}</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <RatingBadge average={item.ratingAverage} count={item.ratingCount} compact />
                <PriceDisplay priceKz={item.priceKz} size="sm" />
              </div>

              <div className="w-full py-2 px-3 rounded-lg bg-[#161820] group-hover:bg-red-700 border border-stone-700 group-hover:border-red-600 text-stone-200 group-hover:text-white text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors">
                <span>Ver Caso</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};

/* ============================================================================
 * 5. GRELHA IMERSIVA COM IMAGENS E INFORMAÇÕES SOBREPOSTAS
 * ============================================================================ */
export const ArchiveImmersiveGridView: React.FC<ArchiveModeCommonProps> = ({
  cases,
  onSelectCase,
  marks,
  onToggleMark
}) => {
  if (cases.length === 0) return null;

  return (
    <div className="archive-view-enter grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
      {cases.map((item) => {
        const catStyle = getCategoryStyle(item.category);
        const isAngola = (item.countryRegion || '').toLowerCase().includes('angola');

        return (
          <article
            key={item.id}
            onClick={() => onSelectCase(item.id)}
            className="group relative cursor-pointer rounded-2xl overflow-hidden min-h-[360px] sm:min-h-[390px] bg-[#0B0C10] border border-stone-800 hover:border-stone-500 flex flex-col justify-between p-4 sm:p-5 transition-all duration-300 hover:-translate-y-1 shadow-[0_20px_48px_rgba(0,0,0,0.65)]"
          >
            {/* Fotografia Imersiva Full-Bleed */}
            <div className="absolute inset-0 overflow-hidden bg-[#090A0D]">
              {item.coverImage ? (
                <SafeImage
                  src={item.coverImage}
                  alt={item.title}
                  fallbackLabel={item.caseNumber}
                  className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#191418] to-[#08080B]" />
              )}

              {/* Gradiente sutil com tonalidade exclusiva da categoria + scrim escuro legível */}
              <div
                className="absolute inset-0 opacity-35 group-hover:opacity-50 transition-opacity duration-300"
                style={{
                  background: `radial-gradient(circle at 20% 25%, ${catStyle.color}66 0%, transparent 65%)`
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060608] via-[#060608]/55 to-black/35" />
            </div>

            {/* Topo Sobreposto: Número + Dificuldade + Ações */}
            <div className="relative z-10 flex items-start justify-between gap-2">
              <div className="flex flex-col items-start gap-1.5">
                <span className="px-2 py-0.5 rounded bg-black/70 backdrop-blur-sm border border-white/15 text-[10px] font-mono font-bold text-[#F2EFE9]">
                  {item.caseNumber}
                </span>
                <DifficultyPlate difficulty={item.difficulty} size="xs" showLevelBars />
                {isPromotionalCase(item) && (
                  <FreeCaseBadge
                    size="xs"
                    label={isFreeCasePrice(item.priceKz) ? 'GRÁTIS' : 'PROMOCIONAL'}
                  />
                )}
              </div>

              <QuickMarkActions
                caseId={item.id}
                mark={marks[item.id] || null}
                onToggleMark={onToggleMark}
                compact
              />
            </div>

            {/* Base Sobreposta: Categoria com Cor + Título + Hook no Hover + Avaliação & Preço */}
            <div className="relative z-10 space-y-2.5">
              <CategoryBadge category={item.category} size="xs" />

              <h3 className="text-xl font-cinzel font-black text-white leading-tight line-clamp-2 drop-shadow">
                {item.title}
              </h3>

              {/* Descrição aparece suavemente no hover em desktop */}
              <p className="text-xs text-stone-200/90 leading-relaxed line-clamp-2 opacity-90 sm:opacity-80 sm:group-hover:opacity-100 transition-opacity duration-200">
                {item.shortSummary}
              </p>

              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-stone-300">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <MapPin className={`w-3 h-3 shrink-0 ${isAngola ? 'text-emerald-400' : 'text-red-400'}`} />
                  <span className="truncate">{item.location || item.countryRegion}</span>
                </span>
                <span className="inline-flex items-center gap-1 text-stone-200 shrink-0">
                  <Users className="w-3 h-3 text-amber-400/90 shrink-0" />
                  <span>{formatCasePlayers(item)}</span>
                </span>
              </div>

              <div className="pt-2.5 border-t border-white/15 flex items-center justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <RatingBadge average={item.ratingAverage} count={item.ratingCount} compact />
                  <div>
                    <PriceDisplay priceKz={item.priceKz} size="md" />
                  </div>
                </div>

                <span className="w-9 h-9 rounded-full bg-black/70 group-hover:bg-red-700 border border-white/25 group-hover:border-red-500 text-white flex items-center justify-center transition-colors shrink-0">
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};

/* ============================================================================
 * 6. LISTA COMPACTA COM BARRA INTERNA DE FILTROS AVANÇADOS
 * ============================================================================ */
interface ArchiveCompactListViewProps extends ArchiveModeCommonProps {
  allPublishedCount: number;
  categoryFilterOptions: Array<{ value: string; label: string; count: number; color?: string }>;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  selectedDifficulty: string;
  onSelectDifficulty: (diff: string) => void;
  onClearAdvancedFilters: () => void;
}

const DIFFICULTY_CHIPS = [
  { value: 'all', label: 'Qualquer Nível' },
  { value: 'Fácil', label: 'Fácil' },
  { value: 'Intermédio', label: 'Intermédio' },
  { value: 'Difícil', label: 'Difícil' },
  { value: 'Extremo', label: 'Extremo' }
];

export const ArchiveCompactListView: React.FC<ArchiveCompactListViewProps> = ({
  cases,
  onSelectCase,
  marks,
  onToggleMark,
  allPublishedCount,
  categoryFilterOptions,
  selectedCategory,
  onSelectCategory,
  selectedDifficulty,
  onSelectDifficulty,
  onClearAdvancedFilters
}) => {
  return (
    <div className="archive-view-enter space-y-4">
      {/* Barra Integrada de Filtros Avançados por Categoria & Dificuldade */}
      <div className="rounded-xl bg-[#101116] border border-stone-800/90 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-stone-400 font-bold">
            <SlidersHorizontal className="w-3.5 h-3.5 text-red-500" />
            <span>Filtros Avançados Rápidos</span>
          </div>

          {(selectedCategory !== 'all' || selectedDifficulty !== 'all') && (
            <button
              type="button"
              onClick={onClearAdvancedFilters}
              className="text-[11px] font-mono text-red-400 hover:text-red-300 underline underline-offset-4 cursor-pointer"
            >
              Repor filtros rápidos
            </button>
          )}
        </div>

        {/* Categorias com cor exclusiva e contagem real */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectCategory('all')}
            aria-pressed={selectedCategory === 'all'}
            className={`px-3 py-1.5 rounded-full text-xs font-mono transition-colors cursor-pointer whitespace-nowrap border ${
              selectedCategory === 'all'
                ? 'bg-red-700 border-red-600 text-white font-bold'
                : 'bg-[#0A0B0F] border-stone-800 text-stone-300 hover:border-stone-600'
            }`}
          >
            Todos ({allPublishedCount})
          </button>

          {categoryFilterOptions.map((opt) => {
            const norm = normalizeCaseCategory(opt.value);
            const active = selectedCategory === norm;
            const style = getCategoryStyle(norm);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSelectCategory(active ? 'all' : norm)}
                aria-pressed={active}
                style={
                  active
                    ? {
                        backgroundColor: style.color,
                        color: style.contrastText,
                        borderColor: style.color
                      }
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono transition-colors cursor-pointer whitespace-nowrap border ${
                  active
                    ? 'font-bold shadow-sm'
                    : 'bg-[#0A0B0F] border-stone-800 text-stone-300 hover:border-stone-600'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    backgroundColor: active ? style.contrastText : style.color
                  }}
                  aria-hidden="true"
                />
                <span>{opt.label}</span>
                <span className="opacity-75 tabular-nums">({opt.count})</span>
              </button>
            );
          })}
        </div>

        {/* Nível de Dificuldade */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-800/70">
          <span className="text-[11px] font-mono text-stone-500 mr-1">Dificuldade:</span>
          {DIFFICULTY_CHIPS.map((chip) => {
            const active = selectedDifficulty === chip.value;
            const diffStyle =
              chip.value === 'all' ? null : getDifficultyCardStyle(chip.value);
            return (
              <button
                key={chip.value}
                type="button"
                onClick={() => onSelectDifficulty(active ? 'all' : chip.value)}
                aria-pressed={active}
                style={
                  active && diffStyle
                    ? {
                        backgroundColor: diffStyle.backgroundColor,
                        color: diffStyle.textColor,
                        borderColor: diffStyle.borderColor
                      }
                    : undefined
                }
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? diffStyle
                      ? 'font-bold'
                      : 'bg-[#1D1F28] border-stone-500 text-white font-bold'
                    : 'bg-[#0A0B0F] border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Linhas Compactas */}
      {cases.length > 0 && (
        <div className="divide-y divide-stone-800/80 border border-stone-800/90 rounded-xl bg-[#0E0F14] overflow-hidden">
          {cases.map((item) => {
            const isAngola = (item.countryRegion || '').toLowerCase().includes('angola');

            return (
              <article
                key={item.id}
                onClick={() => onSelectCase(item.id)}
                className="group cursor-pointer px-4 py-3.5 hover:bg-[#14151D] transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3.5"
              >
                {/* Esquerda: Thumbnail + Título + Resumo */}
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="relative w-20 sm:w-24 aspect-[16/10] rounded-md overflow-hidden shrink-0 border border-stone-800 bg-[#08090C]">
                    {item.coverImage ? (
                      <SafeImage
                        src={item.coverImage}
                        alt={item.title}
                        fallbackLabel={item.caseNumber}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-stone-500">
                        {item.caseNumber}
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                      <span className="font-bold text-red-400">{item.caseNumber}</span>
                      <span className="text-stone-600">·</span>
                      <span className={isAngola ? 'text-emerald-400 font-bold' : 'text-stone-400'}>
                        {item.countryRegion || 'Internacional'}
                      </span>
                      {isPromotionalCase(item) && (
                        <FreeCaseBadge
                          size="xs"
                          label={isFreeCasePrice(item.priceKz) ? 'GRÁTIS' : 'PROMOCIONAL'}
                        />
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors truncate">
                      {item.title}
                    </h3>

                    <p className="text-xs text-stone-400 truncate">{item.shortSummary}</p>
                  </div>
                </div>

                {/* Centro-Direita: Badges + Metadados + Ações */}
                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryBadge category={item.category} size="xs" />
                    <DifficultyPlate difficulty={item.difficulty} size="xs" showLevelBars />
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono text-stone-400">
                    <span className="hidden xl:inline-flex items-center gap-1 max-w-[130px]">
                      <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span className="truncate">{item.location || item.countryRegion}</span>
                    </span>
                    <span className="hidden md:inline-flex items-center gap-1 text-stone-300">
                      <Users className="w-3 h-3 text-amber-400/90 shrink-0" />
                      <span>{formatCasePlayers(item)}</span>
                    </span>
                    <RatingBadge average={item.ratingAverage} count={item.ratingCount} compact />
                    <PriceDisplay priceKz={item.priceKz} size="sm" />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <QuickMarkActions
                      caseId={item.id}
                      mark={marks[item.id] || null}
                      onToggleMark={onToggleMark}
                      compact
                    />

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectCase(item.id);
                      }}
                      className="inline-flex items-center gap-1 px-3 h-8 rounded-md bg-red-700/90 hover:bg-red-600 text-white text-xs font-mono font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Ver Caso</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
