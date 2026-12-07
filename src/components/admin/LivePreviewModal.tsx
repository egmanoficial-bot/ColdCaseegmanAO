import React from 'react';
import { ColdCaseItem } from '../../types/case';
import { X, Eye, ShieldAlert, MessageSquare, MapPin } from 'lucide-react';
import { RatingBadge } from '../StarRating';
import { SafeImage } from '../SafeImage';
import { CategoryBadge, DifficultyPlate } from '../DossierMetaPlates';

interface LivePreviewModalProps {
  caseItem: ColdCaseItem;
  isOpen: boolean;
  onClose: () => void;
  onPublishDirectly?: () => void;
}

export const LivePreviewModal: React.FC<LivePreviewModalProps> = ({
  caseItem,
  isOpen,
  onClose,
  onPublishDirectly
}) => {
  if (!isOpen) return null;

  const isAngola = (caseItem.countryRegion || '').toLowerCase().includes('angola');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/90 backdrop-blur-sm">
      <div className="relative w-full max-w-5xl bg-[#0A0A0C] border border-amber-700/70 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Preview Banner */}
        <div className="bg-amber-950/50 border-b border-amber-800/70 px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-mono text-amber-300 font-bold">
            <Eye className="w-4 h-4 text-amber-400" />
            <span>MODO DE PRÉ-VISUALIZAÇÃO · COMO OS CLIENTES VERÃO ESTE CASO</span>
          </div>

          <div className="flex items-center gap-3">
            {caseItem.status !== 'PUBLICADO' && onPublishDirectly && (
              <button
                onClick={onPublishDirectly}
                type="button"
                className="px-3 py-1 bg-emerald-700 hover:bg-emerald-600 text-white font-mono text-xs font-bold cursor-pointer"
              >
                Aprovar & Publicar
              </button>
            )}

            <button
              onClick={onClose}
              type="button"
              aria-label="Fechar pré-visualização"
              className="p-1 text-stone-400 hover:text-white hover:bg-stone-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Preview Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-8">
          <div className="bg-[#111114] border border-stone-800 grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-5 relative min-h-[280px] bg-black border-b lg:border-b-0 lg:border-r border-stone-800 flex items-center justify-center">
              {caseItem.coverImage ? (
                <SafeImage
                  src={caseItem.coverImage}
                  alt={caseItem.title}
                  fallbackLabel={caseItem.caseNumber}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs font-mono text-stone-500 uppercase">{caseItem.caseNumber} · Sem Capa</span>
              )}
            </div>

            <div className="lg:col-span-7 p-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-stone-400">
                  <span className="text-red-400 font-bold">{caseItem.caseNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span className={isAngola ? 'text-emerald-400 font-bold' : 'text-stone-300'}>
                    {caseItem.countryRegion || 'Internacional'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <CategoryBadge category={caseItem.category} size="xs" />
                  <span aria-hidden="true">·</span>
                  <span className="text-stone-300">[{caseItem.status}]</span>
                </div>

                <h2 className="text-2xl font-cinzel font-bold text-[#F2EFE9]">
                  {caseItem.title}
                </h2>

                <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-stone-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-red-500" />
                    <span>{caseItem.location}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <RatingBadge average={caseItem.ratingAverage} count={caseItem.ratingCount} compact />
                </div>

                <p className="text-xs font-mono text-stone-400">
                  {caseItem.subtitle}
                </p>

                <div className="grid grid-cols-3 gap-2 py-3 border-y border-stone-800 text-[11px] font-mono">
                  <div>
                    <span className="text-stone-500 block mb-1">DIFICULDADE</span>
                    <DifficultyPlate difficulty={caseItem.difficulty} size="xs" showLevelBars />
                  </div>
                  <div>
                    <span className="text-stone-500 block">DURAÇÃO</span>
                    <span className="text-[#F2EFE9] font-bold tabular-nums">{caseItem.estimatedDuration}</span>
                  </div>
                  <div>
                    <span className="text-stone-500 block">PARTICIPANTES</span>
                    <span className="text-[#F2EFE9] font-bold">{caseItem.playerCount}</span>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                  {caseItem.shortSummary}
                </p>
              </div>

              <div className="pt-4 border-t border-stone-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[9px] font-mono text-stone-500 uppercase block">VALOR PÚBLICO</span>
                  <div className="text-2xl font-bold font-mono text-[#F2EFE9] tabular-nums">
                    {caseItem.priceKz.toLocaleString('pt-AO')} <span className="text-xs text-emerald-400">Kz</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 px-4 py-2.5 bg-red-700 text-white font-mono text-xs font-bold uppercase tracking-wider">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Solicitar Dossiê no WhatsApp</span>
                </div>
              </div>
            </div>
          </div>

          <div className="p-5 bg-[#111114] border border-stone-800 space-y-2">
            <h3 className="text-sm font-mono font-bold text-red-400 uppercase">
              Ficha da Vítima: {caseItem.victim.name} ({caseItem.victim.age} anos)
            </h3>
            <p className="text-xs text-stone-400 font-mono">
              Profissão: {caseItem.victim.occupation}
            </p>
            <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
              {caseItem.victim.biography}
            </p>
          </div>

          <div className="p-4 bg-[#111114] border border-stone-800 text-xs font-mono text-stone-400 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
            <span>Nota de Segurança: O PDF confidencial e a solução do cofre estão protegidos e não são exibidos na versão pública.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
