import React, { useMemo, useRef, useState } from 'react';
import {
  Bot,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Crop,
  FileText,
  FileUp,
  ImagePlus,
  Loader2,
  Lock,
  Send,
  Sparkles,
  Trash2,
  Upload,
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
import {
  combineLocalDateAndTimeToIso,
  formatScheduledDateTimePt,
  getTodayLocalDateStr
} from '../../utils/schedule';
import { PdfImageCropper, CropTarget } from './PdfImageCropper';
import { SafeImage } from '../SafeImage';
import {
  extractTextFromPdfFile,
  renderPdfPagesAsJpegs
} from '../../utils/pdfClientExtract';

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

      if (mode === 'solution') {
        setDraft((prev) => ({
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
        }));
        setStudioTab('vault');
      } else {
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
          victims:
            extVictims.length > 0
              ? extVictims.map((v, i) => ({
                  ...v,
                  id: `vic_${Date.now()}_${i}`,
                  photoUrl: prev.victims[i]?.photoUrl || ''
                }))
              : prev.victims,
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
        setStudioTab('crop');
      }

      appendMessage({
        id: `a_pdf_${Date.now()}`,
        role: 'assistant',
        text:
          ext.summaryMessage ||
          (mode === 'solution'
            ? 'Cofre privado e perguntas equilibradas extraídos no separador "Cofre & Perguntas".'
            : 'Ficha completa preenchida no Estúdio ao lado! Agora pode recortar a capa e a foto da vítima diretamente no separador "Recortar Fotos (PDF)".'),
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
        evidenceImages: draft.evidenceImages,
        investigationDocs: draft.investigationDocs,
        includedItems: draft.includedItems,
        vault: draft.vault.culpritName || draft.vault.howItHappened ? draft.vault : undefined
      });

      onCasesUpdated();
      const statusMsg =
        targetStatus === 'PUBLICADO'
          ? `Caso "${created.title}" publicado diretamente no catálogo!`
          : targetStatus === 'AGENDADO' && scheduledIso
          ? `Caso "${created.title}" agendado para ${formatScheduledDateTimePt(scheduledIso)}!`
          : `Caso "${created.title}" guardado como ${targetStatus}.`;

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

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase text-stone-400">Preço (Kz)</label>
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
              <div className="rounded-lg border border-stone-800 bg-[#0D0E12] p-4 space-y-3 text-xs">
                <div className="font-mono font-bold uppercase text-stone-300">
                  Resumo antes de gravar no Firestore
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-stone-400">
                  <span>Caso: <strong className="text-[#F2EFE9]">{draft.caseNumber}</strong></span>
                  <span>Preço: <strong className="text-[#F2EFE9]">{draft.isPromotional || draft.priceKz === 0 ? 'Promocional / Grátis' : `${draft.priceKz} Kz`}</strong></span>
                  <span>Capa: <strong className={draft.coverImage ? 'text-emerald-400' : 'text-amber-400'}>{draft.coverImage ? 'Pronta' : 'Em falta'}</strong></span>
                  <span>Foto da vítima: <strong className={draft.victims[0]?.photoUrl ? 'text-emerald-400' : 'text-stone-500'}>{draft.victims[0]?.photoUrl ? 'Pronta' : 'Opcional'}</strong></span>
                  <span>Evidências: <strong className="text-[#F2EFE9]">{draft.evidenceImages.length}</strong></span>
                  <span>Cofre: <strong className={draft.vault.culpritName ? 'text-emerald-400' : 'text-stone-500'}>{draft.vault.culpritName ? 'Preenchido' : 'Vazio'}</strong></span>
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
    </div>
  );
};
