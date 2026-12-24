import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { ColdCaseItem } from '../types/case';
import {
  CaseGameConfig,
  DetectiveGender,
  GameDetectiveProfile,
  GameImageAsset,
  GameStep,
  GameSuspectEntry,
  InspectorVoiceName
} from '../types/game';
import { normalizeVoiceAge } from './inspectorVoice';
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

const MALE_VOICE_SET = new Set<InspectorVoiceName>(['Charon', 'Orus', 'Fenrir']);
const FEMALE_VOICE_SET = new Set<InspectorVoiceName>(['Kore', 'Aoede', 'Leda']);

function sanitizeDetectives(raw: unknown): GameDetectiveProfile[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 2)
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((d, idx) => {
      const gender: DetectiveGender = d.gender === 'female' ? 'female' : 'male';
      const rawVoice = typeof d.voiceName === 'string' ? (d.voiceName as InspectorVoiceName) : '';
      const validVoice: InspectorVoiceName =
        gender === 'female'
          ? FEMALE_VOICE_SET.has(rawVoice as InspectorVoiceName)
            ? (rawVoice as InspectorVoiceName)
            : 'Kore'
          : MALE_VOICE_SET.has(rawVoice as InspectorVoiceName)
            ? (rawVoice as InspectorVoiceName)
            : 'Charon';
      const defaultName =
        gender === 'female' ? 'Inspetora Responsável' : 'Inspetor Responsável';
      const profile: GameDetectiveProfile = {
        id: String(d.id || `detective_${idx + 1}`).slice(0, 60),
        name: String(d.name ?? '').trim().slice(0, 80) || defaultName,
        title:
          String(d.title ?? '').trim().slice(0, 140) ||
          'Divisão de Homicídios · Arquivo Central',
        photoUrl: String(d.photoUrl ?? '').trim().slice(0, 1000),
        gender,
        voiceName: validVoice,
        voiceAge: normalizeVoiceAge(d.voiceAge)
      };
      if (typeof d.objectPosition === 'string' && d.objectPosition.trim()) {
        profile.objectPosition = d.objectPosition.trim().slice(0, 40);
      }
      return profile;
    });
}

function sanitizeConfigForSave(config: CaseGameConfig) {
  const detectives = sanitizeDetectives(config.detectives);
  const base: {
    caseId: string;
    enabled: boolean;
    isPaid: boolean;
    caseNumber: string;
    caseTitle: string;
    mascotImageUrl: string;
    mascotObjectPosition: string;
    mascotName: string;
    mascotTitle: string;
    detectives?: GameDetectiveProfile[];
    estimatedDurationLabel: string;
    lineupImageUrl: string;
    steps: GameStep[];
    suspects: GameSuspectEntry[];
    questions: CaseGameConfig['questions'];
    solution: CaseGameConfig['solution'];
  } = {
    caseId: config.caseId.trim().slice(0, 128),
    enabled: Boolean(config.enabled),
    isPaid: Boolean(config.isPaid),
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
  if (detectives.length > 0) {
    base.detectives = detectives;
  }
  return base;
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
    isPaid: Boolean(data.isPaid),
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
    detectives: Array.isArray(data.detectives) ? sanitizeDetectives(data.detectives) : undefined,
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

function parseFirestoreGameGeneric(data: Record<string, unknown>, caseId: string): CaseGameConfig | null {
  if (data.enabled !== true) return null;
  const parsedDetectives = Array.isArray(data.detectives)
    ? sanitizeDetectives(data.detectives)
    : undefined;
  const solutionObj =
    data.solution && typeof data.solution === 'object'
      ? (data.solution as CaseGameConfig['solution'])
      : {
          culpritName: '',
          culpritRole: '',
          summary: '',
          howItHappened: '',
          motive: '',
          nonCulpritLies: '',
          closingMessage: '',
          scoreBands: []
        };
  return {
    caseId,
    enabled: true,
    isPaid: Boolean(data.isPaid),
    caseNumber: typeof data.caseNumber === 'string' ? data.caseNumber : 'CASO',
    caseTitle: typeof data.caseTitle === 'string' ? data.caseTitle : 'Dossiê Interativo',
    mascotImageUrl:
      typeof data.mascotImageUrl === 'string' && data.mascotImageUrl.trim()
        ? data.mascotImageUrl
        : '/assets/aistudio/98ea1f95-2ca5-4523-a37f-ebc1248ad91d_cd1aaaf5.png',
    mascotObjectPosition:
      typeof data.mascotObjectPosition === 'string' && data.mascotObjectPosition.trim()
        ? data.mascotObjectPosition
        : '50% 15%',
    mascotName: typeof data.mascotName === 'string' ? data.mascotName : 'Inspetor-Chefe',
    mascotTitle:
      typeof data.mascotTitle === 'string'
        ? data.mascotTitle
        : 'Divisão de Homicídios · Arquivo Central',
    detectives: parsedDetectives && parsedDetectives.length > 0 ? parsedDetectives : undefined,
    estimatedDurationLabel:
      typeof data.estimatedDurationLabel === 'string'
        ? data.estimatedDurationLabel
        : '60 a 120 min · Sem cronómetro',
    lineupImageUrl: typeof data.lineupImageUrl === 'string' ? data.lineupImageUrl : '',
    steps: Array.isArray(data.steps) ? (data.steps as GameStep[]) : [],
    suspects: Array.isArray(data.suspects) ? (data.suspects as GameSuspectEntry[]) : [],
    questions: Array.isArray(data.questions)
      ? (data.questions as CaseGameConfig['questions'])
      : [],
    solution: solutionObj,
    updatedAt: toIsoString(data.updatedAt)
  };
}

export const caseGameStorage = {
  /**
   * Synchronously resolves the initial game config:
   * - Built-in default or override for "A Página Virada"
   * - Local override (if enabled) for any other case saved as an interactive game
   */
  getInitialGameForCase(
    caseItem: Pick<ColdCaseItem, 'id' | 'caseNumber' | 'title'>
  ): CaseGameConfig | null {
    const local = readLocalOverride(caseItem.id);
    if (isPaginaViradaCase(caseItem)) {
      return local || createPaginaViradaDefaultGame(caseItem.id);
    }
    if (local && local.enabled) {
      return local;
    }
    return null;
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
   * Subscribes to live Firestore changes for any case's interactive game config.
   * Falls back to built-in default ONLY for "A Página Virada".
   */
  subscribeToCaseGame(
    caseItem: Pick<ColdCaseItem, 'id' | 'caseNumber' | 'title'>,
    onChange: (config: CaseGameConfig | null) => void
  ): () => void {
    const isPv = isPaginaViradaCase(caseItem);
    const fallback = isPv
      ? readLocalOverride(caseItem.id) || createPaginaViradaDefaultGame(caseItem.id)
      : (() => {
          const local = readLocalOverride(caseItem.id);
          return local && local.enabled ? local : null;
        })();

    onChange(fallback);

    if (!isValidFirestoreId(caseItem.id)) {
      return () => undefined;
    }

    try {
      return onSnapshot(
        doc(db, 'caseGames', caseItem.id),
        (snap) => {
          if (snap.exists()) {
            const raw = snap.data() as Record<string, unknown>;
            if (isPv) {
              onChange(parseFirestoreGame(raw, caseItem.id));
            } else {
              onChange(parseFirestoreGameGeneric(raw, caseItem.id));
            }
          } else {
            onChange(fallback);
          }
        },
        () => {
          // Silently keep fallback if /caseGames rules aren't published yet
          onChange(fallback);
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

    const previewPayload: Record<string, unknown> = {
      caseId: sanitized.caseId,
      enabled: sanitized.enabled,
      isPaid: sanitized.isPaid,
      caseNumber: sanitized.caseNumber,
      caseTitle: sanitized.caseTitle,
      mascotImageUrl: sanitized.mascotImageUrl,
      mascotObjectPosition: sanitized.mascotObjectPosition,
      mascotName: sanitized.mascotName,
      mascotTitle: sanitized.mascotTitle,
      estimatedDurationLabel: sanitized.estimatedDurationLabel,
      totalStepsCount: sanitized.steps.length,
      previewSteps: sanitized.steps.slice(0, 1),
      updatedAt: serverTimestamp()
    };
    if (sanitized.detectives && sanitized.detectives.length > 0) {
      previewPayload.detectives = sanitized.detectives;
    }

    try {
      await setDoc(doc(db, 'caseGames', sanitized.caseId), {
        ...sanitized,
        updatedAt: serverTimestamp()
      });
      // Mirror strictly Step-0 public preview (zero clues from steps 1+, suspects, quiz, or solution)
      let previewWarning: string | undefined;
      try {
        await setDoc(doc(db, 'caseGamePreviews', sanitized.caseId), previewPayload);
      } catch {
        previewWarning =
          'Jogo guardado, mas a prévia pública (/caseGamePreviews) requer publicar o ficheiro firestore.rules actualizado no Firebase.';
      }
      clearLocalOverride(sanitized.caseId);
      return {
        success: true,
        savedTo: 'firestore',
        ...(previewWarning ? { warning: previewWarning } : {})
      };
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = (err as { message?: string })?.message || '';
      writeLocalOverride(localSnapshot);

      if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
        // Older published firestore.rules may not yet whitelist `isPaid` or `detectives`.
        // Note: never silently mark a paid game public; warn admin to publish updated rules first.
        if (!sanitized.isPaid && sanitized.detectives && sanitized.detectives.length > 0) {
          const { detectives: _ignored, isPaid: _ignoredPaid, ...legacyPayload } = sanitized;
          try {
            await setDoc(doc(db, 'caseGames', sanitized.caseId), {
              ...legacyPayload,
              updatedAt: serverTimestamp()
            });
            return {
              success: true,
              savedTo: 'firestore',
              warning:
                'Jogo guardado na nuvem! A configuração completa de voz/dupla ficou guardada neste navegador; publique o firestore.rules atualizado no Firebase para sincronizar ambos os detetives em todos os dispositivos.'
            };
          } catch {
            // Fall through to local-only warning
          }
        }
        return {
          success: true,
          savedTo: 'local',
          warning: sanitized.isPaid
            ? 'Para proteger as pistas deste jogo pago na nuvem, publique as regras actualizadas (coleções /caseGames, /caseGamePreviews e /gameAccess) no ficheiro firestore.rules na Consola do Firebase.'
            : 'Alterações guardadas neste navegador! Para sincronizar em todos os dispositivos, publique as regras actualizadas (coleção /caseGames) no ficheiro firestore.rules na Consola do Firebase.'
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
   * Checks whether a verified Google user permanently owns interactive game access for a paid case.
   */
  async hasUserGameAccess(caseId: string, uid: string): Promise<boolean> {
    if (!isValidFirestoreId(caseId) || !uid) return false;
    try {
      const snap = await getDoc(doc(db, 'gameAccess', `${caseId}__${uid}`));
      return snap.exists();
    } catch {
      return false;
    }
  },

  /**
   * Loads the public Step-0 preview doc from /caseGamePreviews/{caseId}.
   * Contains zero clues from steps 1+, suspects, quiz, or solution.
   */
  async loadPreviewForCase(caseId: string): Promise<CaseGameConfig | null> {
    if (!isValidFirestoreId(caseId)) return null;
    try {
      const snap = await getDoc(doc(db, 'caseGamePreviews', caseId));
      if (!snap.exists()) return null;
      const data = snap.data() as Record<string, unknown>;
      if (data.enabled !== true) return null;
      const parsedDetectives = Array.isArray(data.detectives)
        ? sanitizeDetectives(data.detectives)
        : undefined;
      return {
        caseId,
        enabled: true,
        isPaid: Boolean(data.isPaid),
        isPreviewOnly: true,
        totalStepsCount:
          typeof data.totalStepsCount === 'number' && data.totalStepsCount >= 0
            ? Math.round(data.totalStepsCount)
            : 1,
        caseNumber: typeof data.caseNumber === 'string' ? data.caseNumber : 'CASO',
        caseTitle: typeof data.caseTitle === 'string' ? data.caseTitle : 'Dossiê Interativo',
        mascotImageUrl:
          typeof data.mascotImageUrl === 'string' && data.mascotImageUrl.trim()
            ? data.mascotImageUrl
            : '/assets/aistudio/98ea1f95-2ca5-4523-a37f-ebc1248ad91d_cd1aaaf5.png',
        mascotObjectPosition:
          typeof data.mascotObjectPosition === 'string' && data.mascotObjectPosition.trim()
            ? data.mascotObjectPosition
            : '50% 15%',
        mascotName: typeof data.mascotName === 'string' ? data.mascotName : 'Inspetor-Chefe',
        mascotTitle:
          typeof data.mascotTitle === 'string'
            ? data.mascotTitle
            : 'Divisão de Homicídios · Arquivo Central',
        detectives:
          parsedDetectives && parsedDetectives.length > 0 ? parsedDetectives : undefined,
        estimatedDurationLabel:
          typeof data.estimatedDurationLabel === 'string'
            ? data.estimatedDurationLabel
            : '60 a 120 min · Sem cronómetro',
        lineupImageUrl: '',
        steps: Array.isArray(data.previewSteps)
          ? (data.previewSteps as GameStep[]).slice(0, 1)
          : [],
        suspects: [],
        questions: [],
        solution: {
          culpritName: '',
          culpritRole: '',
          summary: '',
          howItHappened: '',
          motive: '',
          nonCulpritLies: '',
          closingMessage: '',
          scoreBands: []
        },
        updatedAt: toIsoString(data.updatedAt)
      };
    } catch {
      return null;
    }
  },

  /**
   * Fetches the full protected game document after the user has unlocked access or as admin.
   */
  async loadFullGameAfterUnlock(
    caseItem: Pick<ColdCaseItem, 'id' | 'caseNumber' | 'title'>
  ): Promise<CaseGameConfig | null> {
    if (!isValidFirestoreId(caseItem.id)) return null;
    try {
      const snap = await getDoc(doc(db, 'caseGames', caseItem.id));
      if (!snap.exists()) return null;
      const raw = snap.data() as Record<string, unknown>;
      return isPaginaViradaCase(caseItem)
        ? parseFirestoreGame(raw, caseItem.id)
        : parseFirestoreGameGeneric(raw, caseItem.id);
    } catch {
      return null;
    }
  },

  /**
   * Atomically redeems a single-use WhatsApp unlock code and binds permanent access
   * to the signed-in verified Google user (`gameAccess/{caseId}__{uid}`).
   */
  async redeemGameUnlockCode(
    caseId: string,
    rawCode: string
  ): Promise<{ ok: true } | { ok: false; error: string }> {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified) {
      return {
        ok: false,
        error: 'Entre primeiro com a sua conta Google para vincular o jogo para sempre ao seu perfil.'
      };
    }

    if (!isValidFirestoreId(caseId)) {
      return { ok: false, error: 'Identificador de caso inválido.' };
    }

    const trimmed = rawCode.trim();
    if (!trimmed) {
      return { ok: false, error: 'Introduza o código único recebido no WhatsApp.' };
    }

    // Check if the user already unlocked this case permanently
    const alreadyUnlocked = await this.hasUserGameAccess(caseId, fbUser.uid);
    if (alreadyUnlocked) {
      return { ok: true };
    }

    let codeHash = '';
    try {
      const resp = await fetch('/api/game/hash-unlock-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseId, code: trimmed })
      });
      const json = (await resp.json()) as { codeHash?: string; error?: string };
      if (!resp.ok || !json.codeHash) {
        return {
          ok: false,
          error: json.error || 'Não foi possível validar o formato deste código.'
        };
      }
      codeHash = json.codeHash;
    } catch {
      return {
        ok: false,
        error: 'Erro de ligação ao verificar o código. Tente novamente.'
      };
    }

    try {
      const codeRef = doc(db, 'purchaseCodes', codeHash);
      const codeSnap = await getDoc(codeRef);
      if (!codeSnap.exists()) {
        return {
          ok: false,
          error: 'Código inválido ou não corresponde a este caso. Confira os caracteres e tente novamente.'
        };
      }

      const codeData = codeSnap.data() as Record<string, unknown>;
      if (String(codeData.caseId || '') !== caseId) {
        return {
          ok: false,
          error: 'Este código pertence a outro caso. Verifique o caso seleccionado.'
        };
      }
      if (codeData.accessType === 'PDF') {
        return {
          ok: false,
          error: 'Este código refere-se apenas ao Dossiê em PDF e não inclui o Jogo Interativo.'
        };
      }
      if (codeData.used === true) {
        return {
          ok: false,
          error: 'Este código já foi utilizado anteriormente e não pode ser partilhado.'
        };
      }

      const purchaseId = String(codeData.purchaseId || '').trim();
      if (!purchaseId) {
        return { ok: false, error: 'Registo de compra incompleto para este código.' };
      }

      const accessId = `${caseId}__${fbUser.uid}`;
      const batch = writeBatch(db);
      batch.update(codeRef, {
        used: true,
        usedByUid: fbUser.uid,
        usedAt: serverTimestamp()
      });
      batch.set(doc(db, 'gameAccess', accessId), {
        id: accessId,
        caseId,
        ownerUid: fbUser.uid,
        codeHash,
        purchaseId,
        unlockedAt: serverTimestamp()
      });
      await batch.commit();

      return { ok: true };
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const msg = (err as { message?: string })?.message || '';
      if (code === 'permission-denied' || msg.toLowerCase().includes('permission')) {
        return {
          ok: false,
          error:
            'Não foi possível validar o código agora. Confirme que não foi utilizado e que as regras do Firestore estão actualizadas.'
        };
      }
      return {
        ok: false,
        error: 'Ocorreu um erro ao activar o seu código. Tente novamente.'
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
        try {
          await deleteDoc(doc(db, 'caseGamePreviews', caseId));
        } catch {
          // Ignore preview cleanup error on older rules
        }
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
