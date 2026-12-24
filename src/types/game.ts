export type GameStepKind =
  | 'cover_memo'
  | 'timeline'
  | 'victim'
  | 'crime_scene'
  | 'suspects'
  | 'autopsy'
  | 'forensics'
  | 'press'
  | 'cctv'
  | 'interviews'
  | 'quiz'
  | 'solution'
  | 'custom';

export interface GameImageAsset {
  id: string;
  url: string;
  label: string;
  caption: string;
  /** Optional crop focus CSS object-position (e.g. "78% 20%") */
  objectPosition?: string;
}

export interface GameTimelineEntry {
  time: string;
  event: string;
  source: string;
  highlight?: boolean;
}

export interface GameSuspectEntry {
  id: string;
  code: string; // "A", "B", "C", "D", "E"
  name: string;
  ageLabel: string;
  role: string;
  description: string;
  apparentMotive: string;
  alibi: string;
  lieClaim: string;
  documentFact: string;
  note?: string;
  /** Optional individual photo URL; when empty, shows the lineup crop */
  photoUrl?: string;
  /** Index (0-4) inside the lineup photo if no individual photoUrl */
  lineupIndex?: number;
}

export interface GameInterviewEntry {
  id: string;
  number: string; // "01".."06"
  name: string;
  role: string;
  transcript: string;
  highlight?: boolean;
}

export interface GameDocumentSection {
  heading: string;
  content: string;
}

export interface GameStep {
  id: string;
  order: number;
  kind: GameStepKind;
  docCode: string; // e.g. "MEMO", "DOC. A1"
  title: string;
  subtitle?: string;
  /** Dialogue spoken automatically by the trench-coat detective mascot */
  mascotSpeech: string;
  /** Optional short moody aside / tip from the detective */
  mascotNote?: string;
  /** Main narrative/body text on the document paper */
  bodyParagraphs: string[];
  /** Optional structured subsections (for autopsy, forensics, memos) */
  sections?: GameDocumentSection[];
  /** Optional images attached to this step (managed by admin!) */
  images: GameImageAsset[];
  /** Optional metadata rows (key/value pairs) */
  metaRows?: { label: string; value: string }[];
  /** Optional timeline entries */
  timeline?: GameTimelineEntry[];
  /** Optional interviews */
  interviews?: GameInterviewEntry[];
  /** Optional footer/technical note */
  footerNote?: string;
  /** Whether the document renders on cream archival paper */
  paperStyle?: 'dark' | 'cream' | 'cctv' | 'sealed';
}

export interface GameQuizOption {
  id: string;
  label: string;
}

export interface GameQuizQuestion {
  id: string;
  number: number;
  question: string;
  options: GameQuizOption[];
  correctOptionId: string;
  explanation: string;
}

export interface GameSolution {
  culpritName: string;
  culpritRole: string;
  summary: string;
  howItHappened: string;
  motive: string;
  nonCulpritLies: string;
  closingMessage: string;
  scoreBands: {
    min: number;
    max: number;
    title: string;
    message: string;
  }[];
}

export type DetectiveGender = 'male' | 'female';

export type InspectorVoiceAge = 'very_young' | 'young_adult' | 'adult' | 'senior';

export type InspectorVoiceName =
  | 'Charon'
  | 'Orus'
  | 'Fenrir'
  | 'Kore'
  | 'Aoede'
  | 'Leda';

export interface GameDetectiveProfile {
  id: string;
  name: string;
  title: string;
  photoUrl: string;
  objectPosition?: string;
  gender: DetectiveGender;
  voiceName: InspectorVoiceName;
  voiceAge?: InspectorVoiceAge;
}

export interface CaseGameConfig {
  caseId: string;
  enabled: boolean;
  /** When true, full clues & solution in /caseGames/{caseId} require admin or verified /gameAccess/{caseId}__{uid} */
  isPaid?: boolean;
  /** Client-side flag when only the public Step 0 preview is loaded */
  isPreviewOnly?: boolean;
  /** Total playable steps count reported in public preview metadata */
  totalStepsCount?: number;
  caseNumber: string;
  caseTitle: string;
  mascotImageUrl: string;
  mascotObjectPosition: string;
  mascotName: string;
  mascotTitle: string;
  /** Optional 1 or 2 lead detectives with individual gender and voice */
  detectives?: GameDetectiveProfile[];
  estimatedDurationLabel: string;
  lineupImageUrl: string;
  steps: GameStep[];
  suspects: GameSuspectEntry[];
  questions: GameQuizQuestion[];
  solution: GameSolution;
  updatedAt?: string;
}
