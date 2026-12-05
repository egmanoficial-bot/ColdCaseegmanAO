import React, { useState } from 'react';
import { Star, Check, KeyRound, ShieldCheck, AlertTriangle } from 'lucide-react';
import { caseStorage } from '../services/caseStorage';

interface VisualStarsProps {
  rating: number;
  size?: 'xs' | 'sm' | 'md';
}

export const formatRatingPt = (value: number): string => {
  return value.toFixed(1).replace('.', ',');
};

export const VisualStars: React.FC<VisualStarsProps> = ({ rating, size = 'sm' }) => {
  const rounded = Math.max(0, Math.min(5, Math.round(rating)));
  const iconClass =
    size === 'xs' ? 'w-3 h-3' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <span
      className="inline-flex items-center gap-0.5 shrink-0"
      aria-label={`${formatRatingPt(rating)} de 5 estrelas`}
    >
      {[1, 2, 3, 4, 5].map((idx) => (
        <Star
          key={idx}
          className={`${iconClass} ${
            idx <= rounded ? 'text-amber-400 fill-amber-400' : 'text-stone-700'
          }`}
        />
      ))}
    </span>
  );
};

interface RatingBadgeProps {
  average?: number;
  count?: number;
  compact?: boolean;
}

/**
 * Classificação pública com estrelas visuais, média numérica e contagem total.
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
        className="inline-flex items-center gap-1.5 font-mono tabular-nums text-xs"
        title={
          hasRatings
            ? `Classificação: ${formatRatingPt(average)} de 5 (${count} ${
                count === 1 ? 'avaliação' : 'avaliações'
              })`
            : 'Ainda sem avaliações'
        }
      >
        <VisualStars rating={hasRatings ? average : 0} size="xs" />
        {hasRatings ? (
          <>
            <span className="font-bold text-amber-300">{formatRatingPt(average)}</span>
            <span className="text-stone-400 text-[11px]">({count})</span>
          </>
        ) : (
          <span className="text-stone-500 text-[11px]">Sem avaliações</span>
        )}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 font-mono tabular-nums text-xs">
      <VisualStars rating={hasRatings ? average : 0} size="sm" />
      {hasRatings ? (
        <>
          <span className="font-bold text-amber-300">{formatRatingPt(average)}</span>
          <span className="text-stone-400">
            · {count} {count === 1 ? 'avaliação' : 'avaliações'}
          </span>
        </>
      ) : (
        <span className="text-stone-400">Ainda sem avaliações</span>
      )}
    </span>
  );
};

interface CaseRatingBoxProps {
  caseId: string;
  caseNumber: string;
  ratingAverage?: number;
  ratingCount?: number;
}

const STAR_LABELS: Record<number, string> = {
  1: '1 estrela — Fraco',
  2: '2 estrelas — Razoável',
  3: '3 estrelas — Bom',
  4: '4 estrelas — Muito bom',
  5: '5 estrelas — Memorável'
};

/**
 * Secção de avaliação verificada por código de compra (1 a 5 estrelas),
 * sem necessidade de conta ou login por parte do cliente.
 */
export const CaseRatingBox: React.FC<CaseRatingBoxProps> = ({
  caseId,
  caseNumber,
  ratingAverage = 0,
  ratingCount = 0
}) => {
  const [evaluationCode, setEvaluationCode] = useState('');
  const [selectedStars, setSelectedStars] = useState<number>(0);
  const [hoveredStar, setHoveredStar] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedStars, setSubmittedStars] = useState<number | null>(null);

  const activeStars = hoveredStar || selectedStars;
  const hasRatings = ratingCount > 0 && ratingAverage > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanCode = evaluationCode.trim().toUpperCase();
    if (cleanCode.length < 8) {
      setErrorMessage('Introduza o código de avaliação completo recebido no WhatsApp.');
      return;
    }

    if (selectedStars < 1 || selectedStars > 5) {
      setErrorMessage('Seleccione uma classificação entre 1 e 5 estrelas antes de submeter.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const res = await caseStorage.rateCase(caseId, selectedStars, cleanCode);
    if (res.success) {
      setSubmittedStars(res.rating ?? selectedStars);
      setEvaluationCode('');
      setSelectedStars(0);
      setHoveredStar(0);
    } else {
      setErrorMessage(
        res.error || 'Código inválido, utilizado ou não pertencente a este caso.'
      );
    }

    setIsSubmitting(false);
  };

  return (
    <section
      id="avaliacoes"
      className="border-t border-b border-stone-800 py-8 sm:py-10 space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-widest text-red-400 font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Avaliações Verificadas · {caseNumber}</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-cinzel font-bold text-[#F2EFE9]">
            Avaliar este Dossiê Criminal
          </h3>
          <p className="text-sm text-stone-400 leading-relaxed">
            Sem necessidade de conta ou login. Introduza o código único recebido após a aquisição do processo e atribua de 1 a 5 estrelas.
          </p>
        </div>

        {/* Resumo público de média e total */}
        <div className="flex items-center gap-4 border-l border-stone-800 pl-6 shrink-0">
          <span className="text-4xl font-cinzel font-bold text-amber-300 tabular-nums">
            {hasRatings ? formatRatingPt(ratingAverage) : '0,0'}
          </span>
          <div className="text-xs font-mono text-stone-400 space-y-1">
            <VisualStars rating={hasRatings ? ratingAverage : 0} size="sm" />
            <div className="tabular-nums text-[#F2EFE9]">
              {hasRatings ? (
                <span>
                  de 5,0 · {ratingCount} {ratingCount === 1 ? 'avaliação' : 'avaliações'}
                </span>
              ) : (
                <span className="text-stone-400">Ainda sem avaliações</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {submittedStars !== null ? (
        <div className="border border-emerald-800/80 bg-emerald-950/25 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400 font-bold">
              <Check className="w-4 h-4 shrink-0" />
              <span>Avaliação Submetida com Sucesso</span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <VisualStars rating={submittedStars} size="md" />
              <span className="text-sm font-cinzel font-bold text-[#F2EFE9]">
                {submittedStars} {submittedStars === 1 ? 'estrela registada' : 'estrelas registadas'}
              </span>
            </div>
            <p className="text-xs font-mono text-stone-300 leading-relaxed">
              O seu código foi validado e marcado como utilizado. A média pública deste processo foi actualizada.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setSubmittedStars(null);
              setErrorMessage(null);
            }}
            className="px-4 py-2 border border-stone-700 hover:border-stone-500 bg-[#0D0D11] text-xs font-mono text-stone-300 hover:text-[#F2EFE9] transition-colors cursor-pointer shrink-0"
          >
            Avaliar com outro código
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="border border-stone-800 bg-[#0D0D11] p-5 sm:p-6 space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            {/* Código de Avaliação */}
            <div className="md:col-span-6 space-y-2">
              <label
                htmlFor={`rating-code-${caseId}`}
                className="block text-xs font-mono uppercase tracking-wider text-stone-300"
              >
                Código de Avaliação *
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-amber-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id={`rating-code-${caseId}`}
                  type="text"
                  value={evaluationCode}
                  onChange={(e) => {
                    setEvaluationCode(e.target.value.toUpperCase());
                    if (errorMessage) setErrorMessage(null);
                  }}
                  maxLength={64}
                  autoComplete="off"
                  spellCheck={false}
                  disabled={isSubmitting}
                  placeholder="Ex: CC-0407B-XXXX-XXXX-XXXX"
                  className="w-full bg-[#09090B] border border-stone-700 focus:border-red-600 pl-10 pr-4 py-3 text-xs sm:text-sm font-mono tracking-wider text-amber-200 placeholder-stone-600 focus:outline-none transition-colors uppercase"
                />
              </div>
              <p className="text-[11px] font-mono text-stone-500">
                Válido uma única vez e exclusivo para o processo {caseNumber}.
              </p>
            </div>

            {/* Selector 1-5 Estrelas */}
            <div className="md:col-span-6 space-y-2">
              <div className="text-xs font-mono uppercase tracking-wider text-stone-300">
                Classificação (1 a 5 Estrelas) *
              </div>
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
                      disabled={isSubmitting}
                      onMouseEnter={() => setHoveredStar(star)}
                      onClick={() => {
                        setSelectedStars(star);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      aria-label={`Seleccionar ${star} ${star === 1 ? 'estrela' : 'estrelas'}`}
                      aria-pressed={selectedStars === star}
                      className={`p-2.5 border transition-colors cursor-pointer ${
                        selectedStars === star
                          ? 'border-amber-500 bg-amber-950/40'
                          : 'border-stone-800 bg-[#09090B] hover:border-amber-600'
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

              <div className="text-xs font-mono min-h-[1.1rem]">
                {activeStars > 0 ? (
                  <span className="text-amber-300">{STAR_LABELS[activeStars]}</span>
                ) : (
                  <span className="text-stone-500">
                    Clique nas estrelas para escolher a sua pontuação
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-stone-800/80">
            <div className="text-[11px] font-mono text-stone-500">
              A verificação é feita no servidor por assinatura criptográfica SHA-256.
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-3 bg-red-700 hover:bg-red-600 disabled:bg-stone-800 disabled:text-stone-500 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
            >
              {isSubmitting ? 'A Validar Código...' : 'Submeter Avaliação'}
            </button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 border border-red-900 bg-red-950/35 text-xs font-mono text-red-200 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
        </form>
      )}
    </section>
  );
};
