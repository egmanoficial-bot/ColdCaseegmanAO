import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  FolderOpen,
  Loader2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  Send,
  ShieldCheck,
  Square,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
  X,
  XCircle,
  ZoomIn
} from 'lucide-react';
import {
  CaseGameConfig,
  GameDetectiveProfile,
  GameImageAsset,
  GameStep,
  GameSuspectEntry,
  InspectorVoiceName
} from '../../types/game';
import {
  caseGameStorage,
  StoredInspectorMessage
} from '../../services/caseGameStorage';
import {
  getDefaultVoiceForGender,
  getVoiceOptionsForGender,
  InspectorCasePayload,
  InspectorLiveVoiceClient,
  LiveVoiceStatus,
  requestInspectorTtsAudio
} from '../../services/inspectorVoice';
import { SafeImage } from '../SafeImage';

interface InteractiveCaseGameProps {
  game: CaseGameConfig;
  onClose: () => void;
  /** Preview mode ignores blocking lock on restart confirm and shows subtle admin badge */
  isAdminPreview?: boolean;
  /** Free preview lock for paid games: allows only Step 0 and prompts unlock for steps 1+ */
  isPreviewLocked?: boolean;
  totalStepsCount?: number;
  onRequestUnlock?: () => void;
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
  isAdminPreview = false,
  isPreviewLocked = false,
  totalStepsCount,
  onRequestUnlock
}) => {
  const orderedSteps = useMemo(
    () => [...game.steps].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [game.steps]
  );
  const effectiveTotalSteps = isPreviewLocked
    ? Math.max(orderedSteps.length, totalStepsCount || game.totalStepsCount || 1)
    : orderedSteps.length;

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

  // Inspector live AI conversation & voice (strictly zero-spoiler, unlocked envelopes only)
  const [inspectorTab, setInspectorTab] = useState<'story' | 'chat'>('story');
  const [chatMessages, setChatMessages] = useState<StoredInspectorMessage[]>(() =>
    caseGameStorage.loadInspectorChat(game.caseId)
  );
  const [chatInput, setChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Resolve 1 or 2 lead detectives (supports both legacy single mascot* fields and new detectives array)
  const availableDetectives = useMemo<GameDetectiveProfile[]>(() => {
    if (Array.isArray(game.detectives) && game.detectives.length > 0) {
      return game.detectives.slice(0, 2);
    }
    return [
      {
        id: 'detective-1',
        name: game.mascotName,
        title: game.mascotTitle,
        photoUrl: game.mascotImageUrl,
        objectPosition: game.mascotObjectPosition || '50% 15%',
        gender: 'male',
        voiceName: 'Charon'
      }
    ];
  }, [
    game.detectives,
    game.mascotImageUrl,
    game.mascotName,
    game.mascotObjectPosition,
    game.mascotTitle
  ]);

  const [activeDetectiveIndex, setActiveDetectiveIndex] = useState(0);
  const safeDetectiveIdx =
    activeDetectiveIndex < availableDetectives.length ? activeDetectiveIndex : 0;
  const activeDetective = availableDetectives[safeDetectiveIdx];
  const activeVoiceOptions = useMemo(
    () => getVoiceOptionsForGender(activeDetective.gender),
    [activeDetective.gender]
  );

  // Voice settings & state (matches active detective's gender)
  const [voiceName, setVoiceName] = useState<InspectorVoiceName>(() => {
    const initialDet =
      Array.isArray(game.detectives) && game.detectives.length > 0
        ? game.detectives[0]
        : null;
    if (initialDet?.voiceName) return initialDet.voiceName;
    try {
      const saved = localStorage.getItem('coldcase_inspector_voice');
      if (saved === 'Charon' || saved === 'Orus' || saved === 'Fenrir') return saved;
    } catch {
      // ignore storage errors
    }
    return 'Charon';
  });

  // Sync voice when switching detective or when game config updates
  useEffect(() => {
    const allowedIds = new Set(activeVoiceOptions.map((o) => o.id));
    if (activeDetective.voiceName && allowedIds.has(activeDetective.voiceName)) {
      setVoiceName(activeDetective.voiceName);
    } else if (!allowedIds.has(voiceName)) {
      setVoiceName(getDefaultVoiceForGender(activeDetective.gender));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDetective.id, activeDetective.gender, activeDetective.voiceName]);
  const [autoReadSpeech, setAutoReadSpeech] = useState<boolean>(() => {
    try {
      return localStorage.getItem('coldcase_inspector_autoread') === '1';
    } catch {
      return false;
    }
  });
  const [liveStatus, setLiveStatus] = useState<LiveVoiceStatus>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [isInspectorSpeaking, setIsInspectorSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [liveUserLine, setLiveUserLine] = useState('');
  const [liveInspectorLine, setLiveInspectorLine] = useState('');
  const [syncedBadge, setSyncedBadge] = useState<{
    unlockedCount: number;
    maxUnlockedDocCode: string;
  } | null>(null);

  // TTS narration state & refs
  const [ttsPlayingKey, setTtsPlayingKey] = useState<string | null>(null);
  const [ttsLoadingKey, setTtsLoadingKey] = useState<string | null>(null);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsCacheRef = useRef<Map<string, string>>(new Map());
  const liveClientRef = useRef<InspectorLiveVoiceClient | null>(null);
  const liveUserAccRef = useRef('');
  const liveBotAccRef = useRef('');
  const lastAutoReadStepRef = useRef<string | null>(null);

  // Smooth skippable typewriter for the mascot's spoken message
  const activeStep: GameStep | undefined = orderedSteps[currentStepIndex];
  const fullSpeech = activeStep?.mascotSpeech || '';
  const [typedLength, setTypedLength] = useState<number>(fullSpeech.length);
  const stageScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isAdminPreview) return;
    caseGameStorage.saveInspectorChat(game.caseId, chatMessages);
  }, [game.caseId, chatMessages, isAdminPreview]);

  useEffect(() => {
    if (inspectorTab === 'chat' && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [inspectorTab, chatMessages, isSendingChat]);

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
    if (isPreviewLocked && targetIdx >= 1) {
      setDrawerMode('none');
      onRequestUnlock?.();
      return;
    }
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
    if (isPreviewLocked) {
      onRequestUnlock?.();
      return;
    }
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

  const playableSteps = useMemo(
    () => orderedSteps.filter((st) => st.kind !== 'quiz' && st.kind !== 'solution'),
    [orderedSteps]
  );

  const unlockedPlayableCount = useMemo(() => {
    return orderedSteps.filter(
      (st, idx) =>
        idx <= highestUnlockedStepIndex && st.kind !== 'quiz' && st.kind !== 'solution'
    ).length;
  }, [orderedSteps, highestUnlockedStepIndex]);

  const maxUnlockedPlayableDocCode = useMemo(() => {
    const unlocked = orderedSteps.filter(
      (st, idx) =>
        idx <= highestUnlockedStepIndex && st.kind !== 'quiz' && st.kind !== 'solution'
    );
    return unlocked[unlocked.length - 1]?.docCode || orderedSteps[0]?.docCode || 'MEMO';
  }, [orderedSteps, highestUnlockedStepIndex]);

  const stopTtsPlayback = useCallback(() => {
    if (ttsAudioRef.current) {
      try {
        ttsAudioRef.current.pause();
        ttsAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      ttsAudioRef.current = null;
    }
    setTtsPlayingKey(null);
    setTtsLoadingKey(null);
  }, []);

  const stopLiveVoice = useCallback(() => {
    if (liveClientRef.current) {
      liveClientRef.current.disconnect();
      liveClientRef.current = null;
    }
    liveUserAccRef.current = '';
    liveBotAccRef.current = '';
    setLiveUserLine('');
    setLiveInspectorLine('');
    setIsInspectorSpeaking(false);
    setLiveStatus('idle');
    setIsMuted(false);
  }, []);

  // Cleanup mic, WebSocket, and cached audio URLs on unmount
  useEffect(() => {
    const cache = ttsCacheRef.current;
    return () => {
      if (liveClientRef.current) {
        liveClientRef.current.disconnect();
        liveClientRef.current = null;
      }
      if (ttsAudioRef.current) {
        try {
          ttsAudioRef.current.pause();
        } catch {
          // ignore
        }
        ttsAudioRef.current = null;
      }
      cache.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
      cache.clear();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('coldcase_inspector_voice', voiceName);
    } catch {
      // ignore
    }
  }, [voiceName]);

  const handleSelectDetective = useCallback(
    (idx: number) => {
      if (idx === safeDetectiveIdx || idx < 0 || idx >= availableDetectives.length) return;
      stopTtsPlayback();
      if (liveStatus === 'connected' || liveStatus === 'connecting') {
        stopLiveVoice();
        setVoiceError(
          `Chamada encerrada ao trocar para ${availableDetectives[idx].name}. Clique em "Falar por voz" para ligar.`
        );
      } else {
        setVoiceError(null);
      }
      setActiveDetectiveIndex(idx);
      const nextDet = availableDetectives[idx];
      setVoiceName(nextDet.voiceName || getDefaultVoiceForGender(nextDet.gender));
    },
    [availableDetectives, liveStatus, safeDetectiveIdx, stopLiveVoice, stopTtsPlayback]
  );

  useEffect(() => {
    try {
      localStorage.setItem('coldcase_inspector_autoread', autoReadSpeech ? '1' : '0');
    } catch {
      // ignore
    }
  }, [autoReadSpeech]);

  const buildInspectorContextPayload = useCallback(
    (
      overrideCurrentIdx?: number,
      overrideHighestIdx?: number
    ): InspectorCasePayload => {
      const currIdx = overrideCurrentIdx ?? currentStepIndex;
      const highIdx = Math.max(currIdx, overrideHighestIdx ?? highestUnlockedStepIndex);
      const currStep = orderedSteps[currIdx] || activeStep;

      const unlockedSteps = orderedSteps
        .map((st, idx) => ({ st, idx }))
        .filter(
          ({ st, idx }) =>
            idx <= highIdx && st.kind !== 'solution' && st.kind !== 'quiz'
        );

      const unlockedDocs = unlockedSteps.map(({ st, idx }) => {
        const parts: string[] = [];
        if (st.metaRows?.length) {
          parts.push(
            'Ficha: ' + st.metaRows.map((r) => `${r.label}: ${r.value}`).join(' | ')
          );
        }
        if (st.bodyParagraphs?.length) {
          parts.push(st.bodyParagraphs.join(' '));
        }
        if (st.images?.length) {
          parts.push(
            'Imagens/Evidências visuais: ' +
              st.images
                .map((img) => `${img.label}${img.caption ? ` (${img.caption})` : ''}`)
                .join(' | ')
          );
        }
        if (st.timeline?.length) {
          parts.push(
            'Linha do tempo: ' +
              st.timeline.map((t) => `${t.time}: ${t.event} (${t.source})`).join(' | ')
          );
        }
        if (st.kind === 'suspects' && game.suspects.length > 0) {
          parts.push(
            'Suspeitos (fichas completas e mapa inicial): ' +
              game.suspects
                .map(
                  (s) =>
                    `${s.code} - ${s.name} (${s.role}, ${s.ageLabel}): ${s.description} Motivo aparente: ${s.apparentMotive} Álibi declarado: ${s.alibi} Afirma: ${s.lieClaim} O que os docs mostram: ${s.documentFact}`
                )
                .join(' || ')
          );
        }
        if (st.sections?.length) {
          parts.push(st.sections.map((sec) => `${sec.heading}: ${sec.content}`).join(' | '));
        }
        if (st.interviews?.length) {
          parts.push(
            st.interviews
              .map((iv) => `Entrevista ${iv.number} — ${iv.name} (${iv.role}): ${iv.transcript}`)
              .join(' || ')
          );
        }
        if (st.footerNote) {
          parts.push(st.footerNote);
        }
        if (st.mascotNote) {
          parts.push(`Nota: ${st.mascotNote}`);
        }
        return {
          stepOrder: idx,
          docCode: st.docCode,
          title: st.title,
          summary: parts.join('\n').slice(0, 3150)
        };
      });

      // Only pass codes (never titles/content) of locked envelopes to prevent accidental hints
      const lockedDocCodes = orderedSteps
        .map((st, idx) => ({ st, idx }))
        .filter(({ st, idx }) => idx > highIdx || st.kind === 'quiz' || st.kind === 'solution')
        .map(({ st }) => st.docCode);

      return {
        caseNumber: game.caseNumber,
        caseTitle: game.caseTitle,
        mascotName: activeDetective.name,
        mascotTitle: activeDetective.title,
        mascotGender: activeDetective.gender,
        currentStepIndex: currIdx,
        highestUnlockedStepIndex: highIdx,
        totalPlayableSteps: playableSteps.length,
        currentDocCode: currStep?.docCode || 'MEMO',
        currentStepTitle: currStep?.title || 'Análise em curso',
        maxUnlockedDocCode:
          unlockedDocs[unlockedDocs.length - 1]?.docCode || currStep?.docCode || 'MEMO',
        lockedDocCodes,
        unlockedDocs
      };
    },
    [
      activeDetective.gender,
      activeDetective.name,
      activeDetective.title,
      activeStep,
      currentStepIndex,
      game.caseNumber,
      game.caseTitle,
      game.suspects,
      highestUnlockedStepIndex,
      orderedSteps,
      playableSteps.length
    ]
  );

  // Sync newly opened envelopes into the active Live Voice call automatically as the user flips pages
  useEffect(() => {
    if (liveStatus === 'connected' && liveClientRef.current) {
      liveClientRef.current.sendContextUpdate(buildInspectorContextPayload());
    }
  }, [currentStepIndex, highestUnlockedStepIndex, liveStatus, buildInspectorContextPayload]);

  const playTtsText = useCallback(
    async (key: string, text: string) => {
      const clean = text.trim();
      if (!clean) return;
      if (ttsPlayingKey === key || ttsLoadingKey === key) {
        stopTtsPlayback();
        return;
      }

      stopTtsPlayback();
      setVoiceError(null);

      const cacheKey = `${activeDetective.gender}::${voiceName}::${clean}`;
      let audioUrl = ttsCacheRef.current.get(cacheKey);
      if (!audioUrl) {
        setTtsLoadingKey(key);
        try {
          audioUrl = await requestInspectorTtsAudio(clean, voiceName, activeDetective.gender);
          ttsCacheRef.current.set(cacheKey, audioUrl);
        } catch (err) {
          setTtsLoadingKey(null);
          setVoiceError(
            err instanceof Error ? err.message : 'Não foi possível gerar a voz do responsável.'
          );
          return;
        }
        setTtsLoadingKey(null);
      }

      const audio = new Audio(audioUrl);
      ttsAudioRef.current = audio;
      setTtsPlayingKey(key);
      audio.onended = () => {
        if (ttsAudioRef.current === audio) {
          ttsAudioRef.current = null;
          setTtsPlayingKey(null);
        }
      };
      audio.onerror = () => {
        if (ttsAudioRef.current === audio) {
          ttsAudioRef.current = null;
          setTtsPlayingKey(null);
        }
        setVoiceError('Não foi possível reproduzir o áudio no navegador.');
      };
      void audio.play().catch(() => {
        setTtsPlayingKey(null);
        ttsAudioRef.current = null;
        setVoiceError('Clique no botão "Ouvir" para autorizar a reprodução de áudio.');
      });
    },
    [activeDetective.gender, stopTtsPlayback, ttsLoadingKey, ttsPlayingKey, voiceName]
  );

  // Auto-read step monologue when flipping envelopes (skipped during live voice call)
  useEffect(() => {
    if (!autoReadSpeech || liveStatus === 'connected' || !activeStep?.id || !fullSpeech) {
      return;
    }
    if (lastAutoReadStepRef.current === activeStep.id) return;
    lastAutoReadStepRef.current = activeStep.id;
    void playTtsText(`story:${activeStep.id}`, fullSpeech);
  }, [autoReadSpeech, liveStatus, activeStep?.id, fullSpeech, playTtsText]);

  const handleToggleLiveVoice = async () => {
    if (liveStatus === 'connected' || liveStatus === 'connecting') {
      stopLiveVoice();
      return;
    }

    stopTtsPlayback();
    setVoiceError(null);
    setChatError(null);
    setIsMuted(false);
    liveUserAccRef.current = '';
    liveBotAccRef.current = '';
    setLiveUserLine('');
    setLiveInspectorLine('');

    const client = new InspectorLiveVoiceClient({
      onStatusChange: (status) => {
        setLiveStatus(status);
        if (status === 'idle' || status === 'error') {
          setIsInspectorSpeaking(false);
        }
      },
      onSpeakingChange: (speaking) => {
        setIsInspectorSpeaking(speaking);
      },
      onInputTranscript: (delta) => {
        liveUserAccRef.current = `${liveUserAccRef.current}${delta}`.trimStart();
        setLiveUserLine(liveUserAccRef.current);
      },
      onOutputTranscript: (delta) => {
        liveBotAccRef.current = `${liveBotAccRef.current}${delta}`.trimStart();
        setLiveInspectorLine(liveBotAccRef.current);
      },
      onTurnComplete: () => {
        const uText = liveUserAccRef.current.trim();
        const bText = liveBotAccRef.current.trim();
        liveUserAccRef.current = '';
        liveBotAccRef.current = '';
        if (uText || bText) {
          const nowIso = new Date().toISOString();
          const newItems: StoredInspectorMessage[] = [];
          if (uText) {
            newItems.push({
              id: `vu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              role: 'user',
              text: uText.slice(0, 600),
              createdAt: nowIso
            });
          }
          if (bText) {
            newItems.push({
              id: `va_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              role: 'assistant',
              text: bText.slice(0, 1000),
              createdAt: nowIso
            });
          }
          if (newItems.length > 0) {
            setChatMessages((prev) => [...prev, ...newItems]);
          }
        }
      },
      onContextSynced: (info) => {
        setSyncedBadge(info);
      },
      onError: (msg) => {
        setVoiceError(msg);
      }
    });

    liveClientRef.current = client;
    await client.connect(buildInspectorContextPayload(), voiceName);
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    liveClientRef.current?.setMuted(next);
  };

  const handleSendChat = async (presetText?: string) => {
    const messageText = (presetText ?? chatInput).trim();
    if (!messageText || isSendingChat || !activeStep) return;
    setChatError(null);

    const userMsg: StoredInspectorMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: messageText.slice(0, 600),
      createdAt: new Date().toISOString()
    };

    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    if (!presetText) setChatInput('');
    setIsSendingChat(true);

    try {
      const contextPayload = buildInspectorContextPayload();
      const resp = await fetch('/api/game/inspector-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: JSON.stringify({
          ...contextPayload,
          history: chatMessages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          playerMessage: userMsg.text
        })
      });

      const data = (await resp.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
        unlockedCount?: number;
        maxUnlockedDocCode?: string;
      };
      if (!resp.ok || !data.reply) {
        setChatError(
          data.error || 'O inspetor não conseguiu responder agora. Tente novamente.'
        );
        return;
      }

      if (data.maxUnlockedDocCode) {
        setSyncedBadge({
          unlockedCount: data.unlockedCount || unlockedPlayableCount,
          maxUnlockedDocCode: data.maxUnlockedDocCode
        });
      }

      const botMsg: StoredInspectorMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        createdAt: new Date().toISOString()
      };
      setChatMessages([...nextHistory, botMsg]);
    } catch {
      setChatError('Sem ligação ao servidor. Verifique a internet e tente novamente.');
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleRestart = () => {
    stopLiveVoice();
    stopTtsPlayback();
    lastAutoReadStepRef.current = null;
    if (!isAdminPreview) {
      caseGameStorage.clearPlayerProgress(game.caseId);
      caseGameStorage.clearInspectorChat(game.caseId);
    }
    setCurrentStepIndex(0);
    setHighestUnlockedStepIndex(0);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setNotes('');
    setChatMessages([]);
    setChatError(null);
    setVoiceError(null);
    setSyncedBadge(null);
    setChatInput('');
    setInspectorTab('story');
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
                      className="group relative w-24 h-36 sm:w-28 sm:h-40 shrink-0 border border-[#B5A992] bg-[#FAF6ED] p-1 rounded-[2px] cursor-zoom-in overflow-hidden"
                    >
                      <SafeImage
                        src={selectedSuspect.photoUrl}
                        alt={selectedSuspect.name}
                        fallbackLabel={selectedSuspect.code}
                        style={{ objectPosition: '50% 18%' }}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <span className="absolute bottom-1.5 right-1.5 p-1 rounded-[2px] bg-[#0B0B0D]/80 text-[#F2EFE9] opacity-0 group-hover:opacity-100 transition-opacity">
                        <ZoomIn className="w-3 h-3" />
                      </span>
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
              {isPreviewLocked && !isAdminPreview && (
                <span className="px-1.5 py-0.5 rounded-[2px] bg-amber-950 border border-amber-700 text-amber-300 font-mono text-[9px] uppercase">
                  Prévia Grátis · Etapa 1
                </span>
              )}
            </div>
            <div className="text-[10px] font-mono text-stone-400 tabular-nums">
              Etapa {currentStepIndex + 1} de {effectiveTotalSteps} · {activeStep.docCode}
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
        {/* Left/Top Narrator Panel — The Inspector (Automatic Narrative + Zero-Spoiler AI Chat & Live Voice) */}
        <aside
          className={`shrink-0 lg:w-[350px] xl:w-[390px] border-b lg:border-b-0 lg:border-r border-stone-800/90 bg-[#0D0D11] flex flex-col overflow-hidden ${
            inspectorTab === 'chat' ? 'max-h-[48vh] lg:max-h-none' : 'max-h-[40vh] lg:max-h-none'
          }`}
        >
          <div className="flex lg:flex-col h-full min-h-0">
            {/* Inspector Portrait */}
            <div
              className={`relative shrink-0 bg-black overflow-hidden border-r lg:border-r-0 lg:border-b transition-all ${
                isInspectorSpeaking
                  ? 'border-[#C4A46B] shadow-[inset_0_0_24px_rgba(196,164,107,0.35)]'
                  : 'border-stone-800'
              } ${
                inspectorTab === 'chat'
                  ? 'w-20 sm:w-24 lg:w-full lg:h-36 xl:h-40'
                  : 'w-24 sm:w-32 lg:w-full lg:h-60 xl:h-68'
              }`}
            >
              <SafeImage
                src={activeDetective.photoUrl}
                alt={activeDetective.name}
                fallbackLabel="Detetive"
                loading="eager"
                style={{ objectPosition: activeDetective.objectPosition || '50% 15%' }}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D11] via-transparent to-transparent" />
              {liveStatus === 'connected' && (
                <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[2px] text-[9px] font-mono font-bold uppercase tracking-wider border ${
                      isInspectorSpeaking
                        ? 'bg-[#C4A46B]/95 border-[#E0C289] text-[#0B0B0D]'
                        : 'bg-[#0B0B0D]/85 border-emerald-700/80 text-emerald-300'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isInspectorSpeaking ? 'bg-[#0B0B0D] animate-pulse' : 'bg-emerald-400 animate-pulse'
                      }`}
                    />
                    {isInspectorSpeaking ? 'A falar' : isMuted ? 'Micro mudo' : 'Em chamada'}
                  </span>
                </div>
              )}
              <div className="hidden lg:block absolute bottom-2.5 left-4 right-4">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[#C4A46B] truncate">
                  {activeDetective.title}
                </div>
                <div className="font-cinzel text-lg font-bold text-[#F2EFE9] truncate">
                  {activeDetective.name}
                </div>
              </div>
            </div>

            {/* Right/Bottom container with Switcher + Voice Bar + Relato vs Conversar tabs */}
            <div className="flex-1 min-w-0 min-h-0 flex flex-col">
              {/* Dual Detective Switcher (shown only when 2 detectives are assigned to this case) */}
              {availableDetectives.length > 1 && (
                <div className="shrink-0 grid grid-cols-2 border-b border-stone-800 bg-[#08080B] p-1 gap-1">
                  {availableDetectives.map((det, idx) => {
                    const isActive = idx === safeDetectiveIdx;
                    return (
                      <button
                        key={det.id || idx}
                        type="button"
                        onClick={() => handleSelectDetective(idx)}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded-[2px] border text-left transition-colors cursor-pointer min-w-0 ${
                          isActive
                            ? 'border-[#C4A46B] bg-[#1C1810] text-[#F2EFE9]'
                            : 'border-stone-800 bg-[#0F0F13] text-stone-400 hover:text-stone-200 hover:border-stone-700'
                        }`}
                      >
                        <SafeImage
                          src={det.photoUrl}
                          alt={det.name}
                          className="w-5 h-5 rounded-full object-cover object-top shrink-0 border border-stone-700"
                        />
                        <span className="truncate text-[10px] font-mono font-bold">
                          {det.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {/* Persistent Voice Call Bar — stays live while flipping envelopes */}
              <div className="shrink-0 px-2.5 py-2 border-b border-stone-800 bg-[#0A0A0D] space-y-1.5">
                <div className="flex items-center gap-1.5">
                  {liveStatus === 'connected' ? (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleMute}
                        aria-label={isMuted ? 'Ativar microfone' : 'Silenciar microfone'}
                        className={`flex-1 py-1.5 px-2 rounded-[2px] border text-[10px] font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          isMuted
                            ? 'bg-amber-950/60 border-amber-700 text-amber-200'
                            : 'bg-emerald-950/50 border-emerald-700/80 text-emerald-200 hover:bg-emerald-900/50'
                        }`}
                      >
                        {isMuted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                        <span className="truncate">{isMuted ? 'Micro mudo' : 'A ouvir'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={stopLiveVoice}
                        aria-label="Desligar chamada de voz"
                        className="py-1.5 px-2.5 rounded-[2px] bg-[#991B1B] hover:bg-[#B91C1C] text-white text-[10px] font-mono font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <PhoneOff className="w-3 h-3" />
                        <span className="hidden sm:inline">Desligar</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleLiveVoice}
                        disabled={liveStatus === 'connecting'}
                        className="flex-1 py-1.5 px-2.5 rounded-[2px] border border-[#C4A46B]/60 bg-[#171410] hover:bg-[#221D15] disabled:opacity-60 text-[#E5C98E] text-[10px] font-mono font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {liveStatus === 'connecting' ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Mic className="w-3 h-3" />
                        )}
                        <span className="truncate">
                          {liveStatus === 'connecting' ? 'A ligar voz...' : 'Falar por voz'}
                        </span>
                      </button>
                      <select
                        value={voiceName}
                        onChange={(e) => setVoiceName(e.target.value as InspectorVoiceName)}
                        aria-label={`Escolher voz ${activeDetective.gender === 'female' ? 'feminina' : 'masculina'}`}
                        title={`Voz ${activeDetective.gender === 'female' ? 'feminina da inspetora' : 'masculina do inspetor'}`}
                        className="h-[28px] max-w-[110px] rounded-[2px] border border-stone-700 bg-[#121216] px-1.5 text-[9px] font-mono text-stone-300 focus:outline-none focus:border-[#C4A46B]"
                      >
                        {activeVoiceOptions.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </div>

                {/* Live Envelope Knowledge Indicator */}
                <div className="flex items-center justify-between gap-2 text-[9px] font-mono text-stone-400">
                  <span className="truncate">
                    Lê até:{' '}
                    <strong className="text-[#C4A46B]">
                      {syncedBadge?.maxUnlockedDocCode || maxUnlockedPlayableDocCode}
                    </strong>{' '}
                    ({unlockedPlayableCount}/{playableSteps.length})
                  </span>
                  <span className="shrink-0 text-stone-500">Zero spoilers</span>
                </div>

                {liveStatus === 'connected' && (liveUserLine || liveInspectorLine) && (
                  <div className="rounded-[2px] border border-stone-800 bg-[#121216] px-2 py-1.5 space-y-1 max-h-20 overflow-y-auto text-[10px] leading-snug">
                    {liveUserLine && (
                      <p className="text-stone-400 truncate">
                        <strong className="text-stone-300">Você:</strong> {liveUserLine}
                      </p>
                    )}
                    {liveInspectorLine && (
                      <p className="text-[#E6E0D6]">
                        <strong className="text-[#C4A46B]">{activeDetective.name}:</strong>{' '}
                        {liveInspectorLine}
                      </p>
                    )}
                  </div>
                )}

                {voiceError && (
                  <div className="rounded-[2px] border border-red-900 bg-red-950/50 px-2 py-1.5 text-[9px] font-mono text-red-200 leading-snug">
                    {voiceError}
                  </div>
                )}
              </div>

              {/* Compact Tab Switcher */}
              <div className="shrink-0 grid grid-cols-2 border-b border-stone-800 bg-[#0A0A0D] text-[10px] font-mono uppercase tracking-wider">
                <button
                  type="button"
                  onClick={() => setInspectorTab('story')}
                  className={`py-2 px-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    inspectorTab === 'story'
                      ? 'border-[#991B1B] text-[#F2EFE9] bg-[#121216] font-bold'
                      : 'border-transparent text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <BookOpen className="w-3 h-3" />
                  <span>Relato</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('chat')}
                  className={`py-2 px-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                    inspectorTab === 'chat'
                      ? 'border-[#C4A46B] text-[#F2EFE9] bg-[#121216] font-bold'
                      : 'border-transparent text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <MessageSquare className="w-3 h-3 text-[#C4A46B]" />
                  <span>Conversar</span>
                </button>
              </div>

              {inspectorTab === 'story' ? (
                <div
                  onClick={() => {
                    if (isTyping) setTypedLength(fullSpeech.length);
                  }}
                  className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 flex flex-col justify-between gap-3 cursor-pointer"
                  title={isTyping ? 'Clique para mostrar o texto completo' : undefined}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 lg:hidden">
                      <span className="font-cinzel text-xs font-bold text-[#F2EFE9] truncate">
                        {activeDetective.name}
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

                    {/* TTS Playback Controls for current envelope briefing */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex flex-wrap items-center gap-1.5 pt-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => playTtsText(`story:${activeStep.id}`, fullSpeech)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-[2px] border border-stone-700 bg-[#141419] hover:border-[#C4A46B] text-[9px] font-mono uppercase tracking-wider text-stone-200 cursor-pointer"
                      >
                        {ttsLoadingKey === `story:${activeStep.id}` ? (
                          <Loader2 className="w-2.5 h-2.5 animate-spin text-[#C4A46B]" />
                        ) : ttsPlayingKey === `story:${activeStep.id}` ? (
                          <Square className="w-2.5 h-2.5 text-[#C4A46B]" />
                        ) : (
                          <Volume2 className="w-2.5 h-2.5 text-[#C4A46B]" />
                        )}
                        <span>
                          {ttsPlayingKey === `story:${activeStep.id}` ? 'Parar voz' : 'Ouvir relato'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const next = !autoReadSpeech;
                          setAutoReadSpeech(next);
                          if (!next) stopTtsPlayback();
                        }}
                        title="Ler automaticamente o relato ao abrir cada envelope"
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-[2px] border text-[9px] font-mono uppercase tracking-wider cursor-pointer ${
                          autoReadSpeech
                            ? 'border-[#C4A46B] bg-[#C4A46B]/15 text-[#E5C98E]'
                            : 'border-stone-800 bg-[#101014] text-stone-400 hover:text-stone-200'
                        }`}
                      >
                        {autoReadSpeech ? (
                          <Volume2 className="w-2.5 h-2.5" />
                        ) : (
                          <VolumeX className="w-2.5 h-2.5" />
                        )}
                        <span>Auto-ler</span>
                      </button>

                      {isTyping && (
                        <button
                          type="button"
                          onClick={() => setTypedLength(fullSpeech.length)}
                          className="ml-auto text-[9px] font-mono uppercase tracking-wider text-stone-500 hover:text-[#C4A46B] cursor-pointer"
                        >
                          Mostrar tudo →
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {activeStep.mascotNote && (
                      <div className="hidden sm:block border-t border-stone-800 pt-3 text-[11px] font-mono text-[#C4A46B]/90 leading-relaxed">
                        <span className="uppercase tracking-wider font-bold text-stone-400">
                          Nota do Inspetor:{' '}
                        </span>
                        {activeStep.mascotNote}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectorTab('chat');
                      }}
                      className="w-full py-2 px-3 rounded-[2px] border border-stone-700/90 bg-[#141419] hover:border-[#C4A46B] text-[10px] font-mono uppercase tracking-wider text-[#C4A46B] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>Escrever ao Inspetor</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col bg-[#0B0B0F]">
                  <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
                    {chatMessages.length === 0 ? (
                      <div className="space-y-2.5 py-1">
                        <p className="text-[11px] font-mono text-stone-400 leading-relaxed">
                          "Ainda não fechei este caso, colega. Que pista ou contradição quer discutir comigo?"
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            'No que devo reparar aqui?',
                            'Resume esta etapa',
                            'Que contradições já temos?'
                          ].map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              onClick={() => handleSendChat(prompt)}
                              className="px-2 py-1 rounded-[2px] border border-stone-700 bg-[#141419] hover:border-[#C4A46B] text-[10px] font-mono text-stone-300 hover:text-[#F2EFE9] transition-colors cursor-pointer text-left"
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      chatMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`rounded-[2px] px-3 py-2 text-xs leading-relaxed ${
                            msg.role === 'user'
                              ? 'ml-6 bg-[#1C1616] border border-[#991B1B]/60 text-[#F2EFE9]'
                              : 'mr-4 bg-[#141419] border border-stone-800 text-[#E6E0D6]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-0.5">
                            <span className="text-[9px] font-mono uppercase tracking-wider text-stone-500">
                              {msg.role === 'user' ? 'Você' : activeDetective.name}
                            </span>
                            {msg.role === 'assistant' && (
                              <button
                                type="button"
                                onClick={() => playTtsText(`msg:${msg.id}`, msg.text)}
                                aria-label="Ouvir resposta do inspetor"
                                title="Ouvir com voz do inspetor"
                                className="text-stone-500 hover:text-[#C4A46B] cursor-pointer"
                              >
                                {ttsLoadingKey === `msg:${msg.id}` ? (
                                  <Loader2 className="w-3 h-3 animate-spin text-[#C4A46B]" />
                                ) : ttsPlayingKey === `msg:${msg.id}` ? (
                                  <Square className="w-3 h-3 text-[#C4A46B]" />
                                ) : (
                                  <Volume2 className="w-3 h-3" />
                                )}
                              </button>
                            )}
                          </div>
                          <p className="whitespace-pre-wrap">{msg.text}</p>
                        </div>
                      ))
                    )}

                    {isSendingChat && (
                      <div className="mr-4 rounded-[2px] px-3 py-2 bg-[#141419] border border-stone-800 text-[11px] font-mono text-[#C4A46B] flex items-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        <span>A consultar os apontamentos...</span>
                      </div>
                    )}

                    {chatError && (
                      <div className="rounded-[2px] border border-red-900 bg-red-950/50 px-2.5 py-2 text-[10px] font-mono text-red-200 leading-snug">
                        {chatError}
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Chat Composer */}
                  <div className="shrink-0 p-2.5 border-t border-stone-800 bg-[#0D0D11] space-y-1.5">
                    <div className="flex items-end gap-1.5">
                      <textarea
                        rows={1}
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSendChat();
                          }
                        }}
                        maxLength={600}
                        placeholder="Pergunte sobre pistas, álibis ou termos..."
                        className="flex-1 min-h-[34px] max-h-20 rounded-[2px] bg-[#0A0A0C] border border-stone-700 px-2.5 py-1.5 text-xs text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-[#C4A46B] resize-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSendChat()}
                        disabled={isSendingChat || !chatInput.trim()}
                        aria-label="Enviar mensagem ao inspetor"
                        className="h-[34px] px-3 rounded-[2px] bg-[#991B1B] hover:bg-[#B91C1C] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[9px] font-mono text-stone-500">
                      <span>Apenas envelopes já abertos</span>
                      {chatMessages.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setChatMessages([]);
                            setChatError(null);
                            if (!isAdminPreview) {
                              caseGameStorage.clearInspectorChat(game.caseId);
                            }
                          }}
                          className="inline-flex items-center gap-1 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                          Limpar
                        </button>
                      )}
                    </div>
                  </div>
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
                      !isPreviewLocked
                        ? idx <= highestUnlockedStepIndex &&
                          !(st.kind === 'solution' && !quizSubmitted)
                        : idx === 0;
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
                  {isPreviewLocked && effectiveTotalSteps > orderedSteps.length && (
                    <div className="space-y-2 pt-1">
                      {Array.from(
                        { length: effectiveTotalSteps - orderedSteps.length },
                        (_, offset) => orderedSteps.length + offset
                      ).map((lockedIdx) => (
                        <button
                          key={`locked-step-${lockedIdx}`}
                          type="button"
                          onClick={() => {
                            setDrawerMode('none');
                            onRequestUnlock?.();
                          }}
                          className="w-full text-left px-3.5 py-3 rounded-[2px] border border-amber-900/40 bg-[#0C0C0F] hover:border-amber-700/70 text-stone-400 hover:text-amber-200 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-[10px] font-mono uppercase tracking-wider text-amber-500/80">
                              {lockedIdx + 1}. Conteúdo Protegido
                            </div>
                            <div className="text-xs font-bold truncate mt-0.5">
                              Desbloqueie o jogo para revelar
                            </div>
                          </div>
                          <Lock className="w-3.5 h-3.5 shrink-0 text-amber-500/80" />
                        </button>
                      ))}
                    </div>
                  )}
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
          {Array.from({ length: effectiveTotalSteps }, (_, idx) => {
            const st = orderedSteps[idx];
            const isUnlocked =
              !isPreviewLocked &&
              Boolean(st) &&
              idx <= highestUnlockedStepIndex &&
              !(st.kind === 'solution' && !quizSubmitted);
            return (
              <button
                key={st ? st.id : `locked-dot-${idx}`}
                type="button"
                disabled={!isUnlocked && !(isPreviewLocked && idx >= 1)}
                onClick={() => goToStep(idx)}
                title={st ? `${idx + 1}. ${st.docCode} — ${st.title}` : `${idx + 1}. Bloqueado`}
                className={`h-2 rounded-[1px] transition-all ${
                  idx === currentStepIndex
                    ? 'w-7 bg-[#991B1B]'
                    : isUnlocked
                    ? 'w-2.5 bg-stone-500 hover:bg-[#C4A46B] cursor-pointer'
                    : isPreviewLocked
                    ? 'w-2 bg-amber-900/70 hover:bg-amber-600 cursor-pointer'
                    : 'w-2 bg-stone-800 cursor-not-allowed'
                }`}
              />
            );
          })}
        </div>

        {isPreviewLocked ? (
          <button
            type="button"
            onClick={() => onRequestUnlock?.()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[2px] bg-amber-600 hover:bg-amber-500 text-black text-xs font-mono font-bold uppercase tracking-wider cursor-pointer"
          >
            <Unlock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Desbloquear Jogo Completo</span>
            <span className="sm:hidden">Desbloquear</span>
          </button>
        ) : currentStepIndex < orderedSteps.length - 1 ? (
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
