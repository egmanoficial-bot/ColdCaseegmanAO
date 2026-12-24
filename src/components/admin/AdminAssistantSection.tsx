import React, { useMemo, useRef, useState } from 'react';
import {
  Bot,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Crop,
  Eye,
  FileText,
  FileUp,
  Gamepad2,
  ImagePlus,
  Loader2,
  Lock,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  UserCheck,
  Users,
  Volume2,
  X
} from 'lucide-react';
import {
  CASE_CATEGORIES,
  CaseCategory,
  CaseCommentRecord,
  CaseDifficulty,
  ColdCaseItem,
  PublicationStatus,
  PurchaseRecord,
  AdminRatingRecord,
  PublicEvidenceImage,
  VictimProfile,
  InvestigationDocument
} from '../../types/case';
import { authService } from '../../services/authService';
import { caseStorage } from '../../services/caseStorage';
import { caseGameStorage } from '../../services/caseGameStorage';
import {
  combineLocalDateAndTimeToIso,
  formatScheduledDateTimePt,
  getTodayLocalDateStr
} from '../../utils/schedule';
import { PdfImageCropper, CropTarget } from './PdfImageCropper';
import { AdminCasePreviewModal } from './AdminCasePreviewModal';
import { SafeImage } from '../SafeImage';
import {
  cropPdfRegionToJpegFile,
  extractTextFromPdfFile,
  openPdfDocumentForProcessing,
  renderPdfPagesAsJpegs,
  renderPdfThumbnailBatch
} from '../../utils/pdfClientExtract';
import { buildGameConfigFromDraft } from '../../utils/caseGameBuilder';
import { DEFAULT_MASCOT_IMAGE_URL } from '../../data/paginaViradaGame';
import { DetectiveGender, GameDetectiveProfile, InspectorVoiceName } from '../../types/game';
import {
  getDefaultVoiceForGender,
  getVoiceOptionsForGender,
  INSPECTOR_VOICE_AGE_OPTIONS,
  normalizeVoiceAge,
  requestInspectorTtsAudio
} from '../../services/inspectorVoice';

interface AdminAssistantSectionProps {
  cases: ColdCaseItem[];
  purchases: PurchaseRecord[];
  ratings: AdminRatingRecord[];
  comments: CaseCommentRecord[];
  onCasesUpdated: () => void;
  onNotify?: (message: string) => void;
}

interface DraftQuizQuestion {
  number: number;
  question: string;
  options: Array<{ id: string; label: string }>;
  correctOptionId: string;
  explanation: string;
}

interface AdminCaseDraft {
  clientCaseId: string;
  caseNumber: string;
  title: string;
  subtitle: string;
  category: CaseCategory;
  countryRegion: string;
  location: string;
  crimeDate: string;
  shortSummary: string;
  fullDescription: string;
  difficulty: CaseDifficulty;
  estimatedDuration: string;
  playerCount: string;
  minPlayers: number;
  maxPlayers: number;
  priceKz: number;
  gamePriceKz: number | null;
  isPromotional: boolean;
  featured: boolean;
  coverImage: string;
  victims: VictimProfile[];
  evidenceImages: PublicEvidenceImage[];
  investigationDocs: InvestigationDocument[];
  includedItems: string[];
  vault: {
    culpritName: string;
    culpritMotive: string;
    howItHappened: string;
    brokenAlibiProof: string;
    stepByStepChronology: string[];
    adminPrivateNotes: string;
  };
  quizQuestions: DraftQuizQuestion[];
  deliveryMode: 'pdf' | 'game';
  detectiveCount: 1 | 2;
  detectives: [GameDetectiveProfile, GameDetectiveProfile];
  detectiveImageUrl: string;
  detectiveName: string;
  detectiveTitle: string;
  status: PublicationStatus;
  scheduleDate: string;
  scheduleTime: string;
}

interface ProposedAction {
  id: string;
  type:
    | 'PATCH_DRAFT'
    | 'SET_QUIZ_QUESTIONS'
    | 'CREATE_CASE_FROM_DRAFT'
    | 'UPDATE_CASE'
    | 'SET_STATUS'
    | 'TOGGLE_FEATURED';
  label: string;
  description: string;
  targetCaseId?: string;
  targetCaseTitle?: string;
  status?: PublicationStatus;
  scheduledAtIso?: string | null;
  patch?: Record<string, unknown>;
  quizQuestions?: DraftQuizQuestion[];
  applied?: boolean;
  dismissed?: boolean;
}

interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  actions?: ProposedAction[];
  createdAt: string;
}

const DIFFICULTIES: CaseDifficulty[] = [
  'Fácil',
  'Intermédio',
  'Normal',
  'Difícil',
  'Extremo',
  'Pericial'
];

function createEmptyDraft(): AdminCaseDraft {
  return {
    clientCaseId: `case-${Date.now()}`,
    caseNumber: 'CASO #NOVO',
    title: '',
    subtitle: '',
    category: 'Homicídio',
    countryRegion: 'Angola',
    location: '',
    crimeDate: '',
    shortSummary: '',
    fullDescription: '',
    difficulty: 'Normal',
    estimatedDuration: '60 - 120 min',
    playerCount: '1–6 jogadores',
    minPlayers: 1,
    maxPlayers: 6,
    priceKz: 3500,
    gamePriceKz: null,
    isPromotional: false,
    featured: false,
    coverImage: '',
    victims: [],
    evidenceImages: [],
    investigationDocs: [],
    includedItems: [
      'Dossiê criminal completo em PDF',
      'Laudos periciais e depoimentos',
      'Envelope selado com solução oficial'
    ],
    vault: {
      culpritName: '',
      culpritMotive: '',
      howItHappened: '',
      brokenAlibiProof: '',
      stepByStepChronology: [],
      adminPrivateNotes: ''
    },
    quizQuestions: [],
    deliveryMode: 'pdf',
    detectiveCount: 1,
    detectives: [
      {
        id: 'detective-1',
        name: '',
        title: '',
        photoUrl: '',
        gender: 'male',
        voiceName: 'Charon',
        voiceAge: 'adult'
      },
      {
        id: 'detective-2',
        name: '',
        title: '',
        photoUrl: '',
        gender: 'female',
        voiceName: 'Kore',
        voiceAge: 'adult'
      }
    ],
    detectiveImageUrl: '',
    detectiveName: '',
    detectiveTitle: '',
    status: 'RASCUNHO',
    scheduleDate: getTodayLocalDateStr(),
    scheduleTime: '20:00'
  };
}

export const AdminAssistantSection: React.FC<AdminAssistantSectionProps> = ({
  cases,
  purchases,
  ratings,
  comments,
  onCasesUpdated,
  onNotify
}) => {
  const [studioTab, setStudioTab] = useState<'info' | 'crop' | 'vault' | 'publish'>('info');
  const [draft, setDraft] = useState<AdminCaseDraft>(() => createEmptyDraft());
  const [casePdfFile, setCasePdfFile] = useState<File | null>(null);
  const [solutionPdfName, setSolutionPdfName] = useState<string | null>(null);
  const [isParsingPdf, setIsParsingPdf] = useState<'case' | 'solution' | null>(null);
  const [parsingStatus, setParsingStatus] = useState<string>('');
  const [isCommitting, setIsCommitting] = useState(false);
  const [uploadingField, setUploadingField] = useState<'cover' | 'victim' | 'evidence' | null>(null);
  const [uploadingDetectiveIdx, setUploadingDetectiveIdx] = useState<number | null>(null);
  const [previewingVoiceIdx, setPreviewingVoiceIdx] = useState<number | null>(null);
  const [playingVoiceIdx, setPlayingVoiceIdx] = useState<number | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Olá, administrador. Envie o PDF de um caso (e, se tiver, o PDF da solução) para eu extrair toda a ficha automaticamente e preparar o recorte da capa e da foto da vítima. Também pode pedir para analisar vendas, alterar preços, publicar ou agendar qualquer caso do catálogo.',
      createdAt: new Date().toISOString()
    }
  ]);

  const casePdfInputRef = useRef<HTMLInputElement | null>(null);
  const solutionPdfInputRef = useRef<HTMLInputElement | null>(null);
  const coverUploadRef = useRef<HTMLInputElement | null>(null);
  const victimUploadRef = useRef<HTMLInputElement | null>(null);
  const evidenceUploadRef = useRef<HTMLInputElement | null>(null);
  const detectiveUploadRefs = useRef<[HTMLInputElement | null, HTMLInputElement | null]>([
    null,
    null
  ]);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const platformSnapshot = useMemo(() => {
    const totalRevenueKz = purchases.reduce((acc, p) => acc + (Number(p.amountPaidKz) || 0), 0);
    return {
      totalCases: cases.length,
      publishedCount: cases.filter((c) => c.status === 'PUBLICADO').length,
      scheduledCount: cases.filter((c) => c.status === 'AGENDADO').length,
      draftCount: cases.filter((c) => c.status === 'RASCUNHO').length,
      totalPurchases: purchases.length,
      totalRevenueKz,
      totalRatings: ratings.length,
      totalComments: comments.length,
      cases: cases.slice(0, 30).map((c) => ({
        id: c.id,
        caseNumber: c.caseNumber,
        title: c.title,
        category: c.category,
        status: c.status,
        scheduledAt: c.scheduledAt || null,
        priceKz: c.priceKz,
        isPromotional: Boolean(c.isPromotional),
        featured: Boolean(c.featured),
        difficulty: c.difficulty,
        countryRegion: c.countryRegion || '',
        ratingAverage: c.ratingAverage || 0,
        ratingCount: c.ratingCount || 0
      }))
    };
  }, [cases, purchases, ratings, comments]);

  const appendMessage = (msg: AssistantMessage) => {
    setMessages((prev) => [...prev, msg]);
    window.setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  const handleUploadPdf = async (file: File, mode: 'case' | 'solution') => {
    if (!file.type.includes('pdf') && !file.name.toLowerCase().endsWith('.pdf')) {
      setChatError('Selecione um ficheiro PDF válido.');
      return;
    }

    const token = await authService.getAuthToken();
    if (!token) {
      setChatError('Sessão de administrador expirada. Inicie sessão novamente.');
      return;
    }

    setChatError(null);
    setIsParsingPdf(mode);
    setParsingStatus('A preparar o PDF...');
    if (mode === 'case') setCasePdfFile(file);
    else setSolutionPdfName(file.name);

    const fileSizeMb = (file.size / (1024 * 1024)).toFixed(2);
    appendMessage({
      id: `u_pdf_${Date.now()}`,
      role: 'user',
      text:
        mode === 'case'
          ? `PDF do caso enviado: "${file.name}" (${fileSizeMb} MB). Extraia a estrutura completa.`
          : `PDF da solução enviado: "${file.name}" (${fileSizeMb} MB). Extraia o cofre privado e gere 6 perguntas equilibradas.`,
      createdAt: new Date().toISOString()
    });

    type ParsedDraftPayload = {
      caseNumber?: string;
      title?: string;
      subtitle?: string;
      category?: CaseCategory;
      countryRegion?: string;
      location?: string;
      crimeDate?: string;
      shortSummary?: string;
      fullDescription?: string;
      difficulty?: CaseDifficulty;
      estimatedDuration?: string;
      playerCount?: string;
      minPlayers?: number;
      maxPlayers?: number;
      priceKz?: number;
      isPromotional?: boolean;
      includedItems?: string[];
      victims?: VictimProfile[];
      investigationDocs?: Array<{
        title: string;
        category: InvestigationDocument['category'];
        previewSnippet: string;
        securityLevel: InvestigationDocument['securityLevel'];
      }>;
      vault?: Partial<AdminCaseDraft['vault']>;
      quizQuestions?: DraftQuizQuestion[];
      summaryMessage?: string;
    };

    try {
      let res: Response;
      let extractedCharCount = 0;
      let extractedText = '';
      let extractedPages = 1;

      try {
        const textRes = await extractTextFromPdfFile(file, (label) => setParsingStatus(label));
        extractedText = textRes.text;
        extractedPages = textRes.numPages;
        extractedCharCount = textRes.charCount;
      } catch (extractErr) {
        console.warn('Browser PDF text extraction failed, trying server fallback:', extractErr);
      }

      if (extractedCharCount >= 180) {
        // Fast path: send compact extracted text JSON (works for 50–500 MB photo-heavy PDFs)
        setParsingStatus(`A estruturar o dossiê (${extractedPages} págs.) com a IA...`);
        res = await fetch('/api/admin/assistant/parse-text', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            text: extractedText,
            numPages: extractedPages,
            mode,
            fileName: file.name
          })
        });
      } else if (file.size <= 20 * 1024 * 1024) {
        // Scanned/image-only PDF under 20 MB: send raw binary to server
        setParsingStatus(`PDF digitalizado (${fileSizeMb} MB) — a ler no servidor...`);
        res = await fetch(`/api/admin/assistant/parse-pdf?mode=${mode}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/pdf',
            'X-File-Name': encodeURIComponent(file.name),
            'X-Requested-With': 'XMLHttpRequest',
            Authorization: `Bearer ${token}`
          },
          body: file
        });
      } else {
        // Large scanned PDF (>20 MB): render compressed JPEG pages in browser to stay under HTTP limits
        const rendered = await renderPdfPagesAsJpegs(file, (label) => setParsingStatus(label));
        if (rendered.pages.length === 0) {
          setChatError('Não foi possível extrair texto nem imagens legíveis deste PDF.');
          return;
        }
        setParsingStatus(`A interpretar ${rendered.pages.length} páginas digitalizadas com a IA...`);
        res = await fetch('/api/admin/assistant/parse-pages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            pages: rendered.pages,
            totalPages: rendered.totalPages,
            mode,
            fileName: file.name
          })
        });
      }

      const rawText = await res.text();
      let data: { draft?: ParsedDraftPayload; error?: string } = {};
      try {
        data = JSON.parse(rawText) as { draft?: ParsedDraftPayload; error?: string };
      } catch {
        // Non-JSON response (e.g., proxy HTML 413/502/504)
      }

      if (!res.ok || !data.draft) {
        const fallbackMsg =
          res.status === 413
            ? 'O envio ultrapassou o limite HTTP do servidor/proxy para este ficheiro.'
            : res.status === 502 || res.status === 504
              ? `Tempo limite ou falha temporária do servidor (HTTP ${res.status}). Tente novamente.`
              : `Não foi possível ler este PDF (HTTP ${res.status}).`;
        setChatError(data.error || fallbackMsg);
        return;
      }

      const ext = data.draft;
      const extVault = ext.vault || {};
      const extVictims = Array.isArray(ext.victims) ? ext.victims : [];
      const extDocs = Array.isArray(ext.investigationDocs) ? ext.investigationDocs : [];
      const extItems = Array.isArray(ext.includedItems) ? ext.includedItems : [];
      const extQuiz = Array.isArray(ext.quizQuestions) ? ext.quizQuestions : [];

      let nextVictims: VictimProfile[] = [];
      let activeClientCaseId = draft.clientCaseId;

      if (mode === 'solution') {
        setDraft((prev) => {
          activeClientCaseId = prev.clientCaseId;
          nextVictims = prev.victims;
          return {
            ...prev,
            vault: {
              culpritName: extVault.culpritName || prev.vault.culpritName,
              culpritMotive: extVault.culpritMotive || prev.vault.culpritMotive,
              howItHappened: extVault.howItHappened || prev.vault.howItHappened,
              brokenAlibiProof: extVault.brokenAlibiProof || prev.vault.brokenAlibiProof,
              stepByStepChronology:
                Array.isArray(extVault.stepByStepChronology) &&
                extVault.stepByStepChronology.length > 0
                  ? extVault.stepByStepChronology
                  : prev.vault.stepByStepChronology,
              adminPrivateNotes: extVault.adminPrivateNotes || prev.vault.adminPrivateNotes
            },
            quizQuestions: extQuiz.length > 0 ? extQuiz : prev.quizQuestions
          };
        });
        setStudioTab('vault');
      } else {
        const mappedVictims =
          extVictims.length > 0
            ? extVictims.map((v, i) => ({
                ...v,
                id: `vic_${Date.now()}_${i}`,
                photoUrl: draft.victims[i]?.photoUrl || ''
              }))
            : draft.victims;
        nextVictims = mappedVictims;
        activeClientCaseId = draft.clientCaseId;

        setDraft((prev) => ({
          ...prev,
          caseNumber: ext.caseNumber || prev.caseNumber,
          title: ext.title || prev.title,
          subtitle: ext.subtitle || prev.subtitle,
          category: ext.category || prev.category,
          countryRegion: ext.countryRegion || prev.countryRegion,
          location: ext.location || prev.location,
          crimeDate: ext.crimeDate || prev.crimeDate,
          shortSummary: ext.shortSummary || prev.shortSummary,
          fullDescription: ext.fullDescription || prev.fullDescription,
          difficulty: ext.difficulty || prev.difficulty,
          estimatedDuration: ext.estimatedDuration || prev.estimatedDuration,
          playerCount: ext.playerCount || prev.playerCount,
          minPlayers: ext.minPlayers || prev.minPlayers,
          maxPlayers: ext.maxPlayers || prev.maxPlayers,
          priceKz: typeof ext.priceKz === 'number' ? ext.priceKz : prev.priceKz,
          isPromotional:
            typeof ext.isPromotional === 'boolean' ? ext.isPromotional : prev.isPromotional,
          includedItems: extItems.length > 0 ? extItems : prev.includedItems,
          victims: mappedVictims,
          investigationDocs: extDocs.map((d, i) => ({
            ...d,
            id: `doc_${Date.now()}_${i}`
          })),
          vault: extVault.culpritName
            ? {
                culpritName: extVault.culpritName || '',
                culpritMotive: extVault.culpritMotive || '',
                howItHappened: extVault.howItHappened || '',
                brokenAlibiProof: extVault.brokenAlibiProof || '',
                stepByStepChronology: Array.isArray(extVault.stepByStepChronology)
                  ? extVault.stepByStepChronology
                  : [],
                adminPrivateNotes: extVault.adminPrivateNotes || ''
              }
            : prev.vault,
          quizQuestions: extQuiz.length > 0 ? extQuiz : prev.quizQuestions
        }));

        // Autonomous AI visual photo detection, smart face/cover/evidence cropping, and Cloudinary upload
        let autoReport = '';
        try {
          interface DetectedPhotoItem {
            pageNumber: number;
            kind: 'cover' | 'victim' | 'evidence';
            victimName: string;
            title: string;
            tag: string;
            caption: string;
            confidence: number;
            box_2d: [number, number, number, number];
          }

          const opened = await openPdfDocumentForProcessing(file);
          try {
            const totalPdfPages = opened.doc.numPages;
            const maxScanPages = Math.min(totalPdfPages, 32);
            const batchSize = 4;
            const allDetections: DetectedPhotoItem[] = [];
            const victimNamesList = nextVictims.map((v) => v.name).filter(Boolean);

            for (let start = 1; start <= maxScanPages; start += batchSize) {
              const end = Math.min(maxScanPages, start + batchSize - 1);
              setParsingStatus(
                `A localizar fotos da capa, vítima e evidências (págs. ${start}–${end} de ${totalPdfPages})...`
              );
              const thumbs = await renderPdfThumbnailBatch(opened.doc, start, end);
              if (thumbs.length === 0) continue;

              const detectRes = await fetch('/api/admin/assistant/detect-photos', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'X-Requested-With': 'XMLHttpRequest',
                  Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                  pages: thumbs.map((t) => ({ pageNumber: t.pageNumber, base64: t.base64 })),
                  victimNames: victimNamesList,
                  mode,
                  fileName: file.name
                })
              });

              if (detectRes.ok) {
                const detJson = (await detectRes.json().catch(() => ({}))) as {
                  photos?: DetectedPhotoItem[];
                };
                if (Array.isArray(detJson.photos)) {
                  allDetections.push(...detJson.photos);
                }
              }
            }

            if (allDetections.length > 0) {
              // 1. Pick best cover (prefer higher confidence; slight boost to opening pages 1–2)
              const coverCandidates = allDetections
                .filter((d) => d.kind === 'cover')
                .sort((a, b) => {
                  const sa = a.confidence + (a.pageNumber <= 2 ? 0.12 : 0);
                  const sb = b.confidence + (b.pageNumber <= 2 ? 0.12 : 0);
                  return sb - sa;
                });
              const bestCover = coverCandidates[0] || null;

              // 2. Pick best face crop per victim (matched by name, or direct match if single victim)
              const norm = (s: string) =>
                s
                  .toLowerCase()
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .trim();

              const victimCandidates = allDetections
                .filter((d) => d.kind === 'victim')
                .sort((a, b) => b.confidence - a.confidence);

              const victimPickByIndex = new Map<number, DetectedPhotoItem>();
              const usedVictimDetections = new Set<DetectedPhotoItem>();

              nextVictims.forEach((vic, vi) => {
                const vn = norm(vic.name);
                if (!vn) return;
                const vTokens = vn.split(/\s+/).filter((t) => t.length >= 3);
                const match = victimCandidates.find((cand) => {
                  if (usedVictimDetections.has(cand)) return false;
                  const cn = norm(cand.victimName || cand.title);
                  if (!cn) return false;
                  return (
                    cn.includes(vn) ||
                    vn.includes(cn) ||
                    vTokens.some((tok) => cn.includes(tok))
                  );
                });
                if (match) {
                  victimPickByIndex.set(vi, match);
                  usedVictimDetections.add(match);
                }
              });

              // Fallback: assign remaining unmatched victim portrait photos to victims still lacking photos
              nextVictims.forEach((_vic, vi) => {
                if (victimPickByIndex.has(vi)) return;
                const nextCand = victimCandidates.find((c) => !usedVictimDetections.has(c));
                if (nextCand) {
                  victimPickByIndex.set(vi, nextCand);
                  usedVictimDetections.add(nextCand);
                }
              });

              // If PDF had a victim portrait even before any victim record existed
              const extraVictimPhoto =
                nextVictims.length === 0 && victimCandidates.length > 0
                  ? victimCandidates[0]
                  : null;

              // 3. Pick up to 6 distinct non-overlapping public evidence photos
              const overlaps = (a: DetectedPhotoItem, b: DetectedPhotoItem) => {
                if (a.pageNumber !== b.pageNumber) return false;
                const [ay1, ax1, ay2, ax2] = a.box_2d;
                const [by1, bx1, by2, bx2] = b.box_2d;
                const ix = Math.max(0, Math.min(ax2, bx2) - Math.max(ax1, bx1));
                const iy = Math.max(0, Math.min(ay2, by2) - Math.max(ay1, by1));
                const inter = ix * iy;
                const areaA = (ax2 - ax1) * (ay2 - ay1);
                return areaA > 0 && inter / areaA > 0.55;
              };

              const selectedEvidence: DetectedPhotoItem[] = [];
              const evidenceCandidates = allDetections
                .filter((d) => d.kind === 'evidence')
                .sort((a, b) => b.confidence - a.confidence);
              for (const cand of evidenceCandidates) {
                if (selectedEvidence.length >= 6) break;
                if (selectedEvidence.some((e) => overlaps(e, cand))) continue;
                selectedEvidence.push(cand);
              }

              // Crop & upload Cover
              let uploadedCoverUrl = '';
              if (bestCover) {
                setParsingStatus('A recortar a capa automaticamente e enviar para a nuvem...');
                const coverFile = await cropPdfRegionToJpegFile(
                  opened.doc,
                  bestCover.pageNumber,
                  bestCover.box_2d,
                  'cover',
                  'auto_capa'
                );
                if (coverFile) {
                  const resUp = await caseStorage.uploadPresentationImageWithMeta(
                    activeClientCaseId,
                    coverFile,
                    'cover'
                  );
                  uploadedCoverUrl = resUp.imageUrl;
                }
              }

              // Crop & upload Victim Face Portrait(s)
              const uploadedVictimUrls = new Map<number, string>();
              let victimCountUploaded = 0;
              for (const [vi, det] of victimPickByIndex.entries()) {
                const vicLabel = nextVictims[vi]?.name || `vítima ${vi + 1}`;
                setParsingStatus(`A recortar o rosto de ${vicLabel} e enviar para a nuvem...`);
                const vicFile = await cropPdfRegionToJpegFile(
                  opened.doc,
                  det.pageNumber,
                  det.box_2d,
                  'victim',
                  `auto_vitima_${vi + 1}`
                );
                if (vicFile) {
                  const resUp = await caseStorage.uploadPresentationImageWithMeta(
                    activeClientCaseId,
                    vicFile,
                    'evidence'
                  );
                  uploadedVictimUrls.set(vi, resUp.imageUrl);
                  victimCountUploaded += 1;
                }
              }

              let extraVictimRecord: VictimProfile | null = null;
              if (extraVictimPhoto) {
                setParsingStatus('A recortar o rosto da vítima e enviar para a nuvem...');
                const vf = await cropPdfRegionToJpegFile(
                  opened.doc,
                  extraVictimPhoto.pageNumber,
                  extraVictimPhoto.box_2d,
                  'victim',
                  'auto_vitima'
                );
                if (vf) {
                  const resUp = await caseStorage.uploadPresentationImageWithMeta(
                    activeClientCaseId,
                    vf,
                    'evidence'
                  );
                  extraVictimRecord = {
                    id: `vic_${Date.now()}`,
                    name: extraVictimPhoto.victimName || 'Vítima do Caso',
                    age: null,
                    occupation: '',
                    biography: '',
                    photoUrl: resUp.imageUrl
                  };
                  victimCountUploaded += 1;
                }
              }

              // Crop & upload Evidence Photos
              const uploadedEvidences: PublicEvidenceImage[] = [];
              for (let ei = 0; ei < selectedEvidence.length; ei++) {
                const ev = selectedEvidence[ei];
                setParsingStatus(
                  `A recortar evidência ${ei + 1} de ${selectedEvidence.length} e enviar para a nuvem...`
                );
                const evFile = await cropPdfRegionToJpegFile(
                  opened.doc,
                  ev.pageNumber,
                  ev.box_2d,
                  'evidence',
                  `auto_ev_${ei + 1}`
                );
                if (evFile) {
                  const resUp = await caseStorage.uploadPresentationImageWithMeta(
                    activeClientCaseId,
                    evFile,
                    'evidence'
                  );
                  uploadedEvidences.push({
                    id: `ev_${Date.now()}_${ei}`,
                    title: ev.title || `Evidência ${ei + 1}`,
                    imageUrl: resUp.imageUrl,
                    caption: ev.caption || `Recorte automático da página ${ev.pageNumber}`,
                    tag: (ev.tag || 'EVIDÊNCIA').toUpperCase().slice(0, 24),
                    isVisible: true,
                    order: ei
                  });
                }
              }

              setDraft((prev) => ({
                ...prev,
                coverImage: uploadedCoverUrl || prev.coverImage,
                victims: extraVictimRecord
                  ? [extraVictimRecord]
                  : prev.victims.map((v, i) => ({
                      ...v,
                      photoUrl: uploadedVictimUrls.get(i) || v.photoUrl
                    })),
                evidenceImages:
                  uploadedEvidences.length > 0
                    ? [...prev.evidenceImages, ...uploadedEvidences]
                    : prev.evidenceImages
              }));

              const summaryParts: string[] = [];
              if (uploadedCoverUrl) summaryParts.push('capa recortada');
              if (victimCountUploaded > 0) {
                summaryParts.push(
                  victimCountUploaded === 1
                    ? 'rosto da vítima recortado'
                    : `${victimCountUploaded} rostos de vítimas recortados`
                );
              }
              if (uploadedEvidences.length > 0) {
                summaryParts.push(
                  `${uploadedEvidences.length} evidência(s) enviada(s)`
                );
              }
              if (summaryParts.length > 0) {
                autoReport = `\n\nImagens automáticas concluídas: ${summaryParts.join(', ')} (guardadas na nuvem). Escolha abaixo se pretende guardar como Caso Normal (PDF) ou Jogo Interativo.`;
              }
            }
          } finally {
            await opened.destroy();
          }
        } catch (autoImgErr) {
          console.warn('Auto photo extraction warning:', autoImgErr);
          autoReport =
            '\n\n(Aviso: não foi possível concluir o recorte automático de todas as fotos; pode ajustar manualmente no separador "Recortar Fotos (PDF)".)';
        }

        setStudioTab('publish');
        // Always show complete visual preview automatically before anything is published or scheduled
        setIsPreviewOpen(true);
        appendMessage({
          id: `a_pdf_${Date.now()}`,
          role: 'assistant',
          text:
            (ext.summaryMessage ||
              'Dossiê completo preenchido no Estúdio ao lado!') +
            autoReport +
            '\n\nAbri automaticamente a pré-visualização completa para você validar tudo antes de guardar, agendar ou publicar.',
          createdAt: new Date().toISOString()
        });
        return;
      }

      appendMessage({
        id: `a_pdf_${Date.now()}`,
        role: 'assistant',
        text:
          ext.summaryMessage ||
          'Cofre privado e perguntas equilibradas extraídos no separador "Cofre & Perguntas".',
        createdAt: new Date().toISOString()
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : '';
      console.error('PDF upload/parse error:', err);
      setChatError(
        detail && detail !== 'Failed to fetch'
          ? `Falha ao ler o PDF: ${detail}`
          : 'Falha de ligação ao enviar o PDF. Tente novamente ou verifique se a internet/sessão está ativa.'
      );
    } finally {
      setIsParsingPdf(null);
      setParsingStatus('');
    }
  };

  const handleImageUploaded = (
    target: CropTarget,
    url: string,
    _permanent: boolean,
    labelHint?: string
  ) => {
    setDraft((prev) => {
      if (target === 'cover') {
        return { ...prev, coverImage: url };
      }
      if (target === 'victim') {
        if (prev.victims.length === 0) {
          return {
            ...prev,
            victims: [
              {
                id: `vic_${Date.now()}`,
                name: labelHint || 'Vítima',
                age: null,
                occupation: '',
                biography: '',
                photoUrl: url
              }
            ]
          };
        }
        const nextVictims = [...prev.victims];
        nextVictims[0] = { ...nextVictims[0], photoUrl: url };
        return { ...prev, victims: nextVictims };
      }
      const nextEv: PublicEvidenceImage = {
        id: `ev_${Date.now()}`,
        title: labelHint || `Evidência ${prev.evidenceImages.length + 1}`,
        imageUrl: url,
        caption: labelHint || 'Registo fotográfico de divulgação autorizada.',
        tag: 'EVIDÊNCIA',
        isVisible: true,
        order: prev.evidenceImages.length
      };
      return { ...prev, evidenceImages: [...prev.evidenceImages, nextEv] };
    });
  };

  const handleDirectImageUpload = async (file: File, target: CropTarget) => {
    setUploadingField(target);
    try {
      const result = await caseStorage.uploadPresentationImageWithMeta(
        draft.clientCaseId,
        file,
        target === 'cover' ? 'cover' : 'evidence'
      );
      handleImageUploaded(target, result.imageUrl, result.permanent, file.name.replace(/\.[^.]+$/, ''));
      onNotify?.(
        result.permanent
          ? 'Imagem enviada para o Cloudinary com sucesso.'
          : 'Imagem guardada em pré-visualização local temporária.'
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Erro ao carregar imagem.');
    } finally {
      setUploadingField(null);
    }
  };

  const updateDetectiveField = (
    idx: 0 | 1,
    patch: Partial<GameDetectiveProfile>
  ) => {
    setDraft((prev) => {
      const nextDetectives: [GameDetectiveProfile, GameDetectiveProfile] = [
        { ...prev.detectives[0] },
        { ...prev.detectives[1] }
      ];
      nextDetectives[idx] = { ...nextDetectives[idx], ...patch };
      return {
        ...prev,
        detectives: nextDetectives,
        detectiveImageUrl: nextDetectives[0].photoUrl,
        detectiveName: nextDetectives[0].name,
        detectiveTitle: nextDetectives[0].title
      };
    });
  };

  const handleDetectiveImageUpload = async (idx: 0 | 1, file: File) => {
    setUploadingDetectiveIdx(idx);
    setCommitError(null);
    try {
      const result = await caseStorage.uploadPresentationImageWithMeta(
        draft.clientCaseId,
        file,
        'evidence'
      );
      updateDetectiveField(idx, { photoUrl: result.imageUrl });
      onNotify?.(
        result.permanent
          ? `Foto do Detetive ${idx + 1} enviada para o Cloudinary.`
          : `Foto do Detetive ${idx + 1} guardada em pré-visualização local temporária.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao carregar imagem do detetive.';
      setCommitError(msg);
      onNotify?.(msg);
    } finally {
      setUploadingDetectiveIdx(null);
    }
  };

  const handlePreviewDetectiveVoice = async (idx: 0 | 1) => {
    if (voiceAudioRef.current) {
      voiceAudioRef.current.pause();
      voiceAudioRef.current = null;
    }
    if (playingVoiceIdx === idx) {
      setPlayingVoiceIdx(null);
      return;
    }
    const det = draft.detectives[idx];
    const displayName =
      det.name.trim() ||
      (det.gender === 'female' ? 'Inspetora Responsável' : 'Inspetor Responsável');
    const sample =
      det.gender === 'female'
        ? `Olá, sou a ${displayName}. Vamos analisar cada pista deste dossiê com atenção.`
        : `Olá, sou o ${displayName}. Vamos analisar cada pista deste dossiê com atenção.`;
    setPreviewingVoiceIdx(idx);
    try {
      const url = await requestInspectorTtsAudio(
        sample,
        det.voiceName,
        det.gender,
        normalizeVoiceAge(det.voiceAge)
      );
      const audio = new Audio(url);
      voiceAudioRef.current = audio;
      setPlayingVoiceIdx(idx);
      audio.onended = () => {
        if (voiceAudioRef.current === audio) {
          voiceAudioRef.current = null;
          setPlayingVoiceIdx(null);
        }
        URL.revokeObjectURL(url);
      };
      audio.onerror = () => {
        setPlayingVoiceIdx(null);
        URL.revokeObjectURL(url);
      };
      await audio.play();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Não foi possível reproduzir a voz.');
    } finally {
      setPreviewingVoiceIdx(null);
    }
  };

  const commitDraftToFirestore = async (
    targetStatus: PublicationStatus,
    overrideScheduledIso?: string | null
  ) => {
    setCommitError(null);
    if (!draft.title.trim()) {
      setCommitError('Defina o título do caso antes de gravar.');
      setStudioTab('info');
      return false;
    }

    let scheduledIso: string | null = null;
    if (targetStatus === 'AGENDADO') {
      scheduledIso =
        overrideScheduledIso || combineLocalDateAndTimeToIso(draft.scheduleDate, draft.scheduleTime);
      if (!scheduledIso || Number.isNaN(Date.parse(scheduledIso))) {
        setCommitError('Escolha uma data e hora válidas para o agendamento.');
        setStudioTab('publish');
        return false;
      }
      if (Date.parse(scheduledIso) <= Date.now()) {
        setCommitError('A data e hora de agendamento devem estar no futuro.');
        setStudioTab('publish');
        return false;
      }
    }

    const fallbackVictim: VictimProfile = draft.victims[0] || {
      name: '',
      age: null,
      occupation: '',
      biography: '',
      photoUrl: ''
    };

    setIsCommitting(true);
    try {
      const created = await caseStorage.createCase({
        clientCaseId: draft.clientCaseId,
        caseNumber: draft.caseNumber.trim() || 'CASO #NOVO',
        title: draft.title.trim(),
        subtitle: draft.subtitle.trim(),
        category: draft.category,
        status: targetStatus,
        scheduledAt: scheduledIso,
        featured: draft.featured,
        isPromotional: draft.isPromotional || draft.priceKz === 0,
        coverImage: draft.coverImage.trim(),
        victim: fallbackVictim,
        victims: draft.victims,
        countryRegion: draft.countryRegion.trim() || 'Internacional',
        location: draft.location.trim(),
        crimeDate: draft.crimeDate.trim(),
        shortSummary: draft.shortSummary.trim(),
        fullDescription: draft.fullDescription.trim(),
        difficulty: draft.difficulty,
        estimatedDuration: draft.estimatedDuration.trim() || '60 - 120 min',
        playerCount: draft.playerCount.trim() || '1–6 jogadores',
        minPlayers: draft.minPlayers,
        maxPlayers: draft.maxPlayers,
        priceKz: draft.isPromotional && draft.priceKz === 0 ? 0 : Math.max(0, Math.round(draft.priceKz)),
        gamePriceKz:
          draft.isPromotional && draft.priceKz === 0
            ? null
            : typeof draft.gamePriceKz === 'number' && draft.gamePriceKz >= 0
              ? Math.round(draft.gamePriceKz)
              : null,
        evidenceImages: draft.evidenceImages,
        investigationDocs: draft.investigationDocs,
        includedItems: draft.includedItems,
        vault: draft.vault.culpritName || draft.vault.howItHappened ? draft.vault : undefined
      });

      let gameNote = '';
      if (draft.deliveryMode === 'game') {
        const activeDetectives = draft.detectives.slice(0, draft.detectiveCount);
        const effectiveGamePrice =
          typeof draft.gamePriceKz === 'number' && draft.gamePriceKz >= 0
            ? draft.gamePriceKz
            : draft.priceKz;
        const isPaidGame = !(draft.isPromotional && draft.priceKz === 0) && effectiveGamePrice > 0;
        const gameCfg = buildGameConfigFromDraft(created.id, {
          ...draft,
          detectives: activeDetectives,
          isPaid: isPaidGame
        });
        const gameResult = await caseGameStorage.saveGameConfig(gameCfg);
        if (gameResult.savedTo === 'firestore') {
          gameNote = ' · Jogo Interativo ativado na nuvem!';
        } else if (gameResult.warning) {
          gameNote = ` · (${gameResult.warning})`;
        }
      }

      onCasesUpdated();
      const formatLabel = draft.deliveryMode === 'game' ? 'Jogo Interativo' : 'Caso Normal (PDF)';
      const statusMsg =
        targetStatus === 'PUBLICADO'
          ? `${formatLabel} "${created.title}" publicado diretamente no catálogo!${gameNote}`
          : targetStatus === 'AGENDADO' && scheduledIso
          ? `${formatLabel} "${created.title}" agendado para ${formatScheduledDateTimePt(scheduledIso)}!${gameNote}`
          : `${formatLabel} "${created.title}" guardado como ${targetStatus}.${gameNote}`;

      onNotify?.(statusMsg);
      appendMessage({
        id: `a_saved_${Date.now()}`,
        role: 'assistant',
        text: statusMsg,
        createdAt: new Date().toISOString()
      });

      setDraft(createEmptyDraft());
      setCasePdfFile(null);
      setSolutionPdfName(null);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao guardar o caso no Firestore.';
      setCommitError(msg);
      return false;
    } finally {
      setIsCommitting(false);
    }
  };

  const handleSendChat = async (preset?: string) => {
    const text = (preset ?? chatInput).trim();
    if (!text || isSending) return;
    setChatError(null);

    const token = await authService.getAuthToken();
    if (!token) {
      setChatError('Sessão expirada. Inicie sessão novamente.');
      return;
    }

    const userMsg: AssistantMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text,
      createdAt: new Date().toISOString()
    };
    const nextMsgs = [...messages, userMsg];
    setMessages(nextMsgs);
    if (!preset) setChatInput('');
    setIsSending(true);

    try {
      const resp = await fetch('/api/admin/assistant/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          message: text,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Luanda',
          platformSnapshot,
          activeDraft: {
            ...draft,
            evidenceImagesCount: draft.evidenceImages.length,
            hasCover: Boolean(draft.coverImage),
            hasVictimPhoto: Boolean(draft.victims[0]?.photoUrl)
          },
          history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text }))
        })
      });

      const data = (await resp.json().catch(() => ({}))) as {
        reply?: string;
        proposedActions?: ProposedAction[];
        error?: string;
      };
      if (!resp.ok || !data.reply) {
        setChatError(data.error || 'O assistente não conseguiu responder agora.');
        return;
      }

      appendMessage({
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        actions: data.proposedActions || [],
        createdAt: new Date().toISOString()
      });
    } catch {
      setChatError('Sem ligação ao servidor. Verifique a internet e tente novamente.');
    } finally {
      setIsSending(false);
    }
  };

  const handleConfirmAction = async (msgId: string, action: ProposedAction) => {
    try {
      if (action.type === 'PATCH_DRAFT' && action.patch) {
        const p = action.patch;
        setDraft((prev) => ({
          ...prev,
          caseNumber: typeof p.caseNumber === 'string' ? p.caseNumber : prev.caseNumber,
          title: typeof p.title === 'string' ? p.title : prev.title,
          subtitle: typeof p.subtitle === 'string' ? p.subtitle : prev.subtitle,
          category:
            typeof p.category === 'string' &&
            (CASE_CATEGORIES as readonly string[]).includes(p.category)
              ? (p.category as CaseCategory)
              : prev.category,
          countryRegion: typeof p.countryRegion === 'string' ? p.countryRegion : prev.countryRegion,
          location: typeof p.location === 'string' ? p.location : prev.location,
          crimeDate: typeof p.crimeDate === 'string' ? p.crimeDate : prev.crimeDate,
          shortSummary: typeof p.shortSummary === 'string' ? p.shortSummary : prev.shortSummary,
          fullDescription:
            typeof p.fullDescription === 'string' ? p.fullDescription : prev.fullDescription,
          difficulty:
            typeof p.difficulty === 'string' &&
            (DIFFICULTIES as readonly string[]).includes(p.difficulty)
              ? (p.difficulty as CaseDifficulty)
              : prev.difficulty,
          estimatedDuration:
            typeof p.estimatedDuration === 'string' ? p.estimatedDuration : prev.estimatedDuration,
          playerCount: typeof p.playerCount === 'string' ? p.playerCount : prev.playerCount,
          priceKz: typeof p.priceKz === 'number' ? Math.max(0, Math.round(p.priceKz)) : prev.priceKz,
          isPromotional: typeof p.isPromotional === 'boolean' ? p.isPromotional : prev.isPromotional,
          featured: typeof p.featured === 'boolean' ? p.featured : prev.featured,
          status:
            typeof p.status === 'string'
              ? (p.status as PublicationStatus)
              : prev.status
        }));
        onNotify?.('Alterações aplicadas ao rascunho no Estúdio.');
      } else if (action.type === 'SET_QUIZ_QUESTIONS' && action.quizQuestions?.length) {
        setDraft((prev) => ({ ...prev, quizQuestions: action.quizQuestions || [] }));
        setStudioTab('vault');
        onNotify?.('Perguntas equilibradas carregadas no separador "Cofre & Perguntas".');
      } else if (action.type === 'CREATE_CASE_FROM_DRAFT') {
        const ok = await commitDraftToFirestore(
          action.status || draft.status || 'RASCUNHO',
          action.scheduledAtIso || null
        );
        if (!ok) return;
      } else if (action.type === 'SET_STATUS' && action.targetCaseId && action.status) {
        const ok = await caseStorage.setCaseStatus(
          action.targetCaseId,
          action.status,
          action.scheduledAtIso || undefined
        );
        if (!ok) throw new Error('Não foi possível atualizar o status.');
        onCasesUpdated();
        onNotify?.(
          action.status === 'AGENDADO' && action.scheduledAtIso
            ? `Caso agendado para ${formatScheduledDateTimePt(action.scheduledAtIso)}.`
            : `Estado do caso atualizado para ${action.status}.`
        );
      } else if (action.type === 'UPDATE_CASE' && action.targetCaseId && action.patch) {
        await caseStorage.updateCase(action.targetCaseId, action.patch as Partial<ColdCaseItem>);
        onCasesUpdated();
        onNotify?.(`Caso "${action.targetCaseTitle || action.targetCaseId}" atualizado no Firestore.`);
      } else if (action.type === 'TOGGLE_FEATURED' && action.targetCaseId) {
        const res = await caseStorage.setFeaturedCase(action.targetCaseId);
        if (res.limitReached) {
          onNotify?.('Já existem 3 casos normais em destaque (máximo). Remova um primeiro.');
          return;
        }
        onCasesUpdated();
        onNotify?.(res.featured ? 'Caso destacado na página inicial.' : 'Destaque removido.');
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                actions: m.actions?.map((a) => (a.id === action.id ? { ...a, applied: true } : a))
              }
            : m
        )
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Erro ao executar a ação.');
    }
  };

  const handleDismissAction = (msgId: string, actionId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId
          ? {
              ...m,
              actions: m.actions?.map((a) => (a.id === actionId ? { ...a, dismissed: true } : a))
            }
          : m
      )
    );
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* LEFT: AI Admin Command Chat & PDF Dropzone */}
      <div className="xl:col-span-5 rounded-xl bg-[#111216] border border-stone-800/90 flex flex-col overflow-hidden min-h-[680px] max-h-[820px]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-800 bg-[#0C0D11] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-red-950/70 border border-red-700/60 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-red-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-cinzel font-bold text-[#F2EFE9] truncate">
                Assistente Administrativo IA
              </h2>
              <p className="text-[10px] font-mono text-stone-400 truncate">
                {cases.length} casos · {purchases.length} vendas · Exclusivo do administrador
              </p>
            </div>
          </div>
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
        </div>

        {/* PDF Upload Bar */}
        <div className="px-4 py-3 border-b border-stone-800/90 bg-[#0E0F14] grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            ref={casePdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadPdf(f, 'case');
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={isParsingPdf !== null}
            onClick={() => casePdfInputRef.current?.click()}
            className="px-3 py-2 rounded-lg border border-red-800/70 bg-red-950/30 hover:bg-red-950/60 disabled:opacity-50 text-xs font-mono text-red-200 flex items-center justify-center gap-2 cursor-pointer truncate"
          >
            {isParsingPdf === 'case' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <FileUp className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{casePdfFile ? casePdfFile.name : 'Enviar PDF do Caso'}</span>
          </button>

          <input
            ref={solutionPdfInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadPdf(f, 'solution');
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={isParsingPdf !== null}
            onClick={() => solutionPdfInputRef.current?.click()}
            className="px-3 py-2 rounded-lg border border-amber-800/70 bg-amber-950/25 hover:bg-amber-950/50 disabled:opacity-50 text-xs font-mono text-amber-200 flex items-center justify-center gap-2 cursor-pointer truncate"
          >
            {isParsingPdf === 'solution' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Lock className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{solutionPdfName ? solutionPdfName : 'PDF da Solução'}</span>
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3">
          {messages.map((msg) => (
            <div key={msg.id} className="space-y-2">
              <div
                className={`rounded-lg px-3.5 py-2.5 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'ml-8 bg-[#1E1414] border border-red-800/60 text-[#F2EFE9]'
                    : 'mr-4 bg-[#16171E] border border-stone-800 text-stone-200'
                }`}
              >
                <div className="text-[9px] font-mono uppercase tracking-wider text-stone-500 mb-1">
                  {msg.role === 'user' ? 'Administrador' : 'Assistente IA'}
                </div>
                <p className="whitespace-pre-wrap">{msg.text}</p>
              </div>

              {msg.actions && msg.actions.length > 0 && (
                <div className="mr-4 space-y-2">
                  {msg.actions.map((action) => (
                    <div
                      key={action.id}
                      className={`rounded-lg border p-3 space-y-2 text-xs ${
                        action.applied
                          ? 'bg-emerald-950/25 border-emerald-800/60'
                          : action.dismissed
                          ? 'bg-stone-900/40 border-stone-800 opacity-60'
                          : 'bg-[#12141B] border-amber-700/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="text-[10px] font-mono uppercase font-bold text-amber-300">
                            {action.label}
                          </div>
                          <p className="text-stone-300 text-[11px] leading-snug">
                            {action.description}
                          </p>
                          {action.scheduledAtIso && (
                            <div className="text-[10px] font-mono text-sky-300 flex items-center gap-1 pt-0.5">
                              <Clock className="w-3 h-3" />
                              {formatScheduledDateTimePt(action.scheduledAtIso)}
                            </div>
                          )}
                        </div>
                        {action.applied && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                      </div>

                      {!action.applied && !action.dismissed && (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleConfirmAction(msg.id, action)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-mono font-bold uppercase cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            Confirmar e Executar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDismissAction(msg.id, action.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-stone-800 hover:bg-stone-700 text-stone-300 text-[10px] font-mono cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                            Ignorar
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}

          {(isSending || isParsingPdf) && (
            <div className="mr-4 rounded-lg px-3.5 py-2.5 bg-[#16171E] border border-stone-800 text-xs font-mono text-amber-300 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>
                {isParsingPdf
                  ? parsingStatus || 'A ler o PDF e a estruturar o dossiê completo...'
                  : 'A analisar a plataforma...'}
              </span>
            </div>
          )}

          {chatError && (
            <div className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-xs font-mono text-red-200">
              {chatError}
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Quick Prompts */}
        <div className="px-4 py-2 border-t border-stone-800/80 bg-[#0D0E12] flex flex-wrap gap-1.5">
          {[
            'Analisar vendas e catálogo',
            'Reescrever resumo com suspense',
            'Gerar 6 perguntas equilibradas',
            'Sugerir preço ideal'
          ].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleSendChat(prompt)}
              className="px-2.5 py-1 rounded-md border border-stone-700 bg-[#15161D] hover:border-amber-500 text-[10px] font-mono text-stone-300 hover:text-white cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Chat Input */}
        <div className="p-3 border-t border-stone-800 bg-[#0B0C10] flex items-end gap-2">
          <textarea
            rows={2}
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSendChat();
              }
            }}
            maxLength={1500}
            placeholder="Ex.: Muda o preço do caso X para 4000 Kz e agenda para sexta às 20h..."
            className="flex-1 rounded-lg bg-[#121319] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-amber-500 resize-none"
          />
          <button
            type="button"
            disabled={isSending || !chatInput.trim()}
            onClick={() => handleSendChat()}
            aria-label="Enviar instrução ao assistente"
            className="h-10 px-4 rounded-lg bg-red-700 hover:bg-red-600 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* RIGHT: Editable Case Draft Studio + PDF Page Cropper + Commit Bar */}
      <div className="xl:col-span-7 rounded-xl bg-[#111216] border border-stone-800/90 flex flex-col overflow-hidden">
        {/* Studio Tabs */}
        <div className="px-4 py-3 border-b border-stone-800 bg-[#0C0D11] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'info', label: 'Ficha do Caso', icon: FileText },
                { id: 'crop', label: 'Recortar Fotos (PDF)', icon: Crop },
                { id: 'vault', label: `Cofre & Perguntas (${draft.quizQuestions.length})`, icon: Lock },
                { id: 'publish', label: 'Publicar / Agendar', icon: CalendarClock }
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStudioTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono uppercase tracking-wider cursor-pointer ${
                    studioTab === t.id
                      ? 'bg-red-700 text-white font-bold'
                      : 'bg-[#17181E] text-stone-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setDraft(createEmptyDraft());
              setCasePdfFile(null);
              setSolutionPdfName(null);
              setCommitError(null);
            }}
            className="text-[10px] font-mono text-stone-400 hover:text-red-400 cursor-pointer"
          >
            Novo Rascunho
          </button>
        </div>

        {/* Studio Body */}
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[650px]">
          {studioTab === 'info' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-stone-400">Número</label>
                  <input
                    value={draft.caseNumber}
                    onChange={(e) => setDraft({ ...draft, caseNumber: e.target.value })}
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs font-mono text-[#F2EFE9]"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-[10px] font-mono uppercase text-stone-400">Título do Caso</label>
                  <input
                    value={draft.title}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    placeholder="Ex.: O Último Jantar em Miramar"
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-stone-400">Subtítulo</label>
                  <input
                    value={draft.subtitle}
                    onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-stone-400">Categoria</label>
                  <select
                    value={draft.category}
                    onChange={(e) => setDraft({ ...draft, category: e.target.value as CaseCategory })}
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                  >
                    {CASE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className={`grid grid-cols-2 ${draft.deliveryMode === 'game' ? 'sm:grid-cols-5' : 'sm:grid-cols-4'} gap-3`}>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-stone-400">
                    {draft.deliveryMode === 'game' ? 'Preço PDF (Kz)' : 'Preço (Kz)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={draft.priceKz}
                    onChange={(e) =>
                      setDraft({ ...draft, priceKz: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs font-mono text-[#F2EFE9]"
                  />
                </div>
                {draft.deliveryMode === 'game' && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono uppercase text-amber-400">Preço Jogo (Kz)</label>
                    <input
                      type="number"
                      min={0}
                      value={draft.gamePriceKz ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        setDraft({
                          ...draft,
                          gamePriceKz: raw === '' ? null : Math.max(0, Number(raw) || 0)
                        });
                      }}
                      placeholder={`${draft.priceKz} (igual PDF)`}
                      className="w-full rounded-lg bg-[#0A0A0E] border border-amber-700/70 px-3 py-2 text-xs font-mono text-amber-300"
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-stone-400">Dificuldade</label>
                  <select
                    value={draft.difficulty}
                    onChange={(e) =>
                      setDraft({ ...draft, difficulty: e.target.value as CaseDifficulty })
                    }
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                  >
                    {DIFFICULTIES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-stone-400">País / Região</label>
                  <input
                    value={draft.countryRegion}
                    onChange={(e) => setDraft({ ...draft, countryRegion: e.target.value })}
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-stone-400">Data do Crime</label>
                  <input
                    value={draft.crimeDate}
                    onChange={(e) => setDraft({ ...draft, crimeDate: e.target.value })}
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-[10px] font-mono uppercase text-stone-400">Local</label>
                  <input
                    value={draft.location}
                    onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-stone-400">Duração</label>
                  <input
                    value={draft.estimatedDuration}
                    onChange={(e) => setDraft({ ...draft, estimatedDuration: e.target.value })}
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase text-stone-400">
                  Resumo Curto (cartão público — sem spoilers)
                </label>
                <textarea
                  rows={2}
                  value={draft.shortSummary}
                  onChange={(e) => setDraft({ ...draft, shortSummary: e.target.value })}
                  className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono uppercase text-stone-400">
                  Descrição Completa (sem spoilers)
                </label>
                <textarea
                  rows={4}
                  value={draft.fullDescription}
                  onChange={(e) => setDraft({ ...draft, fullDescription: e.target.value })}
                  className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                />
              </div>

              {draft.victims.length > 0 && (
                <div className="rounded-lg border border-stone-800 bg-[#0D0E12] p-3.5 space-y-2">
                  <div className="text-[10px] font-mono uppercase font-bold text-amber-400">
                    Vítimas Extraídas ({draft.victims.length})
                  </div>
                  <div className="space-y-1.5 text-xs text-stone-300">
                    {draft.victims.map((v, idx) => (
                      <div key={v.id || idx} className="flex items-center justify-between gap-2">
                        <span>
                          <strong>{v.name}</strong>
                          {v.age ? `, ${v.age} anos` : ''} — {v.occupation || 'Sem profissão'}
                        </span>
                        <span className="text-[10px] font-mono text-stone-500">
                          {v.photoUrl ? 'Com foto' : 'Sem foto'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {studioTab === 'crop' && (
            <div className="space-y-5">
              {/* Previews of Cover, Victim & Evidence */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg border border-stone-800 bg-[#0A0A0E] p-2.5 space-y-2">
                  <div className="text-[10px] font-mono uppercase text-red-400 font-bold">Capa</div>
                  <div className="aspect-[4/3] bg-black rounded overflow-hidden">
                    {draft.coverImage ? (
                      <SafeImage src={draft.coverImage} alt="Capa" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-stone-600">
                        Sem capa
                      </div>
                    )}
                  </div>
                  <input
                    ref={coverUploadRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleDirectImageUpload(f, 'cover');
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingField === 'cover'}
                    onClick={() => coverUploadRef.current?.click()}
                    className="w-full py-1.5 rounded bg-stone-800 hover:bg-stone-700 text-[10px] font-mono text-stone-200 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    Enviar ficheiro
                  </button>
                </div>

                <div className="rounded-lg border border-stone-800 bg-[#0A0A0E] p-2.5 space-y-2">
                  <div className="text-[10px] font-mono uppercase text-amber-400 font-bold">
                    Foto da Vítima
                  </div>
                  <div className="aspect-[4/3] bg-black rounded overflow-hidden">
                    {draft.victims[0]?.photoUrl ? (
                      <SafeImage
                        src={draft.victims[0].photoUrl}
                        alt="Vítima"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-stone-600">
                        Sem foto
                      </div>
                    )}
                  </div>
                  <input
                    ref={victimUploadRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleDirectImageUpload(f, 'victim');
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingField === 'victim'}
                    onClick={() => victimUploadRef.current?.click()}
                    className="w-full py-1.5 rounded bg-stone-800 hover:bg-stone-700 text-[10px] font-mono text-stone-200 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" />
                    Enviar ficheiro
                  </button>
                </div>

                <div className="rounded-lg border border-stone-800 bg-[#0A0A0E] p-2.5 space-y-2">
                  <div className="text-[10px] font-mono uppercase text-stone-300 font-bold">
                    Evidências ({draft.evidenceImages.length})
                  </div>
                  <div className="aspect-[4/3] bg-black rounded overflow-auto p-1 grid grid-cols-2 gap-1">
                    {draft.evidenceImages.length === 0 ? (
                      <div className="col-span-2 flex items-center justify-center text-[10px] font-mono text-stone-600">
                        Nenhuma
                      </div>
                    ) : (
                      draft.evidenceImages.map((ev) => (
                        <div key={ev.id} className="relative group rounded overflow-hidden">
                          <SafeImage src={ev.imageUrl} alt={ev.title} className="w-full h-12 object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                evidenceImages: prev.evidenceImages.filter((item) => item.id !== ev.id)
                              }))
                            }
                            className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/80 text-red-400 opacity-0 group-hover:opacity-100 cursor-pointer"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                  <input
                    ref={evidenceUploadRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleDirectImageUpload(f, 'evidence');
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingField === 'evidence'}
                    onClick={() => evidenceUploadRef.current?.click()}
                    className="w-full py-1.5 rounded bg-stone-800 hover:bg-stone-700 text-[10px] font-mono text-stone-200 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ImagePlus className="w-3 h-3" />
                    Adicionar foto
                  </button>
                </div>
              </div>

              <PdfImageCropper
                pdfFile={casePdfFile}
                draftCaseId={draft.clientCaseId}
                onImageUploaded={handleImageUploaded}
                onNotify={onNotify}
              />
            </div>
          )}

          {studioTab === 'vault' && (
            <div className="space-y-5">
              <div className="rounded-lg border border-red-900/70 bg-red-950/20 p-4 space-y-3">
                <div className="text-xs font-mono font-bold uppercase text-red-400 flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5" />
                  Cofre Privado (visível apenas para o administrador)
                </div>
                <div className="space-y-2">
                  <input
                    value={draft.vault.culpritName}
                    onChange={(e) =>
                      setDraft({ ...draft, vault: { ...draft.vault, culpritName: e.target.value } })
                    }
                    placeholder="Nome do culpado"
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                  />
                  <textarea
                    rows={2}
                    value={draft.vault.culpritMotive}
                    onChange={(e) =>
                      setDraft({ ...draft, vault: { ...draft.vault, culpritMotive: e.target.value } })
                    }
                    placeholder="Motivo real do crime"
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                  />
                  <textarea
                    rows={3}
                    value={draft.vault.howItHappened}
                    onChange={(e) =>
                      setDraft({ ...draft, vault: { ...draft.vault, howItHappened: e.target.value } })
                    }
                    placeholder="Como aconteceu / método"
                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-mono font-bold uppercase text-amber-400">
                    Perguntas Equilibradas ({draft.quizQuestions.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      handleSendChat(
                        'Gera 6 perguntas equilibradas para este rascunho onde todas as opções tenham comprimento e nível de detalhe muito parecidos para não ser óbvio qual é a correta.'
                      )
                    }
                    className="text-[10px] font-mono text-amber-300 hover:underline cursor-pointer"
                  >
                    Gerar com IA →
                  </button>
                </div>

                {draft.quizQuestions.length === 0 ? (
                  <p className="text-xs font-mono text-stone-500">
                    Envie o PDF da solução ou peça no chat para gerar perguntas equilibradas.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {draft.quizQuestions.map((q, qi) => (
                      <div
                        key={qi}
                        className="rounded-lg border border-stone-800 bg-[#0D0E12] p-3.5 space-y-2 text-xs"
                      >
                        <div className="font-bold text-[#F2EFE9]">
                          {q.number}. {q.question}
                        </div>
                        <div className="space-y-1">
                          {q.options.map((opt) => {
                            const isRight = opt.id === q.correctOptionId;
                            return (
                              <div
                                key={opt.id}
                                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border text-[11px] ${
                                  isRight
                                    ? 'bg-emerald-950/35 border-emerald-800 text-emerald-200'
                                    : 'bg-[#121319] border-stone-800 text-stone-300'
                                }`}
                              >
                                <span>
                                  <strong>{opt.id.toUpperCase()}.</strong> {opt.label}
                                </span>
                                <span className="shrink-0 font-mono text-[9px] text-stone-500 tabular-nums">
                                  {opt.label.length} car.
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {studioTab === 'publish' && (
            <div className="space-y-5">
              {/* Modo de Entrega: Caso Normal (PDF) vs Jogo Interativo */}
              <div className="rounded-lg border border-stone-800 bg-[#0D0E12] p-4 space-y-3">
                <div className="text-xs font-mono font-bold uppercase text-stone-200">
                  Formato do Caso ao Guardar
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, deliveryMode: 'pdf' })}
                    className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                      draft.deliveryMode === 'pdf'
                        ? 'border-red-600 bg-red-950/35 text-[#F2EFE9]'
                        : 'border-stone-800 bg-[#121319] text-stone-400 hover:border-stone-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase">
                      <FileText className="w-4 h-4 text-red-400" />
                      <span>Caso Normal (PDF)</span>
                    </div>
                    <p className="text-[11px] text-stone-400 mt-1">
                      Entrega tradicional do dossiê em PDF via WhatsApp.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, deliveryMode: 'game' })}
                    className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                      draft.deliveryMode === 'game'
                        ? 'border-amber-500 bg-amber-950/30 text-[#F2EFE9]'
                        : 'border-stone-800 bg-[#121319] text-stone-400 hover:border-stone-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase">
                      <Gamepad2 className="w-4 h-4 text-amber-400" />
                      <span>Jogo Interativo</span>
                    </div>
                    <p className="text-[11px] text-stone-400 mt-1">
                      Guarda no catálogo e cria o jogo jogável com inspetor IA e perguntas.
                    </p>
                  </button>
                </div>

                {/* Personalização opcional de 1 ou 2 Detetive(s) Responsável(is) com sexo e voz */}
                {draft.deliveryMode === 'game' && (
                  <div className="mt-3 rounded-lg border border-amber-700/60 bg-[#14110B] p-4 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase text-amber-300">
                        <UserCheck className="w-4 h-4" />
                        <span>Detetive(s) Responsável(is) (Opcional)</span>
                      </div>
                      <div className="inline-flex rounded-lg border border-amber-700/60 bg-[#0A0A0E] p-0.5">
                        <button
                          type="button"
                          onClick={() => setDraft((prev) => ({ ...prev, detectiveCount: 1 }))}
                          className={`px-2.5 py-1 rounded text-[10px] font-mono font-bold uppercase cursor-pointer transition-colors ${
                            draft.detectiveCount === 1
                              ? 'bg-amber-600 text-black'
                              : 'text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          1 Detetive
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraft((prev) => ({ ...prev, detectiveCount: 2 }))}
                          className={`px-2.5 py-1 rounded text-[10px] font-mono font-bold uppercase cursor-pointer transition-colors inline-flex items-center gap-1 ${
                            draft.detectiveCount === 2
                              ? 'bg-amber-600 text-black'
                              : 'text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          <Users className="w-3 h-3" />
                          <span>2 Detetives</span>
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-stone-400">
                      Escolha a foto, o sexo e a voz de cada responsável. Se omitir o nome, será usado automaticamente{' '}
                      <strong className="text-stone-200">Inspetor Responsável</strong> ou{' '}
                      <strong className="text-stone-200">Inspetora Responsável</strong>.
                    </p>

                    <div className="space-y-3">
                      {([0, 1] as const).slice(0, draft.detectiveCount).map((idx) => {
                        const det = draft.detectives[idx];
                        const voiceOptions = getVoiceOptionsForGender(det.gender);
                        const defaultNamePlaceholder =
                          det.gender === 'female' ? 'Inspetora Responsável' : 'Inspetor Responsável';
                        return (
                          <div
                            key={det.id}
                            className="rounded-lg border border-stone-800 bg-[#0D0E12] p-3.5 flex flex-col sm:flex-row gap-4 items-start"
                          >
                            <div className="flex flex-col items-center gap-2 shrink-0">
                              <div className="text-[9px] font-mono uppercase tracking-wider text-amber-400">
                                Detetive {idx + 1}
                              </div>
                              <SafeImage
                                src={det.photoUrl || DEFAULT_MASCOT_IMAGE_URL}
                                alt={det.name.trim() || defaultNamePlaceholder}
                                className="w-20 h-24 rounded-lg object-cover object-top border border-amber-600/70 bg-[#0A0A0E]"
                              />
                              <input
                                ref={(el) => {
                                  detectiveUploadRefs.current[idx] = el;
                                }}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) void handleDetectiveImageUpload(idx, f);
                                  e.target.value = '';
                                }}
                              />
                              <button
                                type="button"
                                disabled={uploadingDetectiveIdx === idx}
                                onClick={() => detectiveUploadRefs.current[idx]?.click()}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-amber-700 bg-amber-950/50 hover:bg-amber-900/60 text-[10px] font-mono font-bold uppercase text-amber-200 cursor-pointer disabled:opacity-50"
                              >
                                {uploadingDetectiveIdx === idx ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Upload className="w-3 h-3" />
                                )}
                                <span>{det.photoUrl ? 'Trocar Foto' : 'Carregar Foto'}</span>
                              </button>
                            </div>

                            <div className="flex-1 w-full space-y-2.5">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div className="space-y-1">
                                  <label className="text-[10px] font-mono uppercase text-stone-400">
                                    Nome (Opcional)
                                  </label>
                                  <input
                                    value={det.name}
                                    onChange={(e) =>
                                      updateDetectiveField(idx, { name: e.target.value })
                                    }
                                    placeholder={defaultNamePlaceholder}
                                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[10px] font-mono uppercase text-stone-400">
                                    Unidade / Cargo (Opcional)
                                  </label>
                                  <input
                                    value={det.title}
                                    onChange={(e) =>
                                      updateDetectiveField(idx, { title: e.target.value })
                                    }
                                    placeholder="Divisão de Homicídios"
                                    className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9]"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div className="space-y-1">
                                  <label className="text-[10px] font-mono uppercase text-stone-400">
                                    Sexo do Detetive
                                  </label>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    {(['male', 'female'] as DetectiveGender[]).map((g) => (
                                      <button
                                        key={g}
                                        type="button"
                                        onClick={() =>
                                          updateDetectiveField(idx, {
                                            gender: g,
                                            voiceName: getDefaultVoiceForGender(g)
                                          })
                                        }
                                        className={`py-2 px-2 rounded-lg border text-[11px] font-mono font-bold uppercase cursor-pointer transition-colors ${
                                          det.gender === g
                                            ? 'border-amber-500 bg-amber-950/50 text-amber-200'
                                            : 'border-stone-700 bg-[#0A0A0E] text-stone-400 hover:text-stone-200'
                                        }`}
                                      >
                                        {g === 'male' ? 'Homem' : 'Mulher'}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[10px] font-mono uppercase text-stone-400">
                                    Voz ({det.gender === 'female' ? 'Feminina' : 'Masculina'})
                                  </label>
                                  <div className="flex items-center gap-1.5">
                                    <select
                                      value={det.voiceName}
                                      onChange={(e) =>
                                        updateDetectiveField(idx, {
                                          voiceName: e.target.value as InspectorVoiceName
                                        })
                                      }
                                      className="flex-1 rounded-lg bg-[#0A0A0E] border border-stone-700 px-2.5 py-2 text-xs text-[#F2EFE9]"
                                    >
                                      {voiceOptions.map((v) => (
                                        <option key={v.id} value={v.id}>
                                          {v.label} ({v.id})
                                        </option>
                                      ))}
                                    </select>
                                    <button
                                      type="button"
                                      disabled={previewingVoiceIdx === idx}
                                      onClick={() => void handlePreviewDetectiveVoice(idx)}
                                      title="Ouvir amostra desta voz"
                                      className="shrink-0 h-[34px] px-2.5 rounded-lg border border-amber-700/70 bg-amber-950/40 hover:bg-amber-900/50 text-amber-200 cursor-pointer flex items-center justify-center disabled:opacity-50"
                                    >
                                      {previewingVoiceIdx === idx ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : playingVoiceIdx === idx ? (
                                        <Square className="w-3.5 h-3.5" />
                                      ) : (
                                        <Volume2 className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </div>
                                </div>
                              </div>

                              <div className="space-y-1.5 pt-1">
                                <div className="flex items-center justify-between gap-2">
                                  <label className="text-[10px] font-mono uppercase text-stone-400">
                                    Idade / Timbre da Voz (Exclusivo Admin)
                                  </label>
                                  <span className="text-[10px] font-mono text-amber-300/90">
                                    {
                                      INSPECTOR_VOICE_AGE_OPTIONS.find(
                                        (o) => o.id === normalizeVoiceAge(det.voiceAge)
                                      )?.ageRange
                                    }
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                  {INSPECTOR_VOICE_AGE_OPTIONS.map((opt) => {
                                    const active = normalizeVoiceAge(det.voiceAge) === opt.id;
                                    return (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() =>
                                          updateDetectiveField(idx, { voiceAge: opt.id })
                                        }
                                        title={opt.label}
                                        className={`py-2 px-2 rounded-lg border text-left transition-colors cursor-pointer ${
                                          active
                                            ? 'border-amber-500 bg-amber-950/60 text-amber-100'
                                            : 'border-stone-700 bg-[#0A0A0E] text-stone-400 hover:border-stone-500 hover:text-stone-200'
                                        }`}
                                      >
                                        <div className="text-[10px] font-mono font-bold leading-tight">
                                          {opt.step}. {opt.shortLabel}
                                        </div>
                                        <div className="text-[9px] font-mono text-stone-400 leading-tight mt-0.5">
                                          {opt.ageRange}
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                                <p className="text-[10px] text-stone-500 leading-snug">
                                  {
                                    INSPECTOR_VOICE_AGE_OPTIONS.find(
                                      (o) => o.id === normalizeVoiceAge(det.voiceAge)
                                    )?.description
                                  }{' '}
                                  — carregue no botão de som acima para testar antes de publicar.
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Pré-visualização rápida das imagens recortadas */}
              {(draft.coverImage || draft.victims.some((v) => v.photoUrl) || draft.evidenceImages.length > 0) && (
                <div className="rounded-lg border border-stone-800 bg-[#0D0E12] p-4 space-y-2.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                    Imagens prontas no rascunho
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    {draft.coverImage && (
                      <div className="w-20 space-y-1">
                        <SafeImage
                          src={draft.coverImage}
                          alt="Capa"
                          className="w-20 h-14 object-cover rounded border border-emerald-700"
                        />
                        <div className="text-[9px] font-mono text-emerald-400 text-center">Capa</div>
                      </div>
                    )}
                    {draft.victims.map((v, i) =>
                      v.photoUrl ? (
                        <div key={v.id || i} className="w-16 space-y-1">
                          <SafeImage
                            src={v.photoUrl}
                            alt={v.name}
                            className="w-16 h-14 object-cover object-top rounded border border-sky-700"
                          />
                          <div className="text-[9px] font-mono text-sky-400 truncate text-center">
                            {v.name.split(' ')[0] || 'Vítima'}
                          </div>
                        </div>
                      ) : null
                    )}
                    {draft.evidenceImages.slice(0, 6).map((ev, i) => (
                      <div key={ev.id || i} className="w-16 space-y-1">
                        <SafeImage
                          src={ev.imageUrl}
                          alt={ev.title}
                          className="w-16 h-14 object-cover rounded border border-amber-700"
                        />
                        <div className="text-[9px] font-mono text-amber-400 truncate text-center">
                          Ev. {i + 1}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-stone-800 bg-[#0D0E12] p-4 space-y-3 text-xs">
                <div className="font-mono font-bold uppercase text-stone-300">
                  Resumo antes de gravar no Firestore
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-stone-400">
                  <span>Caso: <strong className="text-[#F2EFE9]">{draft.caseNumber}</strong></span>
                  <span>Formato: <strong className={draft.deliveryMode === 'game' ? 'text-amber-400' : 'text-stone-200'}>{draft.deliveryMode === 'game' ? 'Jogo Interativo' : 'Caso Normal (PDF)'}</strong></span>
                  <span>
                    Preço:{' '}
                    <strong className="text-[#F2EFE9]">
                      {draft.isPromotional || draft.priceKz === 0
                        ? 'Promocional / Grátis'
                        : draft.deliveryMode === 'game' && draft.gamePriceKz !== null
                          ? `PDF ${draft.priceKz} Kz · Jogo ${draft.gamePriceKz} Kz`
                          : `${draft.priceKz} Kz`}
                    </strong>
                  </span>
                  <span>Capa: <strong className={draft.coverImage ? 'text-emerald-400' : 'text-amber-400'}>{draft.coverImage ? 'Pronta' : 'Em falta'}</strong></span>
                  <span>Foto da vítima: <strong className={draft.victims.some((v) => v.photoUrl) ? 'text-emerald-400' : 'text-stone-500'}>{draft.victims.some((v) => v.photoUrl) ? `${draft.victims.filter((v) => v.photoUrl).length} pronta(s)` : 'Opcional'}</strong></span>
                  <span>Evidências: <strong className="text-[#F2EFE9]">{draft.evidenceImages.length}</strong></span>
                  <span>Cofre: <strong className={draft.vault.culpritName ? 'text-emerald-400' : 'text-stone-500'}>{draft.vault.culpritName ? 'Preenchido' : 'Vazio'}</strong></span>
                  <span>Perguntas: <strong className="text-[#F2EFE9]">{draft.quizQuestions.length}</strong></span>
                </div>

                <label className="flex items-center gap-2 pt-2 cursor-pointer text-xs text-stone-300">
                  <input
                    type="checkbox"
                    checked={draft.isPromotional}
                    onChange={(e) => setDraft({ ...draft, isPromotional: e.target.checked })}
                    className="accent-red-600"
                  />
                  <span>Marcar como caso promocional</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-xs text-stone-300">
                  <input
                    type="checkbox"
                    checked={draft.featured}
                    onChange={(e) => setDraft({ ...draft, featured: e.target.checked })}
                    className="accent-amber-500"
                  />
                  <span>Destacar na página inicial</span>
                </label>
              </div>

              <div className="rounded-lg border border-sky-800/60 bg-sky-950/20 p-4 space-y-3">
                <div className="text-xs font-mono font-bold uppercase text-sky-400 flex items-center gap-2">
                  <CalendarClock className="w-4 h-4" />
                  Agendamento Automático
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="date"
                    min={getTodayLocalDateStr()}
                    value={draft.scheduleDate}
                    onChange={(e) => setDraft({ ...draft, scheduleDate: e.target.value })}
                    className="rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs font-mono text-[#F2EFE9] [color-scheme:dark]"
                  />
                  <input
                    type="time"
                    value={draft.scheduleTime}
                    onChange={(e) => setDraft({ ...draft, scheduleTime: e.target.value })}
                    className="rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs font-mono text-[#F2EFE9] [color-scheme:dark]"
                  />
                </div>
              </div>

              {commitError && (
                <div className="rounded-lg border border-red-800 bg-red-950/60 px-3.5 py-2.5 text-xs font-mono text-red-200">
                  {commitError}
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsPreviewOpen(true)}
                className="w-full py-3 px-4 rounded-lg border border-amber-600/80 bg-amber-950/35 hover:bg-amber-900/45 text-xs font-mono font-bold uppercase text-amber-200 cursor-pointer flex items-center justify-center gap-2"
              >
                <Eye className="w-4 h-4" />
                Pré-visualizar Tudo Antes de Publicar
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  disabled={isCommitting}
                  onClick={() => commitDraftToFirestore('RASCUNHO')}
                  className="py-3 px-4 rounded-lg border border-stone-700 bg-[#17181E] hover:bg-stone-800 disabled:opacity-50 text-xs font-mono font-bold uppercase text-stone-200 cursor-pointer"
                >
                  Guardar Rascunho
                </button>
                <button
                  type="button"
                  disabled={isCommitting}
                  onClick={() => commitDraftToFirestore('AGENDADO')}
                  className="py-3 px-4 rounded-lg bg-sky-700 hover:bg-sky-600 disabled:opacity-50 text-xs font-mono font-bold uppercase text-white cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <CalendarClock className="w-4 h-4" />
                  Agendar
                </button>
                <button
                  type="button"
                  disabled={isCommitting}
                  onClick={() => commitDraftToFirestore('PUBLICADO')}
                  className="py-3 px-4 rounded-lg bg-red-700 hover:bg-red-600 disabled:opacity-50 text-xs font-mono font-bold uppercase text-white cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isCommitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  Publicar Agora
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {isPreviewOpen && (
        <AdminCasePreviewModal
          draft={{
            ...draft,
            detectives: draft.detectives.slice(0, draft.detectiveCount)
          }}
          isCommitting={isCommitting}
          commitError={commitError}
          onClose={() => setIsPreviewOpen(false)}
          onCommit={(targetStatus) => commitDraftToFirestore(targetStatus)}
        />
      )}
    </div>
  );
};
