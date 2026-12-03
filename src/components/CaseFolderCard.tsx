import React from 'react';
import { ColdCaseItem } from '../types/case';
import { ArrowRight, MapPin, CheckCheck, Bookmark } from 'lucide-react';
import { RatingBadge } from './StarRating';
import { SafeImage } from './SafeImage';
import { CaseVisitorMark } from '../services/visitorProgress';

interface CaseFolderCardProps {
  caseItem: ColdCaseItem;
  onSelect: (caseId: string) => void;
  mark?: CaseVisitorMark | null;
  onToggleMark?: (caseId: string, target: CaseVisitorMark) => void;
  stampLabel?: string;
}

function getDifficultyVisual(difficulty: string): {
  level: 1 | 2 | 3;
  textClass: string;
  barClass: string;
} {
  const norm = (difficulty || '').toLowerCase();
  if (norm.includes('fácil') || norm.includes('facil')) {
    return {
      level: 1,
      textClass: 'text-emerald-400',
      barClass: 'bg-emerald-500'
    };
  }
  if (norm.includes('difícil') || norm.includes('dificil') || norm.includes('pericial')) {
    return {
      level: 3,
      textClass: 'text-red-400',
      barClass: 'bg-red-500'
    };
  }
  return {
    level: 2,
    textClass: 'text-amber-300',
    barClass: 'bg-amber-400'
  };
}

/**
 * Cartão em formato de pasta física de processo criminal digitalizado
 * (separador de cartão manila, foto presa por clipe metálico e carimbo confidencial).
 */
export const CaseFolderCard: React.FC<CaseFolderCardProps> = ({
  caseItem,
  onSelect,
  mark = null,
  onToggleMark,
  stampLabel = 'CONFIDENCIAL'
}) => {
  const diff = getDifficultyVisual(caseItem.difficulty);
  const region = caseItem.countryRegion || 'Internacional';
  const isAngola = region.toLowerCase().includes('angola');

  return (
    <article
      onClick={() => onSelect(caseItem.id)}
      className="group cursor-pointer flex flex-col justify-between bg-[#101014] border border-stone-800/90 hover:border-stone-600 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_12px_30px_rgba(0,0,0,0.45)] overflow-hidden"
    >
      {/* Topo: Pasta Física de Arquivo Manila + Foto Presa com Clipe + Carimbo */}
      <div>
        <div className="bg-[#0B0B0E] pt-3.5 px-3 sm:px-4">
          {/* Aba superior da pasta física (File Tab) */}
          <div className="flex items-end justify-between gap-2">
            <div
              className="inline-flex items-center gap-2 bg-[#D3B180] border-t border-l border-r border-[#E7CEAA]/60 px-3 py-1 pr-6 text-[#23170A]"
              style={{ clipPath: 'polygon(0 0, 88% 0, 100% 100%, 0% 100%)' }}
            >
              <span className="font-mono text-[11px] font-bold tracking-wider tabular-nums">
                {caseItem.caseNumber}
              </span>
            </div>

            <span
              className={`text-[10px] font-mono font-bold uppercase tracking-widest pb-1 truncate ${
                isAngola ? 'text-emerald-400' : 'text-stone-400'
              }`}
            >
              {isAngola ? 'Edição Nacional · Angola' : `Edição · ${region}`}
            </span>
          </div>

          {/* Corpo da pasta manila */}
          <div className="relative manila-paper-surface border-t border-x border-[#E5CA9F]/55 px-3.5 pt-4 pb-5">
            {/* Vinco superior discreto da dobra da pasta */}
            <div className="absolute inset-x-0 top-0 h-px bg-black/15 pointer-events-none" />

            {/* Clipe metálico prendendo a fotografia ao topo da pasta */}
            <svg
              aria-hidden="true"
              viewBox="0 0 28 52"
              className="w-6 h-11 absolute -top-2.5 left-9 z-30 drop-shadow-[0_3px_4px_rgba(0,0,0,0.65)] pointer-events-none select-none"
              fill="none"
            >
              <path
                d="M9 12V36C9 41.5 19 41.5 19 36V10C19 5.5 10.5 5.5 10.5 10V32C10.5 34.8 16.5 34.8 16.5 32V15"
                stroke="#D4D4D8"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M9 12V36C9 41.5 19 41.5 19 36V10C19 5.5 10.5 5.5 10.5 10V32C10.5 34.8 16.5 34.8 16.5 32V15"
                stroke="#52525B"
                strokeWidth="0.7"
                strokeLinecap="round"
              />
            </svg>

            {/* Etiqueta dactilografada no canto direito da pasta */}
            <div className="hidden sm:block absolute top-2.5 right-3 text-right font-mono text-[9px] leading-tight text-[#3B2611]/80 uppercase tracking-wider select-none pointer-events-none">
              <div>{caseItem.category}</div>
              <div>{caseItem.estimatedDuration}</div>
            </div>

            {/* Fotografia do local do crime levemente inclinada e presa no dossiê */}
            <div className="relative z-10 w-[82%] sm:w-[76%] aspect-[16/10] bg-[#EAE3D5] p-1 shadow-[0_10px_22px_rgba(0,0,0,0.62)] -rotate-2 group-hover:-rotate-1 transition-transform duration-300">
              <div className="w-full h-full bg-[#0A0A0C] overflow-hidden">
                {caseItem.coverImage ? (
                  <SafeImage
                    src={caseItem.coverImage}
                    alt={caseItem.title}
                    fallbackLabel={caseItem.caseNumber}
                    className="w-full h-full object-cover contrast-105 group-hover:scale-[1.03] transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center">
                    <span className="text-xs font-mono font-bold text-red-400">
                      {caseItem.caseNumber}
                    </span>
                    <span className="text-[10px] font-mono text-stone-500 uppercase mt-1">
                      Arquivo Visual
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Carimbo vermelho CONFIDENCIAL */}
            <div
              aria-hidden="true"
              className="rubber-stamp-red absolute bottom-3 right-3 z-20 px-2.5 py-0.5 bg-[#CEAC7A]/45 backdrop-blur-[0.5px] font-mono font-black text-[10px] sm:text-[11px] tracking-[0.2em] uppercase -rotate-12 pointer-events-none select-none"
            >
              {stampLabel}
            </div>
          </div>
        </div>

        {/* Sombra da lombada/separação entre o miolo manila e a capa escura */}
        <div className="h-2.5 bg-gradient-to-b from-black/75 to-[#121216] border-t border-stone-900 relative z-20" />

        {/* Corpo do Dossiê: Dados editoriais limpos */}
        <div className="bg-[#121216] px-4 sm:px-5 pt-2 pb-4 space-y-2.5">
          {/* Localização limpa */}
          <div className="flex items-center gap-1.5 text-xs font-mono text-stone-300 min-w-0">
            <MapPin
              className={`w-3.5 h-3.5 shrink-0 ${
                isAngola ? 'text-emerald-400' : 'text-red-500'
              }`}
            />
            <span className="truncate">{caseItem.location}</span>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
              {caseItem.category} · {caseItem.estimatedDuration}
            </div>
            <h3 className="text-lg sm:text-xl font-cinzel font-bold text-[#F2EFE9] group-hover:text-red-400 transition-colors leading-snug line-clamp-2">
              {caseItem.title}
            </h3>
          </div>

          <p className="text-xs sm:text-[13px] text-stone-300/90 leading-relaxed line-clamp-2">
            {caseItem.shortSummary}
          </p>
        </div>
      </div>

      {/* Base da Pasta: Dificuldade, Avaliação, Preço, CTA e Diário Pessoal */}
      <div className="bg-[#0C0C10] border-t border-stone-800/90 px-4 sm:px-5 py-3.5 space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            {/* Indicador visual de dificuldade */}
            <div className="inline-flex items-center gap-2 font-mono text-xs">
              <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                <span
                  className={`w-1 h-1.5 ${diff.level >= 1 ? diff.barClass : 'bg-stone-700'}`}
                />
                <span
                  className={`w-1 h-2.5 ${diff.level >= 2 ? diff.barClass : 'bg-stone-700'}`}
                />
                <span
                  className={`w-1 h-3 ${diff.level >= 3 ? diff.barClass : 'bg-stone-700'}`}
                />
              </span>
              <span className={`font-bold ${diff.textClass}`}>{caseItem.difficulty}</span>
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
            <div className="font-mono text-lg font-bold text-[#F2EFE9] tabular-nums leading-none">
              {caseItem.priceKz.toLocaleString('pt-AO')}{' '}
              <span className="text-xs text-emerald-400 font-bold">Kz</span>
            </div>
            {isAngola && (
              <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider">
                Tarifa Nacional
              </span>
            )}
          </div>
        </div>

        {/* Botão de Abertura do Processo */}
        <div className="w-full py-2.5 px-3 bg-[#191920] group-hover:bg-red-700 border border-stone-700/90 group-hover:border-red-600 text-xs font-mono font-bold uppercase tracking-wider text-[#F2EFE9] flex items-center justify-center gap-2 transition-colors">
          <span>Consultar Processo</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </div>

        {/* Diário Pessoal (Opcional — sem exigir conta) */}
        {onToggleMark && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-2 pt-2 border-t border-stone-800/70"
          >
            <button
              onClick={() => onToggleMark(caseItem.id, 'played')}
              type="button"
              aria-pressed={mark === 'played'}
              className={`flex-1 py-1.5 px-2 border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mark === 'played'
                  ? 'border-emerald-600 bg-emerald-950/60 text-emerald-200 font-bold'
                  : 'border-stone-800 bg-[#111114] text-stone-400 hover:text-stone-100 hover:border-stone-600'
              }`}
            >
              <CheckCheck className="w-3 h-3 shrink-0" />
              <span>Já Jogado</span>
            </button>
            <button
              onClick={() => onToggleMark(caseItem.id, 'wishlist')}
              type="button"
              aria-pressed={mark === 'wishlist'}
              className={`flex-1 py-1.5 px-2 border text-[11px] font-mono inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                mark === 'wishlist'
                  ? 'border-amber-600 bg-amber-950/60 text-amber-200 font-bold'
                  : 'border-stone-800 bg-[#111114] text-stone-400 hover:text-stone-100 hover:border-stone-600'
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
