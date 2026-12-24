import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  FolderOpen,
  Lock,
  RotateCcw,
  ShieldCheck,
  Unlock,
  X,
  XCircle,
  ZoomIn
} from 'lucide-react';
import {
  CaseGameConfig,
  GameImageAsset,
  GameStep,
  GameSuspectEntry
} from '../../types/game';
import { caseGameStorage } from '../../services/caseGameStorage';
import { SafeImage } from '../SafeImage';

interface InteractiveCaseGameProps {
  game: CaseGameConfig;
  onClose: () => void;
  /** Preview mode ignores blocking lock on restart confirm and shows subtle admin badge */
  isAdminPreview?: boolean;
}

function renderMultilineText(text: string, className?: string) {
  const lines = text.split('\n');
  return (
    <div className={className}>
      {lines.map((line, i) => (
        <p key={i} className={i > 0 ? 'mt-2' : undefined}>
          {line}
        </p>
      ))}
    </div>
  );
}

export const InteractiveCaseGame: React.FC<InteractiveCaseGameProps> = ({
  game,
  onClose,
  isAdminPreview = false
}) => {
  const orderedSteps = useMemo(
    () => [...game.steps].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [game.steps]
  );

  const initialProgress = useMemo(
    () => caseGameStorage.loadPlayerProgress(game.caseId),
    [game.caseId]
  );

  const clampStep = (idx: number) =>
    Math.max(0, Math.min(Math.max(0, orderedSteps.length - 1), idx));

  const [currentStepIndex, setCurrentStepIndex] = useState<number>(() =>
    clampStep(initialProgress.currentStepIndex)
  );
  const [highestUnlockedStepIndex, setHighestUnlockedStepIndex] = useState<number>(() =>
    clampStep(Math.max(initialProgress.highestUnlockedStepIndex, initialProgress.currentStepIndex))
  );
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>(
    initialProgress.quizAnswers || {}
  );
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(
    Boolean(initialProgress.quizSubmitted)
  );
  const [notes, setNotes] = useState<string>(initialProgress.notes || '');

  const [drawerMode, setDrawerMode] = useState<'none' | 'dossier' | 'notes'>('none');
  const [selectedSuspectId, setSelectedSuspectId] = useState<string>(
    game.suspects[0]?.id || ''
  );
  const [zoomedImage, setZoomedImage] = useState<GameImageAsset | null>(null);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [quizValidationMsg, setQuizValidationMsg] = useState<string | null>(null);

  // Smooth skippable typewriter for the mascot's spoken message
  const activeStep: GameStep | undefined = orderedSteps[currentStepIndex];
  const fullSpeech = activeStep?.mascotSpeech || '';
  const [typedLength, setTypedLength] = useState<number>(fullSpeech.length);
  const stageScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTypedLength(0);
    if (!fullSpeech) return;
    let current = 0;
    const stepSize = Math.max(2, Math.ceil(fullSpeech.length / 95));
    const timer = window.setInterval(() => {
      current = Math.min(fullSpeech.length, current + stepSize);
      setTypedLength(current);
      if (current >= fullSpeech.length) {
        window.clearInterval(timer);
      }
    }, 18);
    return () => window.clearInterval(timer);
  }, [activeStep?.id, fullSpeech]);

  const isTyping = typedLength < fullSpeech.length;
  const visibleSpeech = isTyping ? fullSpeech.slice(0, typedLength) : fullSpeech;

  // Persist player progress locally
  useEffect(() => {
    if (isAdminPreview) return;
    caseGameStorage.savePlayerProgress(game.caseId, {
      currentStepIndex,
      highestUnlockedStepIndex,
      quizAnswers,
      quizSubmitted,
      notes,
      updatedAt: new Date().toISOString()
    });
  }, [
    game.caseId,
    currentStepIndex,
    highestUnlockedStepIndex,
    quizAnswers,
    quizSubmitted,
    notes,
    isAdminPreview
  ]);

  // Lock body scroll while game overlay is open + Escape key handling
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomedImage) {
          setZoomedImage(null);
        } else if (drawerMode !== 'none') {
          setDrawerMode('none');
        } else if (confirmRestart) {
          setConfirmRestart(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [zoomedImage, drawerMode, confirmRestart, onClose]);

  useEffect(() => {
    if (stageScrollRef.current) {
      stageScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [currentStepIndex]);

  const solutionStepIndex = useMemo(
    () => orderedSteps.findIndex((s) => s.kind === 'solution'),
    [orderedSteps]
  );

  const quizStepIndex = useMemo(
    () => orderedSteps.findIndex((s) => s.kind === 'quiz'),
    [orderedSteps]
  );

  const selectedSuspect: GameSuspectEntry | undefined = useMemo(
    () => game.suspects.find((s) => s.id === selectedSuspectId) || game.suspects[0],
    [game.suspects, selectedSuspectId]
  );

  const allQuestionsAnswered = useMemo(
    () =>
      game.questions.length > 0 &&
      game.questions.every((q) => Boolean(quizAnswers[q.id])),
    [game.questions, quizAnswers]
  );

  const quizScore = useMemo(() => {
    return game.questions.reduce((acc, q) => {
      return acc + (quizAnswers[q.id] === q.correctOptionId ? 1 : 0);
    }, 0);
  }, [game.questions, quizAnswers]);

  const matchedScoreBand = useMemo(() => {
    return (
      game.solution.scoreBands.find((b) => quizScore >= b.min && quizScore <= b.max) ||
      game.solution.scoreBands[game.solution.scoreBands.length - 1]
    );
  }, [game.solution.scoreBands, quizScore]);

  const goToStep = (targetIdx: number) => {
    const safe = clampStep(targetIdx);
    // Strictly keep solution sealed until quiz is submitted
    if (
      solutionStepIndex !== -1 &&
      safe >= solutionStepIndex &&
      !quizSubmitted &&
      quizStepIndex !== -1
    ) {
      setQuizValidationMsg(
        'Para quebrar o selo do Envelope A10, responda e confirme primeiro as 6 perguntas no Doc. A9.'
      );
      setCurrentStepIndex(quizStepIndex);
      return;
    }
    setQuizValidationMsg(null);
    setCurrentStepIndex(safe);
    setHighestUnlockedStepIndex((prev) => Math.max(prev, safe));
    setDrawerMode('none');
  };

  const handleNext = () => {
    if (!activeStep) return;
    if (activeStep.kind === 'quiz' && !quizSubmitted) {
      setQuizValidationMsg(
        'Selecione a sua resposta em todas as 6 perguntas e clique em "Quebrar Selo e Ver Solução".'
      );
      return;
    }
    if (currentStepIndex < orderedSteps.length - 1) {
      goToStep(currentStepIndex + 1);
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
      setQuizValidationMsg(null);
      setCurrentStepIndex(currentStepIndex - 1);
    }
  };

  const handleSubmitQuiz = () => {
    if (!allQuestionsAnswered) {
      const remaining = game.questions.filter((q) => !quizAnswers[q.id]).length;
      setQuizValidationMsg(
        `Faltam ${remaining} ${remaining === 1 ? 'pergunta' : 'perguntas'} para completar as suas deduções.`
      );
      return;
    }
    setQuizValidationMsg(null);
    setQuizSubmitted(true);
    if (solutionStepIndex !== -1) {
      setHighestUnlockedStepIndex((prev) => Math.max(prev, solutionStepIndex));
      setCurrentStepIndex(solutionStepIndex);
    }
  };

  const handleRestart = () => {
    if (!isAdminPreview) {
      caseGameStorage.clearPlayerProgress(game.caseId);
    }
    setCurrentStepIndex(0);
    setHighestUnlockedStepIndex(0);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setNotes('');
    setQuizValidationMsg(null);
    setConfirmRestart(false);
    setDrawerMode('none');
  };

  if (!activeStep) {
    return null;
  }

  const progressPct =
    orderedSteps.length > 1
      ? Math.round(((currentStepIndex + 1) / orderedSteps.length) * 100)
      : 100;

  const isCreamPaper = activeStep.paperStyle === 'cream';
  const isCctv = activeStep.kind === 'cctv' || activeStep.paperStyle === 'cctv';
  const isSealed = activeStep.kind === 'solution' || activeStep.kind === 'quiz';

  const renderImageCard = (img: GameImageAsset, darkFrame = false, large = false) => (
    <figure
      key={img.id}
      className={`group border ${
        darkFrame
          ? 'border-stone-700/90 bg-[#0A0A0D]'
          : 'border-[#C9BEA8] bg-[#FAF6ED]'
      } p-2.5 sm:p-3 rounded-[2px] shadow-sm`}
    >
      <button
        type="button"
        onClick={() => setZoomedImage(img)}
        className="relative block w-full overflow-hidden bg-black cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
      >
        <div className={large ? 'aspect-[16/10] w-full' : 'aspect-[4/3] w-full'}>
          <SafeImage
            src={img.url}
            alt={img.label}
            fallbackLabel={img.label}
            style={img.objectPosition ? { objectPosition: img.objectPosition } : undefined}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </div>
        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-[2px] bg-[#0B0B0D]/85 border border-stone-700 text-[10px] font-mono uppercase tracking-wider text-[#F2EFE9]">
          <ZoomIn className="w-3 h-3" />
          Ampliar
        </span>
      </button>
      <figcaption className="mt-2.5 space-y-0.5">
        <div
          className={`text-[10px] font-mono font-bold uppercase tracking-wider ${
            darkFrame ? 'text-[#C4A46B]' : 'text-[#8B1E1E]'
          }`}
        >
          {img.label}
        </div>
        {img.caption && (
          <p
            className={`text-xs leading-snug ${
              darkFrame ? 'text-stone-400' : 'text-[#4A443C]'
            }`}
          >
            {img.caption}
          </p>
        )}
      </figcaption>
    </figure>
  );

  const renderDocumentBody = () => {
    // Specialized: Suspects (Lineup + Interactive Cards A-E + Lie Map)
    if (activeStep.kind === 'suspects') {
      const lineupImg = activeStep.images[0] || {
        id: 'lineup-fallback',
        url: game.lineupImageUrl,
        label: 'Quadro de Identificação (A a E)',
        caption: 'Retratos de arquivo em escala: A (Beatriz), B (Caio), C (Daniele), D (Ernesto), E (Felipe).'
      };

      return (
        <div className="space-y-6">
          {/* Quadro de Identificação */}
          {lineupImg.url && renderImageCard(lineupImg, true, true)}

          {/* Selectable Suspect Tabs A-E */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-stone-800 pb-2">
              <h3 className="font-cinzel text-sm sm:text-base font-bold text-[#F2EFE9] tracking-wide">
                Fichas Individuais dos Suspeitos
              </h3>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#C4A46B]">
                Selecione para inspecionar
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {game.suspects.map((s) => {
                const isActive = selectedSuspect?.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSuspectId(s.id)}
                    className={`px-3 py-2.5 rounded-[2px] border text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#1D1515] border-[#991B1B] text-[#F2EFE9]'
                        : 'bg-[#0E0E12] border-stone-800 text-stone-400 hover:border-stone-600 hover:text-stone-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-[10px] font-mono font-black px-1.5 py-0.5 rounded-[2px] ${
                          isActive ? 'bg-[#991B1B] text-white' : 'bg-stone-800 text-stone-300'
                        }`}
                      >
                        {s.code}
                      </span>
                      <span className="text-[10px] font-mono text-stone-500 truncate">
                        {s.role.replace(/^A |^O /, '')}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs font-bold truncate">{s.name.split(' ')[0]}</div>
                  </button>
                );
              })}
            </div>

            {/* Active Suspect Dossier Card */}
            {selectedSuspect && (
              <div className="rounded-[2px] border border-[#C9BEA8] bg-[#F0ECE3] text-[#1A1816] p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row gap-5 items-start">
                  {selectedSuspect.photoUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setZoomedImage({
                          id: `susp-photo-${selectedSuspect.id}`,
                          url: selectedSuspect.photoUrl || '',
                          label: `Suspeito ${selectedSuspect.code} — ${selectedSuspect.name}`,
                          caption: `${selectedSuspect.role} · ${selectedSuspect.ageLabel}`
                        })
                      }
                      className="w-24 h-28 sm:w-28 sm:h-32 shrink-0 border border-[#B5A992] bg-[#FAF6ED] p-1 rounded-[2px] cursor-zoom-in"
                    >
                      <SafeImage
                        src={selectedSuspect.photoUrl}
                        alt={selectedSuspect.name}
                        fallbackLabel={selectedSuspect.code}
                        className="w-full h-full object-cover grayscale contrast-125"
                      />
                    </button>
                  ) : (
                    <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-[2px] border-2 border-[#8B1E1E] bg-[#E5DECF] flex flex-col items-center justify-center">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#6E6557]">
                        Suspeito
                      </span>
                      <span className="font-cinzel text-3xl font-black text-[#8B1E1E] leading-none">
                        {selectedSuspect.code}
                      </span>
                    </div>
                  )}

                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#8B1E1E] font-bold">
                      <span>Suspeito {selectedSuspect.code}</span>
                      <span>·</span>
                      <span>{selectedSuspect.ageLabel}</span>
                      <span>·</span>
                      <span className="text-[#4A443C]">{selectedSuspect.role}</span>
                    </div>
                    <h4 className="font-cinzel text-xl sm:text-2xl font-black text-[#1A1816]">
                      {selectedSuspect.name}
                    </h4>
                    <p className="text-sm leading-relaxed text-[#2F2A24]">
                      {selectedSuspect.description}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#CFC5B1] text-sm">
                  <div className="space-y-1">
                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8B1E1E]">
                      Interesse / Motivo Aparente
                    </div>
                    <p className="text-[#2B2620] leading-relaxed">
                      {selectedSuspect.apparentMotive}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#5C5346]">
                      Álibi Declarado
                    </div>
                    <p className="text-[#2B2620] leading-relaxed">{selectedSuspect.alibi}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Mapa das Mentiras */}
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-cinzel text-sm sm:text-base font-bold text-[#F2EFE9]">
                Mapa das Mentiras — Resumo da Unidade
              </h3>
              <span className="text-[10px] font-mono text-stone-500 uppercase">
                Comparação Inicial
              </span>
            </div>
            <div className="overflow-x-auto border border-stone-800 rounded-[2px]">
              <table className="w-full text-left text-xs font-mono border-collapse min-w-[540px]">
                <thead className="bg-[#141419] text-[#C4A46B] uppercase text-[10px] tracking-wider border-b border-stone-800">
                  <tr>
                    <th className="px-3.5 py-2.5">Suspeito</th>
                    <th className="px-3.5 py-2.5">O que afirma</th>
                    <th className="px-3.5 py-2.5">O que os documentos mostram</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/80 bg-[#0E0E12]">
                  {game.suspects.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => setSelectedSuspectId(s.id)}
                      className={`cursor-pointer transition-colors ${
                        selectedSuspect?.id === s.id
                          ? 'bg-[#1B1414]'
                          : 'hover:bg-[#14141A]'
                      }`}
                    >
                      <td className="px-3.5 py-3 font-bold text-[#F2EFE9] whitespace-nowrap">
                        {s.code} — {s.name.split(' ')[0]}
                      </td>
                      <td className="px-3.5 py-3 text-stone-300 italic">{s.lieClaim}</td>
                      <td className="px-3.5 py-3 text-stone-300">{s.documentFact}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {activeStep.footerNote && (
            <div className="border-l-2 border-[#991B1B] bg-[#141010] px-4 py-3 text-xs font-mono text-stone-300 leading-relaxed">
              {activeStep.footerNote}
            </div>
          )}
        </div>
      );
    }

    // Specialized: Quiz (Doc. A9)
    if (activeStep.kind === 'quiz') {
      const answeredCount = game.questions.filter((q) => Boolean(quizAnswers[q.id])).length;

      return (
        <div className="space-y-6">
          {activeStep.images.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center bg-[#0F0E12] border border-stone-800 p-4 rounded-[2px]">
              <div className="md:col-span-1">
                {renderImageCard(activeStep.images[0], true, false)}
              </div>
              <div className="md:col-span-2 space-y-2.5">
                <span className="inline-block px-2 py-0.5 rounded-[2px] border border-[#991B1B] bg-[#991B1B]/15 text-[10px] font-mono font-bold uppercase tracking-widest text-red-400">
                  Envelope Selado · Parte 1
                </span>
                <h3 className="font-cinzel text-lg sm:text-xl font-bold text-[#F2EFE9]">
                  Comprometa-se com a sua dedução final
                </h3>
                <p className="text-sm text-stone-300 leading-relaxed">
                  {activeStep.bodyParagraphs[0]}
                </p>
                <div className="pt-1 text-xs font-mono text-[#C4A46B]">
                  Respondidas: <strong className="text-[#F2EFE9]">{answeredCount}</strong> de{' '}
                  <strong className="text-[#F2EFE9]">{game.questions.length}</strong>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-5">
            {game.questions.map((q) => {
              const selectedOpt = quizAnswers[q.id];
              return (
                <div
                  key={q.id}
                  className="rounded-[2px] border border-[#CFC5B1] bg-[#F0ECE3] text-[#1A1816] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <span className="shrink-0 w-7 h-7 rounded-[2px] bg-[#8B1E1E] text-white font-mono text-xs font-bold flex items-center justify-center">
                      {q.number}
                    </span>
                    <h4 className="font-cinzel text-sm sm:text-base font-bold leading-snug pt-0.5">
                      {q.question}
                    </h4>
                  </div>

                  <div className="space-y-2 pl-0 sm:pl-10">
                    {q.options.map((opt) => {
                      const active = selectedOpt === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setQuizValidationMsg(null);
                            setQuizAnswers((prev) => ({ ...prev, [q.id]: opt.id }));
                          }}
                          className={`w-full text-left px-3.5 py-2.5 rounded-[2px] border text-sm transition-colors flex items-start gap-2.5 cursor-pointer ${
                            active
                              ? 'bg-[#221A18] border-[#8B1E1E] text-[#F5F1E8] font-medium'
                              : 'bg-[#FAF6ED] border-[#C9BEA8] text-[#2A251F] hover:border-[#8B1E1E]/60'
                          }`}
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                              active ? 'border-red-400 bg-[#991B1B]' : 'border-[#8C816E]'
                            }`}
                          >
                            {active && <Check className="w-2.5 h-2.5 text-white" />}
                          </span>
                          <span className="leading-snug">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {quizValidationMsg && (
            <div className="border border-red-800 bg-red-950/60 px-4 py-3 rounded-[2px] text-xs font-mono text-red-200">
              {quizValidationMsg}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-stone-800">
            <p className="text-xs font-mono text-stone-400">
              {quizSubmitted
                ? 'Selo já quebrado. Pode rever a solução oficial ou alterar respostas e recalcular.'
                : 'Pode rever pistas anteriores no botão "Dossiê" antes de confirmar.'}
            </p>
            <button
              type="button"
              onClick={handleSubmitQuiz}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-[2px] bg-[#991B1B] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
            >
              <Unlock className="w-4 h-4" />
              <span>
                {quizSubmitted
                  ? 'Atualizar & Abrir Solução'
                  : 'Quebrar Selo e Ver Solução'}
              </span>
            </button>
          </div>
        </div>
      );
    }

    // Specialized: Solution (Doc. A10)
    if (activeStep.kind === 'solution') {
      const { solution } = game;
      return (
        <div className="space-y-6">
          {/* Header Verdict Card */}
          <div className="rounded-[2px] border-2 border-[#991B1B] bg-[#141010] p-5 sm:p-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#991B1B] text-white text-[10px] font-mono font-bold uppercase tracking-widest">
                <ShieldCheck className="w-3.5 h-3.5" />
                Selo 000B Quebrado · Encerramento Oficial
              </span>
              <span className="font-mono text-xs text-[#C4A46B] tabular-nums">
                Pontuação: <strong className="text-[#F2EFE9] text-sm">{quizScore}/{game.questions.length}</strong>
              </span>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-mono uppercase tracking-wider text-stone-400">
                Autora do Homicídio Confirmada
              </div>
              <h3 className="font-cinzel text-2xl sm:text-4xl font-black text-[#F2EFE9]">
                {solution.culpritName}
              </h3>
              <p className="text-xs font-mono text-[#C4A46B]">{solution.culpritRole}</p>
            </div>

            {matchedScoreBand && (
              <div className="border-t border-stone-800 pt-4 space-y-1">
                <div className="font-cinzel text-base font-bold text-amber-300">
                  {matchedScoreBand.title}
                </div>
                <p className="text-sm text-stone-300 leading-relaxed">
                  {matchedScoreBand.message}
                </p>
              </div>
            )}
          </div>

          {/* Official Report Paper */}
          <div className="rounded-[2px] border border-[#C9BEA8] bg-[#F0ECE3] text-[#1A1816] p-5 sm:p-7 space-y-5">
            <div className="space-y-1.5 border-b border-[#CFC5B1] pb-3">
              <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#8B1E1E]">
                Relatório Oficial de Solução — {game.caseNumber}
              </div>
              <p className="text-sm leading-relaxed text-[#26211B]">{solution.summary}</p>
            </div>

            <div className="space-y-4 text-sm leading-relaxed text-[#26211B]">
              <div>
                <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#8B1E1E] mb-1">
                  Como Aconteceu
                </h4>
                <p>{solution.howItHappened}</p>
              </div>
              <div>
                <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#8B1E1E] mb-1">
                  O Verdadeiro Motivo
                </h4>
                <p>{solution.motive}</p>
              </div>
              <div>
                <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#8B1E1E] mb-1">
                  As Mentiras de Quem Não Matou
                </h4>
                <p>{solution.nonCulpritLies}</p>
              </div>
              <div className="pt-3 border-t border-[#CFC5B1] italic font-serif text-[#3D352B]">
                "{solution.closingMessage}"
              </div>
            </div>
          </div>

          {/* Per-question review */}
          <div className="space-y-3">
            <h4 className="font-cinzel text-base font-bold text-[#F2EFE9]">
              Conferência das Suas Respostas (Doc. A9)
            </h4>
            <div className="space-y-3">
              {game.questions.map((q) => {
                const chosenId = quizAnswers[q.id];
                const isCorrect = chosenId === q.correctOptionId;
                const chosenOpt = q.options.find((o) => o.id === chosenId);
                const correctOpt = q.options.find((o) => o.id === q.correctOptionId);

                return (
                  <div
                    key={q.id}
                    className={`rounded-[2px] border p-4 space-y-1.5 text-xs ${
                      isCorrect
                        ? 'border-emerald-800/80 bg-emerald-950/25'
                        : 'border-red-900/80 bg-red-950/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-bold text-[#F2EFE9]">
                        {q.number}. {q.question}
                      </span>
                      {isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                      )}
                    </div>
                    <div className="font-mono text-[11px] text-stone-300">
                      Sua resposta:{' '}
                      <span className={isCorrect ? 'text-emerald-300' : 'text-red-300'}>
                        {chosenOpt?.label || 'Sem resposta'}
                      </span>
                    </div>
                    {!isCorrect && correctOpt && (
                      <div className="font-mono text-[11px] text-emerald-300">
                        Correta: {correctOpt.label}
                      </div>
                    )}
                    <p className="text-stone-400 leading-relaxed pt-1">{q.explanation}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-800">
            <button
              type="button"
              onClick={() => setConfirmRestart(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[2px] border border-stone-700 bg-[#141419] hover:border-stone-500 text-stone-200 font-mono text-xs uppercase tracking-wider cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Jogar Novamente
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[2px] bg-[#991B1B] hover:bg-[#B91C1C] text-white font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Voltar ao Dossiê
            </button>
          </div>
        </div>
      );
    }

    // Standard Archival Paper / Dark Crime Scene / CCTV / Interviews / Timeline
    const paperClasses = isCreamPaper
      ? 'bg-[#F0ECE3] text-[#1A1816] border-[#CFC5B1] shadow-[0_12px_32px_rgba(0,0,0,0.45)]'
      : isCctv
      ? 'bg-[#090B0C] text-stone-200 border-emerald-950/80 shadow-[0_12px_32px_rgba(0,0,0,0.55)]'
      : 'bg-[#101014] text-stone-200 border-stone-800 shadow-[0_12px_32px_rgba(0,0,0,0.5)]';

    return (
      <div className={`rounded-[2px] border p-5 sm:p-7 space-y-6 ${paperClasses}`}>
        {/* Metadata rows table */}
        {activeStep.metaRows && activeStep.metaRows.length > 0 && (
          <dl
            className={`divide-y text-xs font-mono border-t border-b ${
              isCreamPaper
                ? 'divide-[#CFC5B1] border-[#CFC5B1]'
                : 'divide-stone-800 border-stone-800'
            }`}
          >
            {activeStep.metaRows.map((row, idx) => (
              <div
                key={idx}
                className="py-2 flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4"
              >
                <dt
                  className={`uppercase tracking-wider shrink-0 font-bold ${
                    isCreamPaper ? 'text-[#8B1E1E]' : 'text-[#C4A46B]'
                  }`}
                >
                  {row.label}
                </dt>
                <dd
                  className={`sm:text-right ${
                    isCreamPaper ? 'text-[#241F1A]' : 'text-stone-200'
                  }`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {/* Body Paragraphs */}
        {activeStep.bodyParagraphs.length > 0 && (
          <div className="space-y-3">
            {activeStep.bodyParagraphs.map((para, idx) =>
              renderMultilineText(
                para,
                `text-sm sm:text-[15px] leading-relaxed ${
                  isCreamPaper ? 'text-[#26211B]' : 'text-stone-300'
                }`
              )
            )}
          </div>
        )}

        {/* Images attached to step */}
        {activeStep.images.length > 0 && (
          <div
            className={
              activeStep.images.length === 1
                ? activeStep.kind === 'victim'
                  ? 'max-w-xs'
                  : 'max-w-2xl'
                : 'grid grid-cols-1 md:grid-cols-2 gap-4'
            }
          >
            {activeStep.images.map((img) =>
              renderImageCard(img, !isCreamPaper, activeStep.images.length === 1 && activeStep.kind === 'crime_scene')
            )}
          </div>
        )}

        {/* Timeline Table (Doc. A1) */}
        {activeStep.timeline && activeStep.timeline.length > 0 && (
          <div className="space-y-2.5">
            <h3
              className={`font-cinzel text-sm sm:text-base font-bold uppercase tracking-wide ${
                isCreamPaper ? 'text-[#1A1816]' : 'text-[#F2EFE9]'
              }`}
            >
              Linha do Tempo Reconstruída — 14/06/2025
            </h3>
            <div
              className={`overflow-x-auto border rounded-[2px] ${
                isCreamPaper ? 'border-[#C9BEA8]' : 'border-stone-800'
              }`}
            >
              <table className="w-full text-left text-xs font-mono border-collapse min-w-[480px]">
                <thead
                  className={
                    isCreamPaper
                      ? 'bg-[#E2DAC9] text-[#5C4E3C] uppercase text-[10px]'
                      : 'bg-[#16161B] text-[#C4A46B] uppercase text-[10px]'
                  }
                >
                  <tr>
                    <th className="px-3 py-2.5 whitespace-nowrap">Hora</th>
                    <th className="px-3 py-2.5">Evento</th>
                    <th className="px-3 py-2.5 whitespace-nowrap">Fonte</th>
                  </tr>
                </thead>
                <tbody
                  className={`divide-y ${
                    isCreamPaper ? 'divide-[#D4CBB8]' : 'divide-stone-800'
                  }`}
                >
                  {activeStep.timeline.map((row, idx) => (
                    <tr
                      key={idx}
                      className={
                        row.highlight
                          ? isCreamPaper
                            ? 'bg-[#EAE0CE] font-semibold'
                            : 'bg-[#1F1515]'
                          : undefined
                      }
                    >
                      <td
                        className={`px-3 py-2.5 whitespace-nowrap tabular-nums font-bold ${
                          row.highlight
                            ? isCreamPaper
                              ? 'text-[#8B1E1E]'
                              : 'text-red-400'
                            : undefined
                        }`}
                      >
                        {row.time}
                      </td>
                      <td className="px-3 py-2.5 leading-snug">{row.event}</td>
                      <td
                        className={`px-3 py-2.5 whitespace-nowrap ${
                          isCreamPaper ? 'text-[#5C5346]' : 'text-stone-400'
                        }`}
                      >
                        {row.source}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Structured Sections (Autopsy / Forensics / Psych Report) */}
        {activeStep.sections && activeStep.sections.length > 0 && (
          <div
            className={`divide-y border-t border-b ${
              isCreamPaper
                ? 'divide-[#CFC5B1] border-[#CFC5B1]'
                : 'divide-stone-800 border-stone-800'
            }`}
          >
            {activeStep.sections.map((sec, idx) => (
              <div key={idx} className="py-4 space-y-1.5">
                <h4
                  className={`font-mono text-xs font-bold uppercase tracking-wider ${
                    isCreamPaper ? 'text-[#8B1E1E]' : 'text-[#C4A46B]'
                  }`}
                >
                  {sec.heading}
                </h4>
                {renderMultilineText(
                  sec.content,
                  `text-sm leading-relaxed ${
                    isCreamPaper ? 'text-[#26211B]' : 'text-stone-300'
                  }`
                )}
              </div>
            ))}
          </div>
        )}

        {/* Interviews Cards (Doc. A8) */}
        {activeStep.interviews && activeStep.interviews.length > 0 && (
          <div className="space-y-3">
            {activeStep.interviews.map((iv) => (
              <article
                key={iv.id}
                className={`rounded-[2px] border p-4 space-y-1.5 ${
                  iv.highlight
                    ? isCreamPaper
                      ? 'bg-[#E7DEC9] border-[#8B1E1E]/60'
                      : 'bg-[#1A1313] border-red-900/70'
                    : isCreamPaper
                    ? 'bg-[#FAF6ED] border-[#CFC5B1]'
                    : 'bg-[#141419] border-stone-800'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-wider">
                  <span className={isCreamPaper ? 'text-[#8B1E1E]' : 'text-[#C4A46B]'}>
                    Entrevista {iv.number}
                  </span>
                  <span className={isCreamPaper ? 'text-[#A69B86]' : 'text-stone-600'}>·</span>
                  <span className={isCreamPaper ? 'text-[#1A1816]' : 'text-[#F2EFE9]'}>
                    {iv.name}
                  </span>
                  <span
                    className={`font-normal ${
                      isCreamPaper ? 'text-[#5C5346]' : 'text-stone-400'
                    }`}
                  >
                    ({iv.role})
                  </span>
                </div>
                <p
                  className={`text-sm leading-relaxed italic ${
                    isCreamPaper ? 'text-[#28231D]' : 'text-stone-200'
                  }`}
                >
                  {iv.transcript}
                </p>
              </article>
            ))}
          </div>
        )}

        {/* Footer / Technical Note */}
        {activeStep.footerNote && (
          <div
            className={`border-l-2 px-4 py-3 text-xs font-mono leading-relaxed ${
              isCreamPaper
                ? 'border-[#8B1E1E] bg-[#E5DCCA] text-[#2A251E]'
                : isCctv
                ? 'border-emerald-700 bg-[#0D1311] text-emerald-100/90'
                : 'border-[#991B1B] bg-[#161212] text-stone-300'
            }`}
          >
            {activeStep.footerNote}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Jogo Interativo — ${game.caseTitle}`}
      className="fixed inset-0 z-[100] bg-[#09090B] text-[#F2EFE9] flex flex-col overflow-hidden"
    >
      {/* Top Bar */}
      <header className="shrink-0 h-14 sm:h-16 px-3 sm:px-6 border-b border-stone-800/90 bg-[#0C0C0F] flex items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-3">
          <span className="hidden sm:inline-block px-2 py-0.5 rounded-[2px] bg-[#991B1B] text-white font-mono text-[10px] font-bold uppercase tracking-widest shrink-0">
            {game.caseNumber}
          </span>
          <div className="min-w-0">
            <div className="font-cinzel text-sm sm:text-base font-bold truncate flex items-center gap-2">
              <span>{game.caseTitle}</span>
              {isAdminPreview && (
                <span className="px-1.5 py-0.5 rounded-[2px] bg-amber-950 border border-amber-700 text-amber-300 font-mono text-[9px] uppercase">
                  Prévia Admin
                </span>
              )}
            </div>
            <div className="text-[10px] font-mono text-stone-400 tabular-nums">
              Etapa {currentStepIndex + 1} de {orderedSteps.length} · {activeStep.docCode}
            </div>
          </div>
        </div>

        {/* Center progress bar (desktop) */}
        <div className="hidden lg:flex items-center gap-2.5 w-48">
          <div className="flex-1 h-1.5 bg-stone-800 overflow-hidden rounded-[2px]">
            <div
              className="h-full bg-[#991B1B] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="text-[10px] font-mono text-stone-400 tabular-nums w-8 text-right">
            {progressPct}%
          </span>
        </div>

        {/* Action controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerMode((m) => (m === 'dossier' ? 'none' : 'dossier'))}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[2px] border text-[11px] font-mono font-bold uppercase transition-colors cursor-pointer ${
              drawerMode === 'dossier'
                ? 'bg-[#991B1B] border-[#991B1B] text-white'
                : 'bg-[#121217] border-stone-700 text-stone-300 hover:border-stone-500'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Dossiê</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerMode((m) => (m === 'notes' ? 'none' : 'notes'))}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[2px] border text-[11px] font-mono font-bold uppercase transition-colors cursor-pointer ${
              drawerMode === 'notes'
                ? 'bg-[#C4A46B] border-[#C4A46B] text-[#0B0B0D]'
                : 'bg-[#121217] border-stone-700 text-stone-300 hover:border-stone-500'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Notas</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmRestart(true)}
            title="Reiniciar Investigação"
            aria-label="Reiniciar Investigação"
            className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-[2px] border border-stone-800 bg-[#121217] text-stone-400 hover:text-[#F2EFE9] hover:border-stone-600 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-[2px] border border-stone-700 bg-[#16161C] text-stone-200 hover:bg-stone-800 font-mono text-[11px] uppercase cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row relative overflow-hidden">
        {/* Left/Top Narrator Panel — The Trench-Coat Detective Mascot */}
        <aside className="shrink-0 lg:w-[340px] xl:w-[380px] border-b lg:border-b-0 lg:border-r border-stone-800/90 bg-[#0D0D11] flex flex-col max-h-[34vh] lg:max-h-none overflow-hidden">
          <div className="flex lg:flex-col h-full">
            {/* Mascot Real Photograph (cropped cleanly to trench-coat detective) */}
            <div className="relative w-28 sm:w-36 lg:w-full lg:h-64 xl:h-72 shrink-0 bg-black overflow-hidden border-r lg:border-r-0 lg:border-b border-stone-800">
              <SafeImage
                src={game.mascotImageUrl}
                alt={game.mascotName}
                fallbackLabel="Detetive"
                loading="eager"
                style={{ objectPosition: game.mascotObjectPosition || '77% 22%' }}
                className="w-full h-full object-cover contrast-110 brightness-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D11] via-[#0D0D11]/20 to-transparent" />
              <div className="hidden lg:block absolute bottom-3 left-4 right-4">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#C4A46B]">
                  {game.mascotTitle}
                </div>
                <div className="font-cinzel text-lg font-bold text-[#F2EFE9]">
                  {game.mascotName}
                </div>
              </div>
            </div>

            {/* Detective Spoken Dialogue */}
            <div
              onClick={() => {
                if (isTyping) setTypedLength(fullSpeech.length);
              }}
              className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 flex flex-col justify-between gap-3 cursor-pointer"
              title={isTyping ? 'Clique para mostrar o texto completo' : undefined}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 lg:hidden">
                  <span className="font-cinzel text-xs font-bold text-[#F2EFE9]">
                    {game.mascotName}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-[#C4A46B]">
                    {activeStep.docCode}
                  </span>
                </div>

                <div className="text-xs sm:text-sm leading-relaxed text-[#EBE6DC] font-sans">
                  <span>"{visibleSpeech}</span>
                  {isTyping && (
                    <span className="inline-block w-1.5 h-3.5 bg-[#991B1B] ml-0.5 align-middle animate-pulse" />
                  )}
                  <span>"</span>
                </div>

                {isTyping && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTypedLength(fullSpeech.length);
                    }}
                    className="text-[10px] font-mono uppercase tracking-wider text-stone-500 hover:text-[#C4A46B] cursor-pointer"
                  >
                    Mostrar tudo →
                  </button>
                )}
              </div>

              {activeStep.mascotNote && (
                <div className="hidden sm:block border-t border-stone-800 pt-3 text-[11px] font-mono text-[#C4A46B]/90 leading-relaxed">
                  <span className="uppercase tracking-wider font-bold text-stone-400">
                    Nota do Inspetor:{' '}
                  </span>
                  {activeStep.mascotNote}
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Right/Main Document Stage */}
        <main
          ref={stageScrollRef}
          className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-7 lg:px-10 py-6 sm:py-8 bg-[#0A0A0C]"
        >
          <div className="max-w-4xl mx-auto space-y-5 pb-6">
            {/* Step Heading */}
            <div className="space-y-1.5 border-b border-stone-800/90 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded-[2px] border border-[#991B1B]/80 bg-[#991B1B]/15 font-mono text-[10px] font-bold uppercase tracking-widest text-red-400">
                  {activeStep.docCode}
                </span>
                {isSealed && (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#C4A46B]">
                    {activeStep.kind === 'solution' ? (
                      <Unlock className="w-3 h-3" />
                    ) : (
                      <Lock className="w-3 h-3" />
                    )}
                    {activeStep.kind === 'solution' ? 'Aberto' : 'Envelope Final'}
                  </span>
                )}
              </div>
              <h2 className="font-cinzel text-xl sm:text-3xl font-black text-[#F2EFE9] leading-tight">
                {activeStep.title}
              </h2>
              {activeStep.subtitle && (
                <p className="text-xs sm:text-sm font-mono text-stone-400">
                  {activeStep.subtitle}
                </p>
              )}
            </div>

            {/* Dynamic Document Content */}
            {renderDocumentBody()}
          </div>
        </main>

        {/* Slide-over Drawer: Dossiê Desbloqueado (No Spoilers!) or Caderno de Notas */}
        {drawerMode !== 'none' && (
          <div
            onClick={() => setDrawerMode('none')}
            className="absolute inset-0 z-30 bg-black/60 backdrop-blur-[2px] flex justify-end"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md h-full bg-[#101014] border-l border-stone-700 flex flex-col shadow-2xl"
            >
              <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between gap-2 bg-[#0C0C0F]">
                <div className="flex items-center gap-2 font-cinzel text-sm font-bold">
                  {drawerMode === 'dossier' ? (
                    <>
                      <BookOpen className="w-4 h-4 text-[#C4A46B]" />
                      <span>Dossiê Desbloqueado</span>
                    </>
                  ) : (
                    <>
                      <ClipboardList className="w-4 h-4 text-[#C4A46B]" />
                      <span>Caderno de Notas</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerMode('none')}
                  aria-label="Fechar painel"
                  className="p-1 text-stone-400 hover:text-[#F2EFE9] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {drawerMode === 'dossier' ? (
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                  <p className="text-[11px] font-mono text-stone-400 pb-2">
                    Apenas documentos já revelados ficam disponíveis aqui, sem spoilers das próximas etapas.
                  </p>
                  {orderedSteps.map((st, idx) => {
                    const isUnlocked =
                      idx <= highestUnlockedStepIndex &&
                      !(st.kind === 'solution' && !quizSubmitted);
                    const isCurrent = idx === currentStepIndex;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={!isUnlocked}
                        onClick={() => goToStep(idx)}
                        className={`w-full text-left px-3.5 py-3 rounded-[2px] border transition-colors flex items-center justify-between gap-3 ${
                          isCurrent
                            ? 'bg-[#1D1515] border-[#991B1B] text-[#F2EFE9]'
                            : isUnlocked
                            ? 'bg-[#141419] border-stone-800 text-stone-200 hover:border-stone-600 cursor-pointer'
                            : 'bg-[#0C0C0F] border-stone-900 text-stone-600 cursor-not-allowed'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono uppercase tracking-wider text-[#C4A46B]">
                            {idx + 1}. {st.docCode}
                          </div>
                          <div className="text-xs font-bold truncate mt-0.5">{st.title}</div>
                        </div>
                        {!isUnlocked && <Lock className="w-3.5 h-3.5 shrink-0 text-stone-600" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex-1 flex flex-col p-4 gap-3">
                  <p className="text-[11px] font-mono text-stone-400">
                    Anote horários, suspeitas e contradições. As suas notas ficam guardadas automaticamente neste dispositivo.
                  </p>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex.: 21h10 Caio sai. 21h20 voz feminina no beco. 21h25 ruído metálico..."
                    className="flex-1 w-full rounded-[2px] bg-[#0B0B0D] border border-stone-700 p-3.5 text-sm font-mono text-[#F2EFE9] placeholder-stone-600 focus:outline-none focus:border-[#C4A46B] resize-none leading-relaxed"
                  />
                  <div className="flex items-center justify-between text-[10px] font-mono text-stone-500">
                    <span>{notes.length} caracteres</span>
                    {notes && (
                      <button
                        type="button"
                        onClick={() => setNotes('')}
                        className="text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        Limpar notas
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <footer className="shrink-0 h-16 px-4 sm:px-6 border-t border-stone-800/90 bg-[#0C0C0F] flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={handlePrev}
          disabled={currentStepIndex === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[2px] border border-stone-700 bg-[#141419] hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-mono font-bold uppercase tracking-wider text-stone-200 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Anterior</span>
        </button>

        <div className="hidden sm:flex items-center gap-1.5 overflow-x-auto max-w-md py-1">
          {orderedSteps.map((st, idx) => {
            const isUnlocked =
              idx <= highestUnlockedStepIndex &&
              !(st.kind === 'solution' && !quizSubmitted);
            return (
              <button
                key={st.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => goToStep(idx)}
                title={`${idx + 1}. ${st.docCode} — ${st.title}`}
                className={`h-2 rounded-[1px] transition-all ${
                  idx === currentStepIndex
                    ? 'w-7 bg-[#991B1B]'
                    : isUnlocked
                    ? 'w-2.5 bg-stone-500 hover:bg-[#C4A46B] cursor-pointer'
                    : 'w-2 bg-stone-800 cursor-not-allowed'
                }`}
              />
            );
          })}
        </div>

        {currentStepIndex < orderedSteps.length - 1 ? (
          activeStep.kind === 'quiz' && !quizSubmitted ? (
            <button
              type="button"
              onClick={handleSubmitQuiz}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[2px] bg-[#991B1B] hover:bg-[#B91C1C] text-white text-xs font-mono font-bold uppercase tracking-wider cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Quebrar Selo</span>
              <span className="sm:hidden">Concluir</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[2px] bg-[#991B1B] hover:bg-[#B91C1C] text-white text-xs font-mono font-bold uppercase tracking-wider cursor-pointer"
            >
              <span>Continuar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[2px] bg-stone-700 hover:bg-stone-600 text-white text-xs font-mono font-bold uppercase tracking-wider cursor-pointer"
          >
            <span>Concluir</span>
          </button>
        )}
      </footer>

      {/* Image Zoom Lightbox */}
      {zoomedImage && (
        <div
          onClick={() => setZoomedImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label={zoomedImage.label}
          className="fixed inset-0 z-[120] bg-black/95 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl max-h-[92vh] bg-[#101014] border border-stone-700 flex flex-col overflow-hidden rounded-[2px]"
          >
            <div className="px-4 py-3 border-b border-stone-800 bg-[#0B0B0D] flex items-center justify-between gap-3">
              <span className="text-xs font-mono text-[#C4A46B] uppercase truncate">
                {zoomedImage.label}
              </span>
              <button
                type="button"
                onClick={() => setZoomedImage(null)}
                aria-label="Fechar ampliação"
                className="p-1 text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4 bg-black flex items-center justify-center">
              <SafeImage
                src={zoomedImage.url}
                alt={zoomedImage.label}
                loading="eager"
                fallbackLabel={zoomedImage.label}
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>
            {zoomedImage.caption && (
              <div className="px-4 py-3 border-t border-stone-800 text-xs font-mono text-stone-300">
                {zoomedImage.caption}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Restart Confirmation Modal */}
      {confirmRestart && (
        <div
          onClick={() => setConfirmRestart(false)}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[120] bg-black/80 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#121216] border border-stone-700 rounded-[2px] p-6 space-y-4"
          >
            <h3 className="font-cinzel text-lg font-bold text-[#F2EFE9]">
              Reiniciar Investigação?
            </h3>
            <p className="text-sm text-stone-300 leading-relaxed">
              O seu progresso, as respostas do Envelope A9 e as notas deste caso serão apagados para começar do início.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRestart(false)}
                className="px-4 py-2 rounded-[2px] border border-stone-700 text-xs font-mono text-stone-300 hover:bg-stone-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="px-4 py-2 rounded-[2px] bg-[#991B1B] hover:bg-[#B91C1C] text-white text-xs font-mono font-bold uppercase cursor-pointer"
              >
                Reiniciar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
