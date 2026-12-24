export type PublicationStatus = 'RASCUNHO' | 'EM_REVISAO' | 'AGENDADO' | 'PUBLICADO' | 'ARQUIVADO';

export type CaseDifficulty = 'Fácil' | 'Intermédio' | 'Normal' | 'Difícil' | 'Extremo' | 'Pericial';

export const CASE_CATEGORIES = [
  'Homicídio',
  'Assassinato em Série (Serial Killer)',
  'Assassinato em Massa / Massacre',
  'Homicídios Múltiplos',
  'Desaparecimento',
  'Desaparecimento Suspeito',
  'Sequestro',
  'Crime Passional',
  'Fraude & Roubo',
  'Conspiração',
  'Sobrenatural & Paranormal',
  'Outros Crimes & Investigações Especiais'
] as const;

export type CaseCategory = (typeof CASE_CATEGORIES)[number];

export interface VictimProfile {
  id?: string;
  name: string;
  age?: number | null;
  occupation: string;
  biography: string;
  circumstances?: string;
  crimeDate?: string;
  location?: string;
  photoUrl?: string;
}

export interface PublicEvidenceImage {
  id: string;
  title: string;
  imageUrl: string;
  caption: string;
  tag: string;
  isVisible?: boolean;
  order?: number;
}

export interface InvestigationDocument {
  id: string;
  title: string;
  category: 'Laudo Pericial' | 'Interrogatório' | 'Vestígios & Balística' | 'Câmara de Segurança' | 'Envelope Selado' | 'Evidência Oculta';
  previewSnippet: string;
  securityLevel: 'CONFIDENCIAL' | 'PARCIAL' | 'LACRADO';
}

export interface ConfidentialVault {
  pdfFileName?: string;
  pdfDataUrl?: string; // Stored privately, never served to public
  pdfFileSize?: string;
  culpritName: string;
  culpritMotive: string;
  howItHappened: string;
  brokenAlibiProof: string;
  stepByStepChronology: string[];
  adminPrivateNotes?: string;
}

export interface ColdCaseItem {
  id: string;
  caseNumber: string; // ex: "CASO #0407-B"
  title: string;
  subtitle: string;
  category: CaseCategory;
  status: PublicationStatus;
  scheduledAt?: string | null;
  featured: boolean;
  isPromotional?: boolean;
  coverImage: string;
  
  // Victim info (victim kept for backward compatibility; victims supports 0, 1 or N victims)
  victim: VictimProfile;
  victims?: VictimProfile[];

  // Crime context
  countryRegion?: string; // ex: "Angola", "Portugal", "Reino Unido", "Internacional"
  location: string;
  crimeDate: string;
  shortSummary: string; // for cards
  fullDescription: string; // for detail view
  
  // Game parameters
  difficulty: CaseDifficulty;
  estimatedDuration: string; // ex: "90 - 120 min"
  playerCount: string; // ex: "2–6 jogadores"
  minPlayers?: number;
  maxPlayers?: number;
  priceKz: number; // Preço do Dossiê em PDF (ex: 3500)
  /** Preço separado do Jogo Interativo no Site (opcional; se vazio, usa priceKz) */
  gamePriceKz?: number | null;

  // Public teaser evidence & investigation documents
  evidenceImages: PublicEvidenceImage[];
  investigationDocs?: InvestigationDocument[];
  includedItems: string[];

  // Confidential private vault (only admin can view / load privately)
  vault?: ConfidentialVault;

  // Public community rating summary (purchase-verified 1-5 stars)
  ratingAverage?: number;
  ratingCount?: number;

  createdAt: string;
  updatedAt: string;
}

export interface AdminUser {
  email: string;
  name: string;
  role: 'SUPER_ADMIN' | 'INVESTIGADOR_CHEFE';
  lastLogin: string;
}

export type PurchaseAccessType = 'PDF' | 'GAME' | 'BOTH';

export interface PurchaseRecord {
  id: string;
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  customerName: string;
  amountPaidKz: number;
  accessType?: PurchaseAccessType;
  codeHash: string;
  codeUsed: boolean;
  usedByUid?: string;
  usedAt?: string;
  createdByUid: string;
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreatedPurchaseResult {
  purchase: PurchaseRecord;
  evaluationCode: string;
}

export interface CreatePurchaseInput {
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  customerName?: string;
  amountPaidKz: number;
  accessType?: PurchaseAccessType;
}

export interface AdminRatingRecord {
  id: string;
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  authorUid?: string;
  authorName?: string;
  rating: number;
  createdAt: string;
  updatedAt?: string;
}

export interface VisitorGoogleUser {
  uid: string;
  name: string;
  photoUrl: string;
}

export interface CaseCommentRecord {
  id: string;
  caseId: string;
  caseNumber: string;
  caseTitle: string;
  authorUid: string;
  authorName: string;
  authorPhotoUrl: string;
  content: string;
  parentCommentId?: string;
  replyToCommentId?: string;
  replyToAuthorName?: string;
  createdAt: string;
}

export interface Suspect {
  id: string;
  name: string;
  age: number;
  role: string;
  photoUrl: string;
  relation: string;
  motive: string;
  alibi: string;
  contradiction: string;
  fingerprintsFound: boolean;
  testimony: string;
  psychReport: string;
}

export interface CCTVLogEntry {
  time?: string;
  timestamp?: string;
  camera: string;
  observation: string;
  anomaly?: boolean;
  flagAnomaly?: boolean;
}

export interface CaseDossier {
  caseNumber: string;
  title: string;
  location: string;
  date: string;
  victimName: string;
  victimAge: number;
  victimOccupation: string;
  caseSummary: string;
  medicalReport: {
    coroner: string;
    preliminaryFinding: string;
    timeOfIncident: string;
    substanceFound: string;
    details: string[];
    conclusion: string;
  };
  newsClipping: {
    newspaperName: string;
    headline: string;
    editionDate: string;
    article: string;
  };
  suspects: Suspect[];
  evidences?: any[];
  cctvLogs: CCTVLogEntry[];
  officialResolution?: {
    culpritId: string;
    culpritName: string;
    motive: string;
    timeline: string[];
    keyContradiction: string;
    howItHappened: string;
  };
  solution?: {
    culpritName: string;
    motiveSummary: string;
    howItHappened: string;
    keyFlawInAlibi: string;
    stepByStepDeduction: string[];
  };
  psychologicalReport?: any;
}
