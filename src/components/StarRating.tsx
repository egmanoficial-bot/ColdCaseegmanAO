import React, { useEffect, useState } from 'react';
import {
  Star,
  Check,
  ShieldCheck,
  AlertTriangle,
  LogOut,
  User as UserIcon
} from 'lucide-react';
import { caseStorage } from '../services/caseStorage';
import { authService } from '../services/authService';
import { VisitorGoogleUser } from '../types/case';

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
 * Secção de avaliação autenticada via Google (1 a 5 estrelas),
 * permitindo 1 avaliação editável por utilizador em cada caso.
 */
export const CaseRatingBox: React.FC<CaseRatingBoxProps> = ({
  caseId,
  caseNumber,
  ratingAverage = 0,
  ratingCount = 0
}) => {
  const [visitorUser, setVisitorUser] = useState<VisitorGoogleUser | null>(() =>
    authService.getVisitorUser()
  );
  const [savedRating, setSavedRating] = useState<number | null>(null);
  const [selectedStars, setSelectedStars] = useState<number>(0);
  const [hoveredStar, setHoveredStar] = useState<number>(0);
  const [isLoadingUserRating, setIsLoadingUserRating] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failedPhoto, setFailedPhoto] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsub = authService.subscribeVisitor((u) => {
      setVisitorUser(u);
      setFailedPhoto(false);
      setErrorMessage(null);
      setSuccessMessage(null);
    });
    return () => {
      unsub();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!visitorUser) {
      setSavedRating(null);
      setSelectedStars(0);
      setIsLoadingUserRating(false);
      return;
    }

    setIsLoadingUserRating(true);
    caseStorage
      .getUserRating(caseId)
      .then((existing) => {
        if (cancelled) return;
        setSavedRating(existing);
        setSelectedStars(existing ?? 0);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingUserRating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [caseId, visitorUser?.uid]);

  const activeStars = hoveredStar || selectedStars;
  const hasRatings = ratingCount > 0 && ratingAverage > 0;
  const isUnchanged = savedRating !== null && selectedStars === savedRating;

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSigningIn(true);
    try {
      const res = await authService.loginVisitorWithGoogle();
      if (!res.success && res.error) {
        setErrorMessage(res.error);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    await authService.logout();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!visitorUser) {
      setErrorMessage('Entre com a sua conta Google para atribuir uma classificação.');
      return;
    }

    if (selectedStars < 1 || selectedStars > 5) {
      setErrorMessage('Seleccione uma classificação entre 1 e 5 estrelas antes de guardar.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const res = await caseStorage.rateCase(caseId, selectedStars);
    if (res.success) {
      const finalStars = res.rating ?? selectedStars;
      setSavedRating(finalStars);
      setSelectedStars(finalStars);
      setHoveredStar(0);
      if (res.noChange) {
        setSuccessMessage(
          `A sua avaliação mantém-se em ${finalStars} ${
            finalStars === 1 ? 'estrela' : 'estrelas'
          }.`
        );
      } else if (res.isUpdate) {
        setSuccessMessage(
          `Avaliação actualizada para ${finalStars} ${
            finalStars === 1 ? 'estrela' : 'estrelas'
          }. A média geral deste caso foi recalculada.`
        );
      } else {
        setSuccessMessage(
          `Avaliação de ${finalStars} ${
            finalStars === 1 ? 'estrela registada' : 'estrelas registadas'
          } com sucesso. A média geral foi actualizada.`
        );
      }
    } else {
      setErrorMessage(
        res.error || 'Não foi possível registar a sua avaliação neste momento.'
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
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-widest text-red-400 font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Avaliação Google Verificada · {caseNumber}</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-cinzel font-bold text-[#F2EFE9]">
            Avaliar este Dossiê Criminal
          </h3>
          <p className="text-sm text-stone-400 leading-relaxed">
            Entre com a sua conta Google para atribuir de 1 a 5 estrelas. Cada utilizador tem direito a uma avaliação por processo, podendo alterar as estrelas posteriormente.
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

      {!visitorUser ? (
        <div className="border border-stone-800 bg-[#0D0D11] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-xs font-mono font-bold text-[#F2EFE9] uppercase tracking-wider">
                Autenticação Google Necessária para Avaliar
              </div>
              <p className="text-xs font-mono text-stone-400 leading-relaxed">
                A mesma sessão Google desbloqueia simultaneamente as avaliações por estrelas e os comentários deste dossiê.
              </p>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3 bg-[#F2EFE9] hover:bg-white disabled:opacity-60 text-[#0A0A0C] font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{isSigningIn ? 'A ligar ao Google...' : 'Entrar com Google para Avaliar'}</span>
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
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="border border-stone-800 bg-[#0D0D11] p-5 sm:p-6 space-y-5"
        >
          {/* Utilizador Autenticado */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800/80 pb-3.5">
            <div className="flex items-center gap-2.5">
              {visitorUser.photoUrl && !failedPhoto ? (
                <img
                  src={visitorUser.photoUrl}
                  alt={visitorUser.name}
                  referrerPolicy="no-referrer"
                  onError={() => setFailedPhoto(true)}
                  className="w-7 h-7 object-cover border border-stone-700"
                />
              ) : (
                <div className="w-7 h-7 bg-stone-900 border border-stone-700 flex items-center justify-center text-stone-400">
                  <UserIcon className="w-4 h-4" />
                </div>
              )}
              <div className="text-xs font-mono">
                <span className="text-[#F2EFE9] font-bold">{visitorUser.name}</span>
                <span className="text-emerald-400 ml-2 text-[10px] uppercase">
                  · Google Verificado
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-[11px] font-mono text-stone-400 hover:text-red-400 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Terminar sessão</span>
            </button>
          </div>

          {/* Selector 1-5 Estrelas */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-wider text-stone-300">
                <span>A Sua Classificação (1 a 5 Estrelas)</span>
                {savedRating !== null && (
                  <span className="px-2 py-0.5 bg-amber-950/50 border border-amber-700/70 text-amber-300 text-[10px] font-bold">
                    Actual: {savedRating} {savedRating === 1 ? 'estrela' : 'estrelas'}
                  </span>
                )}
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
                      disabled={isSubmitting || isLoadingUserRating}
                      onMouseEnter={() => setHoveredStar(star)}
                      onClick={() => {
                        setSelectedStars(star);
                        if (errorMessage) setErrorMessage(null);
                        if (successMessage) setSuccessMessage(null);
                      }}
                      aria-label={`Seleccionar ${star} ${star === 1 ? 'estrela' : 'estrelas'}`}
                      aria-pressed={selectedStars === star}
                      className={`p-2.5 border transition-colors cursor-pointer disabled:opacity-50 ${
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
                {isLoadingUserRating ? (
                  <span className="text-stone-500">A verificar a sua avaliação anterior...</span>
                ) : activeStars > 0 ? (
                  <span className="text-amber-300">{STAR_LABELS[activeStars]}</span>
                ) : (
                  <span className="text-stone-500">
                    Clique nas estrelas para atribuir a sua pontuação
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
              <button
                type="submit"
                disabled={isSubmitting || isLoadingUserRating || selectedStars < 1 || isUnchanged}
                className="px-6 py-3 bg-red-700 hover:bg-red-600 disabled:bg-stone-800 disabled:text-stone-500 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
              >
                {isSubmitting
                  ? 'A Guardar...'
                  : savedRating !== null
                  ? 'Alterar Avaliação'
                  : 'Guardar Avaliação'}
              </button>
              <span className="text-[11px] font-mono text-stone-500">
                {savedRating !== null
                  ? 'Seleccione outro número de estrelas para actualizar o seu voto.'
                  : 'Pode alterar as suas estrelas a qualquer momento.'}
              </span>
            </div>
          </div>

          {successMessage && (
            <div className="p-3.5 border border-emerald-800/80 bg-emerald-950/25 text-xs font-mono text-emerald-200 flex items-start gap-2.5">
              <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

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
