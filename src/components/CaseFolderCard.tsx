import React from 'react';
import { ColdCaseItem } from '../types/case';
import {
  ArrowRight,
  MapPin,
  BarChart3,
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

export const CaseFolderCard: React.FC<CaseFolderCardProps> = ({
  caseItem,
  onSelect,
  mark = null,
  onToggleMark,
  stampLabel = 'CONFIDENCIAL'
}) => {
  const categoryVisual = getCategoryStyle(caseItem.category);
  const CategoryIcon = categoryVisual.icon;
  const locationLabel = caseItem.location || caseItem.countryRegion || 'Angola';
  const isAngola = (caseItem.countryRegion || '').toLowerCase().includes('angola');
  const regionHeaderLabel = isAngola
    ? 'EDIÇÃO NACIONAL · ANGOLA'
    : (caseItem.countryRegion || 'INTERNACIONAL').toUpperCase();

  return (
    <article
      onClick={() => onSelect(caseItem.id)}
      className="group cursor-pointer flex flex-col justify-between rounded-xl bg-[#111216] border border-stone-800/90 hover:border-red-600/70 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_14px_34px_rgba(0,0,0,0.45)] overflow-hidden"
    >
      {/* Topo em formato de Pasta Física Manila com separador, fotografia agrafada e carimbo */}
      <div>
        <div className="px-3.5 pt-3.5 pb-1 bg-[#0B0C10]">
          {/* Aba da pasta + região */}
          <div className="flex items-end justify-between gap-2">
            <div className="inline-flex items-center px-3 py-1 rounded-t-md manila-paper-surface border-t border-x border-[#8E6F42]/80 text-[#1F150B] font-mono text-[11px] font-black tracking-wider uppercase shadow-sm">
              {caseItem.caseNumber}
            </div>
            <span
              className={`pb-1 text-[10px] font-mono font-bold tracking-wider uppercase truncate ${
                isAngola ? 'text-emerald-400' : 'text-stone-400'
              }`}
            >
              {regionHeaderLabel}
            </span>
          </div>

          {/* Corpo da pasta manila */}
          <div className="relative manila-paper-surface rounded-b-lg rounded-tr-lg border border-[#8E6F42]/90 p-3 shadow-[inset_0_1px_0_rgba(255,245,220,0.35),0_8px_18px_rgba(0,0,0,0.5)]">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] font-mono font-semibold shadow-sm ${categoryVisual.badgeBg}`}
              >
                <CategoryIcon className="w-3 h-3 shrink-0" />
                <span>{caseItem.category}</span>
              </div>

              <span className="text-[10px] font-courier font-bold text-[#352310]/85 uppercase tracking-wider truncate">
                {caseItem.estimatedDuration}
              </span>
            </div>

            {/* Fotografia de capa presa à pasta com clipe metálico */}
            <div className="relative">
              <div className="relative aspect-[16/10] w-full bg-[#090A0D] border-2 border-[#EFE8D6] shadow-[0_6px_16px_rgba(0,0,0,0.45)] overflow-hidden transform -rotate-[0.6deg] group-hover:rotate-0 transition-transform duration-300">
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
              </div>

              {/* Clipe metálico no canto superior esquerdo */}
              <svg
                aria-hidden="true"
                viewBox="0 0 28 52"
                className="w-5 h-10 absolute -top-3 left-2.5 z-10 text-stone-300 drop-shadow-[0_2px_3px_rgba(0,0,0,0.7)] pointer-events-none"
                fill="none"
              >
                <path
                  d="M9 14V37C9 42.5 13 46.5 18.5 46.5C24 46.5 26 42.5 26 37V11.5C26 5.5 21.5 1.5 15.5 1.5C9.5 1.5 5 5.5 5 11.5V35.5C5 39 7.5 41.5 11 41.5C14.5 41.5 17 39 17 35.5V15"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>

              {/* Carimbo CONFIDENCIAL */}
              <div
                aria-hidden="true"
                className="rubber-stamp-red absolute -bottom-1.5 right-1.5 z-10 px-2.5 py-0.5 bg-[#E7D4B5]/90 font-mono font-black text-[9px] tracking-[0.2em] uppercase -rotate-6 pointer-events-none"
              >
                {stampLabel}
              </div>
            </div>
          </div>
        </div>

        {/* Conteúdo Editorial do Cartão */}
        <div className="px-5 pt-4 pb-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-mono text-stone-400 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{locationLabel}</span>
          </div>

          <h3 className="text-lg sm:text-[1.2rem] font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors leading-snug line-clamp-1">
            {caseItem.title}
          </h3>

          <p className="text-xs sm:text-[13px] text-stone-400 leading-relaxed line-clamp-2 min-h-[2.45rem]">
            {caseItem.shortSummary}
          </p>
        </div>
      </div>

      {/* Rodapé do Cartão: Dificuldade, Duração Prevista, Preço (branco + Kz verde) e Ações */}
      <div className="px-5 pb-5 pt-3 space-y-3.5 border-t border-stone-800/75">
        <div className="flex items-end justify-between gap-2 text-xs">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
              <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                <span>{caseItem.difficulty}</span>
              </span>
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
            <span className="text-lg font-cinzel font-bold text-white tabular-nums whitespace-nowrap">
              {caseItem.priceKz.toLocaleString('pt-AO')}{' '}
              <span className="text-xs font-mono font-bold text-emerald-400">Kz</span>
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
