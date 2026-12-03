import React, { useState } from 'react';
import { Star, Check, Lock } from 'lucide-react';
import { caseStorage } from '../services/caseStorage';

interface RatingBadgeProps {
  average?: number;
  count?: number;
  compact?: boolean;
}

export const formatRatingPt = (value: number): string => {
  return value.toFixed(1).replace('.', ',');
};

/**
 * Classificação pública em texto editorial limpo (ex: 4,5 🌟 (12))
 */
export const RatingBadge: React.FC<RatingBadgeProps> = ({
  average = 0,
  count = 0,
  compact = false
}) => {
  const hasRatings = count > 0 && average > 0;

  if (compact) {
    return (
      <span
        className="inline-flex items-center gap-1 font-mono tabular-nums text-xs text-amber-300"
        title={
          hasRatings
            ? `Classificação: ${formatRatingPt(average)} de 5 (${count} ${count === 1 ? 'voto' : 'votos'})`
            : 'Sem avaliações ainda'
        }
      >
        <span className="font-bold">{hasRatings ? formatRatingPt(average) : '—'}</span>
        <span aria-hidden="true">🌟</span>
        {hasRatings && <span className="text-stone-400 text-[11px]">({count})</span>}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-xs text-amber-300">
      <span className="font-bold">{hasRatings ? formatRatingPt(average) : 'Sem votos'}</span>
      <span aria-hidden="true">🌟</span>
      {hasRatings && (
        <span className="text-stone-400">
          · {count} {count === 1 ? 'avaliação' : 'avaliações'}
        </span>
      )}
    </span>
  );
};

interface CaseRatingBoxProps {
  caseId: string;
  caseNumber: string;
  ratingAverage?: number;
  ratingCount?: number;
  userRating?: number | null;
}

const STAR_LABELS: Record<number, string> = {
  1: '1 estrela — Fraco',
  2: '2 estrelas — Razoável',
  3: '3 estrelas — Bom',
  4: '4 estrelas — Muito bom',
  5: '5 estrelas — Memorável'
};

/**
 * Bloco editorial de classificação por estrelas (1 a 5), voto único sem login obrigatório
 */
export const CaseRatingBox: React.FC<CaseRatingBoxProps> = ({
  caseId,
  caseNumber,
  ratingAverage = 0,
  ratingCount = 0,
  userRating = null
}) => {
  const [hoveredStar, setHoveredStar] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const hasVoted = typeof userRating === 'number' && userRating >= 1 && userRating <= 5;
  const activeStars = hoveredStar || userRating || Math.round(ratingAverage);

  const handleVote = async (stars: number) => {
    if (hasVoted || isSubmitting) return;
    setIsSubmitting(true);
    setFeedback(null);

    const res = await caseStorage.rateCase(caseId, stars);
    if (res.success) {
      setFeedback({
        type: 'success',
        message: `Classificação de ${stars} ${stars === 1 ? 'estrela' : 'estrelas'} registada.`
      });
    } else {
      setFeedback({
        type: 'error',
        message: res.error || 'Não foi possível registar o seu voto.'
      });
    }
    setIsSubmitting(false);
  };

  return (
    <section className="border-t border-b border-stone-800 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="text-xs font-mono uppercase tracking-widest text-stone-400">
            Avaliação da Comunidade · {caseNumber}
          </div>
          <h3 className="text-xl sm:text-2xl font-cinzel font-bold text-[#F2EFE9]">
            Classificar este inquérito
          </h3>
          <p className="text-sm text-stone-400 leading-relaxed">
            Aberto a todos os visitantes sem necessidade de conta. Cada leitor pode registar apenas uma votação de 1 a 5 estrelas.
          </p>
        </div>

        {/* Média geral */}
        <div className="flex items-baseline gap-3 border-l border-stone-800 pl-6 shrink-0">
          <span className="text-4xl font-cinzel font-bold text-amber-300 tabular-nums">
            {ratingCount > 0 ? formatRatingPt(ratingAverage) : '0,0'}
          </span>
          <div className="text-xs font-mono text-stone-400 space-y-0.5">
            <div className="text-[#F2EFE9] font-bold flex items-center gap-1">
              <span>de 5,0</span>
              <span aria-hidden="true">🌟</span>
            </div>
            <div className="tabular-nums">
              {ratingCount} {ratingCount === 1 ? 'voto registado' : 'votos registados'}
            </div>
          </div>
        </div>
      </div>

      {/* Selector de 5 estrelas */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="space-y-2">
          <div
            className="inline-flex items-center gap-1.5"
            onMouseLeave={() => setHoveredStar(0)}
          >
            {[1, 2, 3, 4, 5].map((star) => {
              const filled = star <= activeStars;
              return (
                <button
                  key={star}
                  type="button"
                  disabled={hasVoted || isSubmitting}
                  onMouseEnter={() => !hasVoted && setHoveredStar(star)}
                  onClick={() => handleVote(star)}
                  aria-label={`Classificar com ${star} estrelas`}
                  className={`p-2 border transition-colors ${
                    hasVoted
                      ? 'cursor-default border-stone-800/80 bg-[#111114]'
                      : 'cursor-pointer border-stone-800 bg-[#111114] hover:border-amber-500'
                  }`}
                >
                  <Star
                    className={`w-5 h-5 transition-colors ${
                      filled ? 'text-amber-400 fill-amber-400' : 'text-stone-600'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div className="text-xs font-mono text-stone-400 min-h-[1rem]">
            {hasVoted ? (
              <span className="text-emerald-400 inline-flex items-center gap-1.5">
                <Lock className="w-3 h-3" />
                <span>Voto único registado: {userRating} {userRating === 1 ? 'estrela' : 'estrelas'} 🌟</span>
              </span>
            ) : hoveredStar > 0 ? (
              <span className="text-amber-300">{STAR_LABELS[hoveredStar]}</span>
            ) : (
              <span>Seleccione entre 1 e 5 estrelas para votar</span>
            )}
          </div>
        </div>

        {feedback && (
          <div
            className={`px-4 py-2.5 border text-xs font-mono inline-flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'border-emerald-800 bg-emerald-950/30 text-emerald-300'
                : 'border-red-900 bg-red-950/30 text-red-300'
            }`}
          >
            {feedback.type === 'success' && <Check className="w-3.5 h-3.5 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
        )}
      </div>
    </section>
  );
};
