import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { ColdCaseItem } from '../types/case';
import { CaseGameConfig, GameImageAsset, GameStep, GameSuspectEntry } from '../types/game';
import {
  createPaginaViradaDefaultGame,
  isPaginaViradaCase
} from '../data/paginaViradaGame';

const LOCAL_OVERRIDE_PREFIX = 'coldcase_game_override_';
const LOCAL_PROGRESS_PREFIX = 'coldcase_game_progress_';
const LOCAL_CHAT_PREFIX = 'coldcase_game_chat_';

export interface StoredInspectorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
}

export interface GameSaveResult {
  success: boolean;
  savedTo: 'firestore' | 'local';
  warning?: string;
  error?: string;
}

export interface PlayerGameProgress {
  currentStepIndex: number;
  highestUnlockedStepIndex: number;
  quizAnswers: Record<string, string>;
  quizSubmitted: boolean;
  notes: string;
  updatedAt: string;
}

function getOverrideKey(caseId: string): string {
  return `${LOCAL_OVERRIDE_PREFIX}${caseId}`;
}

function getProgressKey(caseId: string): string {
  return `${LOCAL_PROGRESS_PREFIX}${caseId}`;
}

function toIsoString(val: unknown): string | undefined {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return undefined;
}

function isValidFirestoreId(id: string): boolean {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

function sanitizeImageAsset(img: GameImageAsset, idx: number): GameImageAsset {
  const clean: GameImageAsset = {
    id: (img.id || `img_${Date.now()}_${idx}`).slice(0, 80),
    url: (img.url || '').trim().slice(0, 1000),
    label: (img.label || '').trim().slice(0, 140),
    caption: (img.caption || '').trim().slice(0, 500)
  };
  if (img.objectPosition && img.objectPosition.trim()) {
    clean.objectPosition = img.objectPosition.trim().slice(0, 40);
  }
  return clean;
}

function sanitizeStep(step: GameStep, idx: number): GameStep {
  const clean: GameStep = {
    id: (step.id || `step_${Date.now()}_${idx}`).slice(0, 80),
    order: typeof step.order === 'number' ? step.order : idx,
    kind: step.kind || 'custom',
    docCode: (step.docCode || `DOC. ${idx + 1}`).trim().slice(0, 60),
    title: (step.title || 'Etapa').trim().slice(0, 200),
    mascotSpeech: (step.mascotSpeech || '').trim().slice(0, 2500),
    bodyParagraphs: Array.isArray(step.bodyParagraphs)
      ? step.bodyParagraphs.map((p) => String(p ?? '').slice(0, 3000)).slice(0, 30)
      : [],
    images: Array.isArray(step.images)
      ? step.images
          .filter((img) => img && typeof img.url === 'string' && img.url.trim().length > 0)
          .map((img, i) => sanitizeImageAsset(img, i))
          .slice(0, 20)
      : [],
    paperStyle: step.paperStyle || 'cream'
  };
  if (step.subtitle && step.subtitle.trim()) {
    clean.subtitle = step.subtitle.trim().slice(0, 240);
  }
  if (step.mascotNote && step.mascotNote.trim()) {
    clean.mascotNote = step.mascotNote.trim().slice(0, 600);
  }
  if (Array.isArray(step.sections) && step.sections.length > 0) {
    clean.sections = step.sections
      .map((sec) => ({
        heading: String(sec.heading ?? '').trim().slice(0, 200),
        content: String(sec.content ?? '').trim().slice(0, 3000)
      }))
      .slice(0, 25);
  }
  if (Array.isArray(step.metaRows) && step.metaRows.length > 0) {
    clean.metaRows = step.metaRows
      .map((row) => ({
        label: String(row.label ?? '').trim().slice(0, 100),
        value: String(row.value ?? '').trim().slice(0, 300)
      }))
      .slice(0, 20);
  }
  if (Array.isArray(step.timeline) && step.timeline.length > 0) {
    clean.timeline = step.timeline
      .map((t) => ({
        time: String(t.time ?? '').trim().slice(0, 40),
        event: String(t.event ?? '').trim().slice(0, 500),
        source: String(t.source ?? '').trim().slice(0, 120),
        highlight: Boolean(t.highlight)
      }))
      .slice(0, 40);
  }
  if (Array.isArray(step.interviews) && step.interviews.length > 0) {
    clean.interviews = step.interviews
      .map((iv, i) => ({
        id: String(iv.id || `int_${i + 1}`).slice(0, 60),
        number: String(iv.number || String(i + 1).padStart(2, '0')).slice(0, 10),
        name: String(iv.name ?? '').trim().slice(0, 140),
        role: String(iv.role ?? '').trim().slice(0, 140),
        transcript: String(iv.transcript ?? '').trim().slice(0, 2500),
        highlight: Boolean(iv.highlight)
      }))
      .slice(0, 20);
  }
  if (step.footerNote && step.footerNote.trim()) {
    clean.footerNote = step.footerNote.trim().slice(0, 1200);
  }
  return clean;
}

function sanitizeSuspect(s: GameSuspectEntry, idx: number): GameSuspectEntry {
  const clean: GameSuspectEntry = {
    id: (s.id || `susp_${idx}`).slice(0, 60),
    code: (s.code || String.fromCharCode(65 + idx)).trim().slice(0, 10),
    name: (s.name || '').trim().slice(0, 140),
    ageLabel: (s.ageLabel || '').trim().slice(0, 40),
    role: (s.role || '').trim().slice(0, 100),
    description: (s.description || '').trim().slice(0, 1000),
    apparentMotive: (s.apparentMotive || '').trim().slice(0, 1000),
    alibi: (s.alibi || '').trim().slice(0, 800),
    lieClaim: (s.lieClaim || '').trim().slice(0, 400),
    documentFact: (s.documentFact || '').trim().slice(0, 800)
  };
  if (s.note && s.note.trim()) {
    clean.note = s.note.trim().slice(0, 400);
  }
  if (s.photoUrl && s.photoUrl.trim()) {
    clean.photoUrl = s.photoUrl.trim().slice(0, 1000);
  }
  if (typeof s.lineupIndex === 'number') {
    clean.lineupIndex = s.lineupIndex;
  }
  return clean;
}

function sanitizeConfigForSave(config: CaseGameConfig) {
  return {
    caseId: config.caseId.trim().slice(0, 128),
    enabled: Boolean(config.enabled),
    caseNumber: (config.caseNumber || 'CASO Nº 000B').trim().slice(0, 40),
    caseTitle: (config.caseTitle || 'A Página Virada').trim().slice(0, 180),
    mascotImageUrl: (config.mascotImageUrl || '').trim().slice(0, 1000),
    mascotObjectPosition: (config.mascotObjectPosition || '50% 15%').trim().slice(0, 40),
    mascotName: (config.mascotName || 'Inspetor-Chefe').trim().slice(0, 80),
    mascotTitle: (config.mascotTitle || 'Divisão de Homicídios').trim().slice(0, 140),
    estimatedDurationLabel: (config.estimatedDurationLabel || '60 a 120 min').trim().slice(0, 80),
    lineupImageUrl: (config.lineupImageUrl || '').trim().slice(0, 1000),
    steps: (config.steps || []).map((st, idx) => sanitizeStep(st, idx)).slice(0, 40),
    suspects: (config.suspects || []).map((sp, idx) => sanitizeSuspect(sp, idx)).slice(0, 20),
    questions: (config.questions || []).slice(0, 25).map((q, idx) => ({
      id: (q.id || `q_${idx + 1}`).slice(0, 60),
      number: typeof q.number === 'number' ? q.number : idx + 1,
      question: (q.question || '').trim().slice(0, 500),
      options: (q.options || []).slice(0, 8).map((o, oi) => ({
        id: (o.id || String.fromCharCode(97 + oi)).slice(0, 20),
        label: (o.label || '').trim().slice(0, 400)
      })),
      correctOptionId: (q.correctOptionId || '').trim().slice(0, 20),
      explanation: (q.explanation || '').trim().slice(0, 1000)
    })),
    solution: {
      culpritName: (config.solution?.culpritName || '').trim().slice(0, 180),
      culpritRole: (config.solution?.culpritRole || '').trim().slice(0, 180),
      summary: (config.solution?.summary || '').trim().slice(0, 2000),
      howItHappened: (config.solution?.howItHappened || '').trim().slice(0, 3000),
      motive: (config.solution?.motive || '').trim().slice(0, 1500),
      nonCulpritLies: (config.solution?.nonCulpritLies || '').trim().slice(0, 1500),
      closingMessage: (config.solution?.closingMessage || '').trim().slice(0, 1000),
      scoreBands: (config.solution?.scoreBands || []).slice(0, 6).map((b) => ({
        min: Number(b.min) || 0,
        max: Number(b.max) || 0,
        title: (b.title || '').trim().slice(0, 140),
        message: (b.message || '').trim().slice(0, 600)
      }))
    }
  };
}

function applyDefaultSuspectPhotos(
  suspects: GameSuspectEntry[],
  defaultSuspects: GameSuspectEntry[]
): GameSuspectEntry[] {
  return suspects.map((s) => {
    if (s.photoUrl && s.photoUrl.trim()) return s;
    const match = defaultSuspects.find((d) => d.id === s.id || d.code === s.code);
    if (match?.photoUrl) {
      return { ...s, photoUrl: match.photoUrl };
    }
    return s;
  });
}

function applyBalancedQuizUpgrade(
  questions: CaseGameConfig['questions'],
  defaultQuestions: CaseGameConfig['questions']
): CaseGameConfig['questions'] {
  const hasOldObviousLength = questions.some((q) =>
    q.options?.some(
      (o) =>
        o.label.includes('cujo travão solto só quem fazia a manutenção sabia operar') ||
        o.label.includes('descobriu a cena já consumada (deixando a bota 43 pós-chuva)')
    )
  );
  if (hasOldObviousLength) {
    return defaultQuestions;
  }
  return questions;
}

function readLocalOverride(caseId: string): CaseGameConfig | null {
  try {
    const raw = localStorage.getItem(getOverrideKey(caseId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CaseGameConfig;
    if (parsed && parsed.caseId === caseId && Array.isArray(parsed.steps)) {
      const defaults = createPaginaViradaDefaultGame(caseId);
      if (
        !parsed.mascotImageUrl ||
        parsed.mascotImageUrl === '/assets/aistudio/hero_detective_board.jpg' ||
        parsed.mascotImageUrl === '/assets/cases/pagina-virada/inspetor_sombra.jpg'
      ) {
        parsed.mascotImageUrl = '/assets/aistudio/98ea1f95-2ca5-4523-a37f-ebc1248ad91d_cd1aaaf5.png';
        parsed.mascotObjectPosition = '50% 15%';
      }
      if (Array.isArray(parsed.suspects)) {
        parsed.suspects = applyDefaultSuspectPhotos(parsed.suspects, defaults.suspects);
      }
      if (Array.isArray(parsed.questions)) {
        parsed.questions = applyBalancedQuizUpgrade(parsed.questions, defaults.questions);
      }
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeLocalOverride(config: CaseGameConfig): void {
  try {
    localStorage.setItem(getOverrideKey(config.caseId), JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

function clearLocalOverride(caseId: string): void {
  try {
    localStorage.removeItem(getOverrideKey(caseId));
  } catch {
    // Ignore storage errors
  }
}

function parseFirestoreGame(data: Record<string, unknown>, caseId: string): CaseGameConfig {
  const base = createPaginaViradaDefaultGame(caseId);
  return {
    caseId,
    enabled: typeof data.enabled === 'boolean' ? data.enabled : base.enabled,
    caseNumber: typeof data.caseNumber === 'string' ? data.caseNumber : base.caseNumber,
    caseTitle: typeof data.caseTitle === 'string' ? data.caseTitle : base.caseTitle,
    mascotImageUrl:
      typeof data.mascotImageUrl === 'string' &&
      data.mascotImageUrl.trim() &&
      data.mascotImageUrl !== '/assets/aistudio/hero_detective_board.jpg' &&
      data.mascotImageUrl !== '/assets/cases/pagina-virada/inspetor_sombra.jpg'
        ? data.mascotImageUrl
        : base.mascotImageUrl,
    mascotObjectPosition:
      typeof data.mascotImageUrl === 'string' &&
      (data.mascotImageUrl === '/assets/aistudio/hero_detective_board.jpg' ||
        data.mascotImageUrl === '/assets/cases/pagina-virada/inspetor_sombra.jpg')
        ? base.mascotObjectPosition
        : typeof data.mascotObjectPosition === 'string' && data.mascotObjectPosition.trim()
        ? data.mascotObjectPosition
        : base.mascotObjectPosition,
    mascotName: typeof data.mascotName === 'string' ? data.mascotName : base.mascotName,
    mascotTitle: typeof data.mascotTitle === 'string' ? data.mascotTitle : base.mascotTitle,
    estimatedDurationLabel:
      typeof data.estimatedDurationLabel === 'string'
        ? data.estimatedDurationLabel
        : base.estimatedDurationLabel,
    lineupImageUrl:
      typeof data.lineupImageUrl === 'string' && data.lineupImageUrl.trim()
        ? data.lineupImageUrl
        : base.lineupImageUrl,
    steps: Array.isArray(data.steps) ? (data.steps as GameStep[]) : base.steps,
    suspects: Array.isArray(data.suspects)
      ? applyDefaultSuspectPhotos(data.suspects as GameSuspectEntry[], base.suspects)
      : base.suspects,
    questions: Array.isArray(data.questions)
      ? applyBalancedQuizUpgrade(
          data.questions as CaseGameConfig['questions'],
          base.questions
        )
      : base.questions,
    solution:
      data.solution && typeof data.solution === 'object'
        ? (data.solution as CaseGameConfig['solution'])
        : base.solution,
    updatedAt: toIsoString(data.updatedAt)
  };
}

export const caseGameStorage = {
  /**
   * Synchronously resolves the initial game config ONLY for "A Página Virada".
   * Returns null for all other cases.
   */
  getInitialGameForCase(
    caseItem: Pick<ColdCaseItem, 'id' | 'caseNumber' | 'title'>
  ): CaseGameConfig | null {
    if (!isPaginaViradaCase(caseItem)) {
      return null;
    }
    return readLocalOverride(caseItem.id) || createPaginaViradaDefaultGame(caseItem.id);
  },

  /**
   * Loads the latest game config from Firestore (falling back to local override
   * or built-in official PDF data when offline or before rules are deployed).
   */
  async loadGameConfig(caseId: string): Promise<{ config: CaseGameConfig; source: 'firestore' | 'local' | 'default' }> {
    const localOverride = readLocalOverride(caseId);
    if (isValidFirestoreId(caseId)) {
      try {
        const snap = await getDoc(doc(db, 'caseGames', caseId));
        if (snap.exists()) {
          return {
            config: parseFirestoreGame(snap.data() as Record<string, unknown>, caseId),
            source: 'firestore'
          };
        }
      } catch {
        // Firestore rule may not be published yet — gracefully fall back below
      }
    }
    if (localOverride) {
      return { config: localOverride, source: 'local' };
    }
    return {
      config: createPaginaViradaDefaultGame(caseId),
      source: 'default'
    };
  },

  /**
   * Subscribes to live Firestore changes for the game config of "A Página Virada".
   */
  subscribeToCaseGame(
    caseItem: Pick<ColdCaseItem, 'id' | 'caseNumber' | 'title'>,
    onChange: (config: CaseGameConfig | null) => void
  ): () => void {
    if (!isPaginaViradaCase(caseItem)) {
      onChange(null);
      return () => undefined;
    }

    const fallback = readLocalOverride(caseItem.id) || createPaginaViradaDefaultGame(caseItem.id);
    onChange(fallback);

    if (!isValidFirestoreId(caseItem.id)) {
      return () => undefined;
    }

    try {
      return onSnapshot(
        doc(db, 'caseGames', caseItem.id),
        (snap) => {
          if (snap.exists()) {
            onChange(parseFirestoreGame(snap.data() as Record<string, unknown>, caseItem.id));
          } else {
            onChange(readLocalOverride(caseItem.id) || createPaginaViradaDefaultGame(caseItem.id));
          }
        },
        () => {
          // Silently keep default/local config if /caseGames rules aren't published yet
          onChange(readLocalOverride(caseItem.id) || createPaginaViradaDefaultGame(caseItem.id));
        }
      );
    } catch {
      return () => undefined;
    }
  },

  /**
   * Saves admin edits to Firestore /caseGames/{caseId}.
   * Falls back to localStorage with a clear warning if Firestore rules aren't published yet.
   */
  async saveGameConfig(config: CaseGameConfig): Promise<GameSaveResult> {
    if (!isValidFirestoreId(config.caseId)) {
      return {
        success: false,
        savedTo: 'local',
        error: 'ID de caso inválido para guardar o jogo.'
      };
    }

    const sanitized = sanitizeConfigForSave(config);
    const localSnapshot: CaseGameConfig = {
      ...sanitized,
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, 'caseGames', sanitized.caseId), {
        ...sanitized,
        updatedAt: serverTimestamp()
      });
      clearLocalOverride(sanitized.caseId);
      return {
        success: true,
        savedTo: 'firestore'
      };
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = (err as { message?: string })?.message || '';
      writeLocalOverride(localSnapshot);

      if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
        return {
          success: true,
          savedTo: 'local',
          warning:
            'Alterações guardadas neste navegador! Para sincronizar em todos os dispositivos, publique as regras actualizadas (coleção /caseGames) no ficheiro firestore.rules na Consola do Firebase.'
        };
      }

      return {
        success: true,
        savedTo: 'local',
        warning:
          'Não foi possível gravar na nuvem agora; as alterações foram guardadas neste navegador.'
      };
    }
  },

  /**
   * Resets the game back to the official PDF version.
   */
  async resetGameToDefault(caseId: string): Promise<{ config: CaseGameConfig; warning?: string }> {
    clearLocalOverride(caseId);
    const fresh = createPaginaViradaDefaultGame(caseId);
    if (isValidFirestoreId(caseId)) {
      try {
        await deleteDoc(doc(db, 'caseGames', caseId));
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'permission-denied') {
          return {
            config: fresh,
            warning:
              'Versão local restaurada. Caso exista uma versão antiga na nuvem, publique as regras de /caseGames para removê-la.'
          };
        }
      }
    }
    return { config: fresh };
  },

  loadPlayerProgress(caseId: string): PlayerGameProgress {
    try {
      const raw = localStorage.getItem(getProgressKey(caseId));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PlayerGameProgress>;
        return {
          currentStepIndex: typeof parsed.currentStepIndex === 'number' ? parsed.currentStepIndex : 0,
          highestUnlockedStepIndex:
            typeof parsed.highestUnlockedStepIndex === 'number' ? parsed.highestUnlockedStepIndex : 0,
          quizAnswers: parsed.quizAnswers && typeof parsed.quizAnswers === 'object' ? parsed.quizAnswers : {},
          quizSubmitted: Boolean(parsed.quizSubmitted),
          notes: typeof parsed.notes === 'string' ? parsed.notes : '',
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString()
        };
      }
    } catch {
      // Ignore storage errors
    }
    return {
      currentStepIndex: 0,
      highestUnlockedStepIndex: 0,
      quizAnswers: {},
      quizSubmitted: false,
      notes: '',
      updatedAt: new Date().toISOString()
    };
  },

  savePlayerProgress(caseId: string, progress: PlayerGameProgress): void {
    try {
      localStorage.setItem(getProgressKey(caseId), JSON.stringify(progress));
    } catch {
      // Ignore storage errors
    }
  },

  clearPlayerProgress(caseId: string): void {
    try {
      localStorage.removeItem(getProgressKey(caseId));
    } catch {
      // Ignore storage errors
    }
  },

  loadInspectorChat(caseId: string): StoredInspectorMessage[] {
    try {
      const raw = localStorage.getItem(`${LOCAL_CHAT_PREFIX}${caseId}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.slice(-30);
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  },

  saveInspectorChat(caseId: string, messages: StoredInspectorMessage[]): void {
    try {
      localStorage.setItem(`${LOCAL_CHAT_PREFIX}${caseId}`, JSON.stringify(messages.slice(-30)));
    } catch {
      // Ignore storage errors
    }
  },

  clearInspectorChat(caseId: string): void {
    try {
      localStorage.removeItem(`${LOCAL_CHAT_PREFIX}${caseId}`);
    } catch {
      // Ignore storage errors
    }
  }
};
