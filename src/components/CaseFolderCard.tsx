import React from 'react';
import { ColdCaseItem } from '../types/case';
import {
  ArrowRight,
  MapPin,
  Calendar,
  User,
  Skull,
  Search,
  Landmark,
  Flame,
  Eye,
  ShieldAlert,
  CheckCheck,
  Bookmark
} from 'lucide-react';
import { SafeImage } from './SafeImage';
import { CaseVisitorMark } from '../services/visitorProgress';
import { RatingBadge } from './StarRating';

interface CaseFolderCardProps {
  caseItem: ColdCaseItem;
  onSelect: (caseId: string) => void;
  mark?: CaseVisitorMark | null;
  onToggleMark?: (caseId: string, target: CaseVisitorMark) => void;
  stampLabel?: string;
}

function getCategoryStyle(category: string): {
  icon: React.ComponentType<{ className?: string }>;
  badgeBg: string;
} {
  const norm = (category || '').toLowerCase();
  if (norm.includes('homicídio') || norm.includes('homicidio')) {
    return {
      icon: Skull,
      badgeBg: 'bg-red-800/95 border-red-600/80 text-white'
    };
  }
  if (norm.includes('desaparecimento')) {
    return {
      icon: Search,
      badgeBg: 'bg-rose-950/95 border-rose-700/80 text-rose-100'
    };
  }
  if (norm.includes('fraude') || norm.includes('roubo')) {
    return {
      icon: Landmark,
      badgeBg: 'bg-zinc-900/95 border-red-700/70 text-red-100'
    };
  }
  if (norm.includes('sobrenatural') || norm.includes('oculto')) {
    return {
      icon: Eye,
      badgeBg: 'bg-stone-900/95 border-red-800/70 text-red-200'
    };
  }
  if (norm.includes('conspiração') || norm.includes('conspiracao')) {
    return {
      icon: ShieldAlert,
      badgeBg: 'bg-neutral-900/95 border-stone-600/80 text-stone-100'
    };
  }
  return {
    icon: Flame,
    badgeBg: 'bg-red-900/95 border-red-700/80 text-white'
  };
}

function formatVictimAge(age?: number): string | null {
  if (typeof age !== 'number' || Number.isNaN(age) || age <= 0) return null;
  return `${age} anos`;
}

export const CaseFolderCard: React.FC<CaseFolderCardProps> = ({
  caseItem,
  onSelect,
  mark = null,
  onToggleMark
}) => {
  const categoryVisual = getCategoryStyle(caseItem.category);
  const CategoryIcon = categoryVisual.icon;
  const victimAgeLabel = formatVictimAge(caseItem.victim?.age);
  const locationLabel = caseItem.location || caseItem.countryRegion || 'Angola';
  const dateLabel = caseItem.crimeDate?.trim() || caseItem.estimatedDuration;

  const formattedCaseNumber = caseItem.caseNumber?.trim().toLowerCase().startsWith('processo')
    ? caseItem.caseNumber
    : `Processo ${caseItem.caseNumber}`;

  return (
    <article
      onClick={() => onSelect(caseItem.id)}
      className="group cursor-pointer flex flex-col justify-between rounded-xl bg-[#111216] border border-stone-800/90 hover:border-red-600/70 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_14px_34px_rgba(0,0,0,0.45)] overflow-hidden"
    >
      {/* Topo: Fotografia horizontal grande + Etiqueta de categoria + Número do processo */}
      <div>
        <div className="relative aspect-[16/9] w-full bg-[#090A0D] overflow-hidden">
          {caseItem.coverImage ? (
            <SafeImage
              src={caseItem.coverImage}
              alt={caseItem.title}
              fallbackLabel={caseItem.caseNumber}
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#14151B] to-[#090A0D]">
              <span className="text-xs font-mono font-bold text-red-400">
                {caseItem.caseNumber}
              </span>
              <span className="text-[11px] font-mono text-stone-500 mt-1">
                Arquivo Visual do Processo
              </span>
            </div>
          )}

          {/* Scrim escuro subtil para leitura dos selos superiores e transição */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#111216] via-black/10 to-black/50 pointer-events-none" />

          {/* Etiqueta da Categoria do Crime */}
          <div
            className={`absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-mono font-semibold backdrop-blur-sm shadow-sm ${categoryVisual.badgeBg}`}
          >
            <CategoryIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{caseItem.category}</span>
          </div>

          {/* Número de Identificação do Processo */}
          <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-md bg-black/80 backdrop-blur-sm border border-white/10 text-[11px] font-mono font-semibold text-stone-100 tabular-nums">
            {formattedCaseNumber}
          </div>
        </div>

        {/* Conteúdo Editorial do Cartão */}
        <div className="px-5 pt-3.5 pb-4 space-y-2.5">
          <h3 className="text-lg sm:text-[1.2rem] font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors leading-snug line-clamp-1">
            {caseItem.title}
          </h3>

          <p className="text-xs sm:text-[13px] text-stone-400 leading-relaxed line-clamp-2 min-h-[2.45rem]">
            {caseItem.shortSummary}
          </p>
        </div>
      </div>

      {/* Rodapé do Cartão: Metadados, Preço em Vermelho, Botão "Ver Detalhes" e Registo Local */}
      <div className="px-5 pb-5 pt-2.5 space-y-3.5 border-t border-stone-800/75">
        <div className="flex items-end justify-between gap-2 text-xs">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-stone-300 font-mono">
              <span className="inline-flex items-center gap-1 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0" />
                <span className="truncate max-w-[115px]">{locationLabel}</span>
              </span>

              {dateLabel && (
                <span className="inline-flex items-center gap-1 text-stone-400 tabular-nums">
                  <Calendar className="w-3.5 h-3.5 text-red-500/85 shrink-0" />
                  <span className="truncate max-w-[95px]">{dateLabel}</span>
                </span>
              )}

              {victimAgeLabel && (
                <span className="inline-flex items-center gap-1 text-stone-400 tabular-nums">
                  <User className="w-3.5 h-3.5 text-red-500/85 shrink-0" />
                  <span>{victimAgeLabel}</span>
                </span>
              )}
            </div>

            <div>
              <RatingBadge
                average={caseItem.ratingAverage}
                count={caseItem.ratingCount}
                compact
              />
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="text-lg font-cinzel font-bold text-red-500 tabular-nums whitespace-nowrap">
              {caseItem.priceKz.toLocaleString('pt-AO')} Kz
            </span>
          </div>
        </div>

        {/* Botão "Ver Detalhes" com contorno vermelho */}
        <div className="w-full py-2.5 px-4 rounded-lg border border-red-600/80 text-red-400 group-hover:bg-red-700 group-hover:border-red-600 group-hover:text-white text-xs font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors">
          <span>Ver Detalhes</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
        </div>

        {/* Marcadores pessoais no navegador */}
        {onToggleMark && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-2 pt-2 border-t border-stone-800/70"
          >
            <button
              onClick={() => onToggleMark(caseItem.id, 'played')}
              type="button"
              aria-pressed={mark === 'played'}
              className={`flex-1 py-1.5 px-2 rounded-md border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mark === 'played'
                  ? 'border-emerald-600 bg-emerald-950/60 text-emerald-200 font-bold'
                  : 'border-stone-800 bg-[#0C0D11] text-stone-400 hover:text-stone-100 hover:border-stone-600'
              }`}
            >
              <CheckCheck className="w-3 h-3 shrink-0" />
              <span>Já Jogado</span>
            </button>
            <button
              onClick={() => onToggleMark(caseItem.id, 'wishlist')}
              type="button"
              aria-pressed={mark === 'wishlist'}
              className={`flex-1 py-1.5 px-2 rounded-md border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mark === 'wishlist'
                  ? 'border-red-600 bg-red-950/60 text-red-200 font-bold'
                  : 'border-stone-800 bg-[#0C0D11] text-stone-400 hover:text-stone-100 hover:border-stone-600'
              }`}
            >
              <Bookmark className="w-3 h-3 shrink-0" />
              <span>Quero Jogar</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
};
