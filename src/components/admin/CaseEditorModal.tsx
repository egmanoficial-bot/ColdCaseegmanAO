import React, { useState, useRef, useEffect } from 'react';
import {
  CASE_CATEGORIES,
  ColdCaseItem,
  PublicationStatus,
  CaseDifficulty,
  CaseCategory,
  PublicEvidenceImage,
  VictimProfile
} from '../../types/case';
import {
  X,
  Save,
  Eye,
  FileText,
  User,
  Users,
  UserPlus,
  Image as ImageIcon,
  Lock,
  Trash2,
  Check,
  AlertCircle,
  Upload,
  ShieldCheck,
  CheckCircle2,
  ArrowUp,
  ArrowDown,
  EyeOff,
  RefreshCw,
  Loader2,
  Globe,
  Link2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Calendar,
  CalendarClock,
  Clock,
  MapPin,
  Sparkles
} from 'lucide-react';
import { caseStorage } from '../../services/caseStorage';
import { SafeImage } from '../SafeImage';
import {
  formatPlayersLabel,
  getCaseVictims,
  normalizeCaseCategory,
  parsePlayerRange
} from '../../utils/caseStyles';
import { formatPriceParts, isFreeCasePrice } from '../../utils/currency';
import {
  combineLocalDateAndTimeToIso,
  formatScheduledCountdownPt,
  formatScheduledDateTimePt,
  getTodayLocalDateStr,
  splitIsoToLocalDateAndTime
} from '../../utils/schedule';
import { CategoryBadge, DifficultyPlate } from '../DossierMetaPlates';

function createVictimClientId(): string {
  return `vic-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function createEmptyVictim(): VictimProfile {
  return {
    id: createVictimClientId(),
    name: '',
    age: null,
    occupation: '',
    biography: '',
    circumstances: '',
    crimeDate: '',
    location: '',
    photoUrl: ''
  };
}

const PLAYER_PRESETS: Array<{ label: string; min: number; max: number }> = [
  { label: '1 jogador', min: 1, max: 1 },
  { label: '2 jogadores', min: 2, max: 2 },
  { label: '1–4 jogadores', min: 1, max: 4 },
  { label: '2–6 jogadores', min: 2, max: 6 },
  { label: '2–10 jogadores', min: 2, max: 10 }
];

function isTemporaryLocalUploadUrl(url?: string): boolean {
  return typeof url === 'string' && url.trim().startsWith('/uploads/');
}

function validateExternalImageUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Cole o endereço completo (https://...) da imagem antes de aplicar.' };
  }
  if (trimmed.length > 1000) {
    return { ok: false, error: 'O link da imagem ultrapassa o limite máximo de 1000 caracteres.' };
  }
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    if (trimmed.includes('..') || trimmed.includes('\\')) {
      return { ok: false, error: 'Caminho de imagem inválido.' };
    }
    return { ok: true, url: trimmed };
  }
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return { ok: false, error: 'Links base64/blob não são suportados. Use um link público https:// (ex.: Cloudinary, ImgBB, Postimages).' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return { ok: false, error: 'O link tem de começar por https:// para funcionar com segurança no site.' };
    }
    if (
      parsed.hostname === 'drive.google.com' &&
      (parsed.pathname.includes('/file/d/') || parsed.pathname.includes('/open'))
    ) {
      return {
        ok: false,
        error:
          'Links de visualização do Google Drive não carregam como imagem directa. Use o Cloudinary ou um alojador directo (ex.: ImgBB / Postimages) que termine em .jpg, .png ou .webp.'
      };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, error: 'Formato de link inválido. Exemplo válido: https://i.ibb.co/.../foto.jpg' };
  }
}

interface CaseEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  caseItemToEdit: ColdCaseItem | null;
  onSave: (caseData: Omit<ColdCaseItem, 'id' | 'createdAt' | 'updatedAt'>, id?: string) => void;
  onOpenPreview: (tempCase: ColdCaseItem) => void;
}

const AVAILABLE_COVERS = [
  { label: 'Selo Oficial COLD CASE', url: '/assets/aistudio/file_000000007b54820e8f2992a9f8603cc2_a5ff4707.png' },
  { label: 'Detetive no Mural', url: '/assets/aistudio/efc0f16d82b8a6768f7413ab851fc204_2bcdfdce.jpg' },
  { label: 'Mural de Conexões', url: '/assets/aistudio/0d571a4e3a78444130cf8138ca98488a_e4f2e58d.jpg' },
  { label: 'Envelopes Confidenciais', url: '/assets/aistudio/c20e8b631283805f32c9ef65e16e47f8_b1c67418.jpg' },
  { label: 'Cartaz de Desaparecidos', url: '/assets/aistudio/e4f415a5d9e8c4ed330a937056d24a7f_72896e31.jpg' },
  { label: 'Jaleco do Sanatório', url: '/assets/aistudio/4f441a0d10fe97a36e660c3e1aabd714_d67b8812.jpg' },
  { label: 'Fita Policial e Polaroids', url: '/assets/aistudio/a357fb842cb2034726e1840ad2bc72b0_cf494e72.jpg' }
];

const REGION_PRESETS = ['Angola', 'Portugal', 'Brasil', 'Reino Unido', 'Alemanha', 'Internacional'];

export const CaseEditorModal: React.FC<CaseEditorModalProps> = ({
  isOpen,
  onClose,
  caseItemToEdit,
  onSave,
  onOpenPreview
}) => {
  const [activeTab, setActiveTab] = useState<'info' | 'victims' | 'media' | 'vault' | 'review'>('info');

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const coverImageInputRef = useRef<HTMLInputElement>(null);
  const victimPhotoInputRef = useRef<HTMLInputElement>(null);
  const extraPhotoInputRef = useRef<HTMLInputElement>(null);
  const replacePhotoInputRef = useRef<HTMLInputElement>(null);
  const [replacingPhotoId, setReplacingPhotoId] = useState<string | null>(null);
  const [editingLinkPhotoId, setEditingLinkPhotoId] = useState<string | null>(null);
  const [editingLinkUrl, setEditingLinkUrl] = useState('');

  const initialNumber = caseItemToEdit?.caseNumber
    ? caseItemToEdit.caseNumber.replace(/[^0-9]/g, '') || '0726'
    : '0' + Math.floor(100 + Math.random() * 900);
  const [caseNumberRaw, setCaseNumberRaw] = useState(initialNumber);

  const [title, setTitle] = useState(caseItemToEdit?.title || '');
  const [subtitle, setSubtitle] = useState(caseItemToEdit?.subtitle || '');
  const [category, setCategory] = useState<CaseCategory>(() =>
    normalizeCaseCategory(caseItemToEdit?.category)
  );

  const [victims, setVictims] = useState<VictimProfile[]>(() => {
    if (!caseItemToEdit) return [];
    return getCaseVictims(caseItemToEdit).map((v) => ({
      ...v,
      id: v.id || createVictimClientId(),
      age: typeof v.age === 'number' && Number.isFinite(v.age) && v.age > 0 ? Math.round(v.age) : null,
      occupation: v.occupation || '',
      biography: v.biography || '',
      circumstances: v.circumstances || '',
      crimeDate: v.crimeDate || '',
      location: v.location || '',
      photoUrl: v.photoUrl || ''
    }));
  });
  const [collapsedVictims, setCollapsedVictims] = useState<Record<string, boolean>>({});
  const [uploadingVictimId, setUploadingVictimId] = useState<string | null>(null);
  const [victimUrlInputs, setVictimUrlInputs] = useState<Record<string, string>>({});

  const [countryRegion, setCountryRegion] = useState(caseItemToEdit?.countryRegion || 'Angola');
  const [location, setLocation] = useState(caseItemToEdit?.location || 'Luanda — Zona Sul');
  const [crimeDate, setCrimeDate] = useState(caseItemToEdit?.crimeDate || '14 de Outubro · 23h45');

  const [description, setDescription] = useState(caseItemToEdit?.shortSummary || '');
  const [fullDescription] = useState(caseItemToEdit?.fullDescription || '');

  const [difficulty, setDifficulty] = useState<CaseDifficulty>(
    caseItemToEdit?.difficulty === 'Normal'
      ? 'Intermédio'
      : caseItemToEdit?.difficulty === 'Pericial'
      ? 'Difícil'
      : (caseItemToEdit?.difficulty || 'Intermédio')
  );

  const initialPlayers = parsePlayerRange(
    caseItemToEdit?.playerCount,
    caseItemToEdit?.minPlayers,
    caseItemToEdit?.maxPlayers
  );
  const [minPlayersInput, setMinPlayersInput] = useState<string>(String(initialPlayers.minPlayers));
  const [maxPlayersInput, setMaxPlayersInput] = useState<string>(String(initialPlayers.maxPlayers));

  const [duration, setDuration] = useState(caseItemToEdit?.estimatedDuration || '90 - 120 min');
  const initialPriceKz =
    typeof caseItemToEdit?.priceKz === 'number' && Number.isFinite(caseItemToEdit.priceKz)
      ? Math.max(0, Math.round(caseItemToEdit.priceKz))
      : 2500;
  const [isFreeCase, setIsFreeCase] = useState<boolean>(initialPriceKz === 0);
  const [isPromotional, setIsPromotional] = useState<boolean>(
    Boolean(caseItemToEdit?.isPromotional) || initialPriceKz === 0
  );
  const [priceInput, setPriceInput] = useState<string>(
    initialPriceKz === 0 ? '' : String(initialPriceKz)
  );
  const [gamePriceInput, setGamePriceInput] = useState<string>(
    typeof caseItemToEdit?.gamePriceKz === 'number' &&
      Number.isFinite(caseItemToEdit.gamePriceKz) &&
      caseItemToEdit.gamePriceKz >= 0
      ? String(Math.round(caseItemToEdit.gamePriceKz))
      : ''
  );

  const [coverImage, setCoverImage] = useState(
    caseItemToEdit ? caseItemToEdit.coverImage : '/assets/aistudio/file_000000007b54820e8f2992a9f8603cc2_a5ff4707.png'
  );

  const [pdfFileName, setPdfFileName] = useState(caseItemToEdit?.vault?.pdfFileName || 'Manual_Completo_Inquerito.pdf');
  const [pdfFileSize, setPdfFileSize] = useState(caseItemToEdit?.vault?.pdfFileSize || '2.4 MB');

  const [culpritName, setCulpritName] = useState(caseItemToEdit?.vault?.culpritName || '');
  const [culpritMotive, setCulpritMotive] = useState(caseItemToEdit?.vault?.culpritMotive || '');
  const [howItHappened, setHowItHappened] = useState(caseItemToEdit?.vault?.howItHappened || '');
  const [brokenAlibiProof, setBrokenAlibiProof] = useState(caseItemToEdit?.vault?.brokenAlibiProof || '');

  const [evidenceImages, setEvidenceImages] = useState<PublicEvidenceImage[]>(
    caseItemToEdit?.evidenceImages || []
  );
  const [newPhotoTitle, setNewPhotoTitle] = useState('');
  const [newPhotoTag, setNewPhotoTag] = useState('PERÍCIA');
  const [newPhotoCaption, setNewPhotoCaption] = useState('');
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [coverUrlInput, setCoverUrlInput] = useState('');

  const [status, setStatus] = useState<PublicationStatus>(caseItemToEdit?.status || 'RASCUNHO');
  const initialSchedule = splitIsoToLocalDateAndTime(caseItemToEdit?.scheduledAt);
  const [scheduleDate, setScheduleDate] = useState<string>(initialSchedule.date);
  const [scheduleTime, setScheduleTime] = useState<string>(initialSchedule.time);
  const [featured, setFeatured] = useState<boolean>(caseItemToEdit?.featured || false);

  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [cloudinaryConfigured, setCloudinaryConfigured] = useState<boolean | null>(null);
  const tempCaseIdRef = useRef<string>(caseItemToEdit?.id || `case-${Date.now()}`);

  useEffect(() => {
    if (!isOpen) return;
    caseStorage.getStorageStatus().then((st) => {
      setCloudinaryConfigured(st.cloudinaryConfigured);
    });
    if (caseItemToEdit?.id) {
      tempCaseIdRef.current = caseItemToEdit.id;
      caseStorage.fetchConfidentialVault(caseItemToEdit.id).then((vault) => {
        if (vault) {
          if (vault.culpritName && vault.culpritName !== 'CLASSIFICADO // CONFIDENCIAL') {
            setCulpritName(vault.culpritName);
          }
          if (vault.culpritMotive && vault.culpritMotive !== 'REVELAÇÃO SELADA NO ENVELOPE') {
            setCulpritMotive(vault.culpritMotive);
          }
          if (vault.howItHappened && vault.howItHappened !== 'Apenas no dossiê oficial completo') {
            setHowItHappened(vault.howItHappened);
          }
          if (vault.brokenAlibiProof && vault.brokenAlibiProof !== 'Apenas no dossiê oficial completo') {
            setBrokenAlibiProof(vault.brokenAlibiProof);
          }
          if (vault.pdfFileName) {
            setPdfFileName(vault.pdfFileName);
          }
          if (vault.pdfFileSize) {
            setPdfFileSize(vault.pdfFileSize);
          }
        }
      });
    }
  }, [isOpen, caseItemToEdit?.id]);

  if (!isOpen) return null;

  const formattedCaseNumber = `CASO #${caseNumberRaw.replace(/[^0-9A-Za-z-]/g, '') || '0726'}`;
  const isAngolaRegion = countryRegion.toLowerCase().includes('angola');

  const parsedMinPlayers = Number(minPlayersInput);
  const parsedMaxPlayers = Number(maxPlayersInput);
  const playersValidationError = (() => {
    if (!Number.isFinite(parsedMinPlayers) || !Number.isFinite(parsedMaxPlayers)) {
      return 'Indique números inteiros válidos para o mínimo e máximo de jogadores.';
    }
    const min = Math.round(parsedMinPlayers);
    const max = Math.round(parsedMaxPlayers);
    if (min < 1 || max < 1) {
      return 'O número mínimo e máximo de jogadores deve ser pelo menos 1.';
    }
    if (min > max) {
      return 'O mínimo de jogadores não pode ser superior ao máximo de jogadores.';
    }
    if (max > 100) {
      return 'O máximo de jogadores não pode ultrapassar 100.';
    }
    return null;
  })();

  const safeMinPlayers = playersValidationError ? 1 : Math.round(parsedMinPlayers);
  const safeMaxPlayers = playersValidationError ? 4 : Math.round(parsedMaxPlayers);
  const formattedPlayersPreview = playersValidationError
    ? 'Intervalo inválido'
    : formatPlayersLabel(safeMinPlayers, safeMaxPlayers);

  const resolvedPriceKz = (() => {
    if (isFreeCase) return 0;
    const trimmed = priceInput.trim();
    if (!trimmed) return 0;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.min(10000000, Math.round(parsed));
  })();

  const temporaryLocalUrlsCount =
    (isTemporaryLocalUploadUrl(coverImage) ? 1 : 0) +
    victims.filter((v) => isTemporaryLocalUploadUrl(v.photoUrl)).length +
    evidenceImages.filter((img) => isTemporaryLocalUploadUrl(img.imageUrl)).length;

  const handleCoverFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setIsUploadingCover(true);
    try {
      const targetCaseId = caseItemToEdit?.id || tempCaseIdRef.current;
      const result = await caseStorage.uploadPresentationImageWithMeta(targetCaseId, file, 'cover');
      if (coverImage) {
        await caseStorage.deleteStorageImage(coverImage);
      }
      setCoverImage(result.imageUrl);
      if (!result.permanent) {
        setCloudinaryConfigured(false);
      }
    } catch (err: any) {
      console.error('Erro no upload da capa:', err);
      setUploadError(err.message || 'Erro ao carregar a imagem de capa para o servidor.');
    } finally {
      setIsUploadingCover(false);
      if (coverImageInputRef.current) coverImageInputRef.current.value = '';
    }
  };

  const handleApplyCoverUrl = async () => {
    setUploadError(null);
    const check = validateExternalImageUrl(coverUrlInput);
    if (!check.ok) {
      setUploadError(check.error);
      return;
    }
    if (coverImage && coverImage !== check.url) {
      await caseStorage.deleteStorageImage(coverImage);
    }
    setCoverImage(check.url);
    setCoverUrlInput('');
  };

  const handleRemoveCoverImage = async () => {
    if (coverImage) {
      await caseStorage.deleteStorageImage(coverImage);
    }
    setCoverImage('');
  };

  const handleAddVictim = () => {
    const newVictim = createEmptyVictim();
    setVictims((prev) => [...prev, newVictim]);
    setFormError(null);
  };

  const handleUpdateVictimField = <K extends keyof VictimProfile>(
    victimId: string,
    field: K,
    value: VictimProfile[K]
  ) => {
    setVictims((prev) => prev.map((v) => (v.id === victimId ? { ...v, [field]: value } : v)));
    if (field === 'name' && formError) {
      setFormError(null);
    }
  };

  const handleMoveVictim = (index: number, direction: 'up' | 'down') => {
    setVictims((prev) => {
      const list = [...prev];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= list.length) return prev;
      const temp = list[index];
      list[index] = list[targetIndex];
      list[targetIndex] = temp;
      return list;
    });
  };

  const handleRemoveVictim = async (victimId: string) => {
    const target = victims.find((v) => v.id === victimId);
    if (target?.photoUrl) {
      await caseStorage.deleteStorageImage(target.photoUrl);
    }
    setVictims((prev) => prev.filter((v) => v.id !== victimId));
    setVictimUrlInputs((prev) => {
      const next = { ...prev };
      delete next[victimId];
      return next;
    });
    setCollapsedVictims((prev) => {
      const next = { ...prev };
      delete next[victimId];
      return next;
    });
    setFormError(null);
  };

  const handleVictimPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetVictimId = uploadingVictimId;
    if (!file || !targetVictimId) {
      setUploadingVictimId(null);
      return;
    }

    setUploadError(null);
    try {
      const targetCaseId = caseItemToEdit?.id || tempCaseIdRef.current;
      const existing = victims.find((v) => v.id === targetVictimId);
      const result = await caseStorage.uploadPresentationImageWithMeta(targetCaseId, file, 'evidence');
      if (existing?.photoUrl) {
        await caseStorage.deleteStorageImage(existing.photoUrl);
      }
      setVictims((prev) =>
        prev.map((v) => (v.id === targetVictimId ? { ...v, photoUrl: result.imageUrl } : v))
      );
      if (!result.permanent) {
        setCloudinaryConfigured(false);
      }
    } catch (err: any) {
      setUploadError(err.message || 'Erro ao carregar foto da vítima.');
    } finally {
      setUploadingVictimId(null);
      if (victimPhotoInputRef.current) victimPhotoInputRef.current.value = '';
    }
  };

  const handleApplyVictimUrl = async (victimId: string) => {
    setUploadError(null);
    const rawUrl = victimUrlInputs[victimId] || '';
    const check = validateExternalImageUrl(rawUrl);
    if (!check.ok) {
      setUploadError(check.error);
      return;
    }
    const existing = victims.find((v) => v.id === victimId);
    if (existing?.photoUrl && existing.photoUrl !== check.url) {
      await caseStorage.deleteStorageImage(existing.photoUrl);
    }
    setVictims((prev) =>
      prev.map((v) => (v.id === victimId ? { ...v, photoUrl: check.url } : v))
    );
    setVictimUrlInputs((prev) => ({ ...prev, [victimId]: '' }));
  };

  const handleRemoveVictimPhoto = async (victimId: string) => {
    const existing = victims.find((v) => v.id === victimId);
    if (existing?.photoUrl) {
      await caseStorage.deleteStorageImage(existing.photoUrl);
    }
    setVictims((prev) =>
      prev.map((v) => (v.id === victimId ? { ...v, photoUrl: '' } : v))
    );
  };

  const handleRemoveAllEvidencePhotos = async () => {
    for (const img of evidenceImages) {
      if (img.imageUrl) {
        await caseStorage.deleteStorageImage(img.imageUrl);
      }
    }
    setEvidenceImages([]);
  };

  const handleExtraPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setIsUploadingPhoto(true);
    try {
      const targetCaseId = caseItemToEdit?.id || tempCaseIdRef.current;
      const result = await caseStorage.uploadPresentationImageWithMeta(targetCaseId, file, 'evidence');
      const newImg: PublicEvidenceImage = {
        id: `ev-${Date.now()}`,
        title: newPhotoTitle.trim() || file.name.replace(/\.[^/.]+$/, ''),
        tag: newPhotoTag || 'PERÍCIA',
        caption: newPhotoCaption.trim() || 'Fotografia oficial autorizada para divulgação.',
        imageUrl: result.imageUrl,
        isVisible: true,
        order: evidenceImages.length
      };
      setEvidenceImages((prev) => [...prev, newImg]);
      setNewPhotoTitle('');
      setNewPhotoCaption('');
      if (!result.permanent) {
        setCloudinaryConfigured(false);
      }
    } catch (err: any) {
      console.error('Erro no upload da fotografia:', err);
      setUploadError(err.message || 'Erro ao carregar a fotografia para o servidor.');
    } finally {
      setIsUploadingPhoto(false);
      if (extraPhotoInputRef.current) extraPhotoInputRef.current.value = '';
    }
  };

  const handleAddExtraPhotoByUrl = () => {
    setUploadError(null);
    const check = validateExternalImageUrl(newPhotoUrl);
    if (!check.ok) {
      setUploadError(check.error);
      return;
    }
    const newImg: PublicEvidenceImage = {
      id: `ev-${Date.now()}`,
      title: newPhotoTitle.trim() || `Evidência Fotográfica #${evidenceImages.length + 1}`,
      tag: newPhotoTag || 'PERÍCIA',
      caption: newPhotoCaption.trim() || 'Fotografia oficial autorizada para divulgação.',
      imageUrl: check.url,
      isVisible: true,
      order: evidenceImages.length
    };
    setEvidenceImages((prev) => [...prev, newImg]);
    setNewPhotoTitle('');
    setNewPhotoCaption('');
    setNewPhotoUrl('');
  };

  const handleReplacePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !replacingPhotoId) return;

    setUploadError(null);
    setIsUploadingPhoto(true);
    try {
      const targetCaseId = caseItemToEdit?.id || tempCaseIdRef.current;
      const oldPhoto = evidenceImages.find((img) => img.id === replacingPhotoId);
      const result = await caseStorage.uploadPresentationImageWithMeta(targetCaseId, file, 'evidence');

      if (oldPhoto?.imageUrl) {
        await caseStorage.deleteStorageImage(oldPhoto.imageUrl);
      }

      setEvidenceImages((prev) =>
        prev.map((img) => (img.id === replacingPhotoId ? { ...img, imageUrl: result.imageUrl } : img))
      );
      setReplacingPhotoId(null);
      if (!result.permanent) {
        setCloudinaryConfigured(false);
      }
    } catch (err: any) {
      console.error('Erro ao substituir fotografia:', err);
      setUploadError(err.message || 'Erro ao substituir a fotografia.');
    } finally {
      setIsUploadingPhoto(false);
      if (replacePhotoInputRef.current) replacePhotoInputRef.current.value = '';
    }
  };

  const handleReplacePhotoByUrl = async (photoId: string) => {
    setUploadError(null);
    const check = validateExternalImageUrl(editingLinkUrl);
    if (!check.ok) {
      setUploadError(check.error);
      return;
    }
    const oldPhoto = evidenceImages.find((img) => img.id === photoId);
    if (oldPhoto?.imageUrl && oldPhoto.imageUrl !== check.url) {
      await caseStorage.deleteStorageImage(oldPhoto.imageUrl);
    }
    setEvidenceImages((prev) =>
      prev.map((img) => (img.id === photoId ? { ...img, imageUrl: check.url } : img))
    );
    setEditingLinkPhotoId(null);
    setEditingLinkUrl('');
  };

  const handleMovePhoto = (index: number, direction: 'up' | 'down') => {
    setEvidenceImages((prev) => {
      const list = [...prev];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= list.length) return prev;
      const temp = list[index];
      list[index] = list[targetIndex];
      list[targetIndex] = temp;
      return list.map((item, idx) => ({ ...item, order: idx }));
    });
  };

  const handleToggleVisibility = (id: string) => {
    setEvidenceImages((prev) =>
      prev.map((img) => (img.id === id ? { ...img, isVisible: img.isVisible === false ? true : false } : img))
    );
  };

  const handleRemovePhoto = async (id: string) => {
    const toRemove = evidenceImages.find((img) => img.id === id);
    if (toRemove?.imageUrl) {
      await caseStorage.deleteStorageImage(toRemove.imageUrl);
    }
    setEvidenceImages((prev) => prev.filter((img) => img.id !== id));
  };

  const resolvedScheduledIso = combineLocalDateAndTimeToIso(scheduleDate, scheduleTime);

  const applySchedulePreset = (preset: 'plus2h' | 'tomorrow18' | 'friday20' | 'nextWeek18') => {
    const target = new Date();
    if (preset === 'plus2h') {
      target.setTime(target.getTime() + 2 * 60 * 60 * 1000);
      target.setSeconds(0, 0);
    } else if (preset === 'tomorrow18') {
      target.setDate(target.getDate() + 1);
      target.setHours(18, 0, 0, 0);
    } else if (preset === 'friday20') {
      const day = target.getDay();
      const daysUntilFriday = (5 - day + 7) % 7 || 7;
      target.setDate(target.getDate() + daysUntilFriday);
      target.setHours(20, 0, 0, 0);
    } else {
      target.setDate(target.getDate() + 7);
      target.setHours(18, 0, 0, 0);
    }
    const split = splitIsoToLocalDateAndTime(target.toISOString());
    setScheduleDate(split.date);
    setScheduleTime(split.time);
    setFormError(null);
  };

  const validateForm = (targetStatus: PublicationStatus = status): boolean => {
    if (playersValidationError) {
      setFormError(playersValidationError);
      setActiveTab('info');
      return false;
    }
    const invalidVictimIndex = victims.findIndex((v) => !v.name || !v.name.trim());
    if (invalidVictimIndex !== -1) {
      const target = victims[invalidVictimIndex];
      if (target?.id) {
        setCollapsedVictims((prev) => ({ ...prev, [target.id!]: false }));
      }
      setFormError(
        `A Vítima #${invalidVictimIndex + 1} precisa de um nome preenchido (ou remova o registo se o caso não tiver essa vítima).`
      );
      setActiveTab('victims');
      return false;
    }
    if (targetStatus === 'AGENDADO') {
      if (!resolvedScheduledIso) {
        setFormError('Indique um dia e uma hora válidos para agendar o lançamento automático.');
        setActiveTab('review');
        return false;
      }
      if (Date.parse(resolvedScheduledIso) <= Date.now()) {
        setFormError(
          'A data e hora de lançamento agendado têm de estar no futuro. Escolha um horário posterior ou publique agora.'
        );
        setActiveTab('review');
        return false;
      }
    }
    setFormError(null);
    return true;
  };

  const buildCurrentPayload = (
    targetStatus: PublicationStatus = status
  ): Omit<ColdCaseItem, 'id' | 'createdAt' | 'updatedAt'> & { clientCaseId?: string } => {
    const cleanedVictims: VictimProfile[] = victims
      .filter((v) => v.name && v.name.trim())
      .map((v, idx) => ({
        id: v.id || `vic-${idx + 1}`,
        name: v.name.trim(),
        age:
          typeof v.age === 'number' && Number.isFinite(v.age) && v.age > 0
            ? Math.min(150, Math.round(v.age))
            : null,
        occupation: (v.occupation || '').trim(),
        biography: (v.biography || '').trim(),
        circumstances: (v.circumstances || '').trim(),
        crimeDate: (v.crimeDate || '').trim(),
        location: (v.location || '').trim(),
        photoUrl: (v.photoUrl || '').trim()
      }));

    const primaryVictimFallback: VictimProfile =
      cleanedVictims[0] || {
        name: 'Sem vítima fatal registada',
        age: 0,
        occupation: 'N/A',
        biography: '',
        photoUrl: ''
      };

    return {
      ...(!caseItemToEdit ? { clientCaseId: tempCaseIdRef.current } : {}),
      caseNumber: formattedCaseNumber,
      title: title.trim() || 'Novo Inquérito Policial',
      subtitle: subtitle.trim() || 'Dossiê Completo de Investigação Criminal',
      category,
      status: targetStatus,
      scheduledAt: targetStatus === 'AGENDADO' ? resolvedScheduledIso : null,
      featured,
      isPromotional: isPromotional || isFreeCasePrice(resolvedPriceKz),
      coverImage,
      victim: primaryVictimFallback,
      victims: cleanedVictims,
      countryRegion: countryRegion.trim() || 'Internacional',
      location: location.trim() || 'Local do Crime',
      crimeDate: crimeDate.trim() || 'Data do Crime',
      shortSummary: description.trim() || 'Resumo apresentado ao público para aguçar a curiosidade investigativa.',
      fullDescription: fullDescription.trim() || description.trim() || 'Descrição completa do local da ocorrência e achados preliminares.',
      difficulty,
      estimatedDuration: duration.trim() || '90 - 120 min',
      playerCount: formatPlayersLabel(safeMinPlayers, safeMaxPlayers),
      minPlayers: safeMinPlayers,
      maxPlayers: safeMaxPlayers,
      priceKz: resolvedPriceKz,
      gamePriceKz: (() => {
        if (isFreeCase || isFreeCasePrice(resolvedPriceKz)) return null;
        const trimmed = gamePriceInput.trim();
        if (!trimmed) return null;
        const n = Number(trimmed);
        return Number.isFinite(n) && n >= 0 ? Math.min(10000000, Math.round(n)) : null;
      })(),
      evidenceImages,
      includedItems: caseItemToEdit?.includedItems || [
        'Dossiê Policial Completo em PDF Diagramado',
        'Laudos Médicos e Exames Cadavéricos',
        'Fichas com Interrogatórios de Suspeitos',
        'Folha de Dedução do Investigador',
        'Envelope Selado com Solução Oficial'
      ],
      vault: {
        pdfFileName: pdfFileName.trim() || 'Manual_Completo_Inquerito.pdf',
        pdfFileSize: pdfFileSize.trim() || '2.4 MB',
        culpritName: culpritName.trim() || 'Autor Sob Segredo de Justiça',
        culpritMotive: culpritMotive.trim() || 'Motivo apurado nos autos.',
        howItHappened: howItHappened.trim() || 'Dinâmica e cronologia do crime.',
        brokenAlibiProof: brokenAlibiProof.trim() || 'Contradição material que desmonta o álibi.',
        stepByStepChronology: caseItemToEdit?.vault?.stepByStepChronology || [
          'Passo 1: Aproximação do autor.',
          'Passo 2: Execução premeditada.',
          'Passo 3: Fuga com ocultação das provas.'
        ],
        adminPrivateNotes: caseItemToEdit?.vault?.adminPrivateNotes || 'Cadastrado no painel administrativo.'
      }
    };
  };

  const handleSaveWithStatus = (newStatus?: PublicationStatus) => {
    const targetStatus = newStatus ?? status;
    if (!validateForm(targetStatus)) return;
    const payload = buildCurrentPayload(targetStatus);
    onSave(payload, caseItemToEdit?.id);
    onClose();
  };

  const handlePreview = () => {
    if (!validateForm(status)) return;
    const payload = buildCurrentPayload(status);
    const tempCase: ColdCaseItem = {
      ...payload,
      id: caseItemToEdit?.id || 'preview-temp-id',
      createdAt: caseItemToEdit?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    onOpenPreview(tempCase);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-sm">
      <div className="relative w-full max-w-5xl bg-[#111114] border border-stone-700 overflow-hidden flex flex-col max-h-[94vh]">
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-stone-800 bg-[#0A0A0C] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-mono text-red-400 font-bold uppercase tracking-wider">
              <span>ÁREA ADMINISTRATIVA · GESTÃO DE CASOS</span>
              <span aria-hidden="true">·</span>
              <span>{caseItemToEdit ? `A EDITAR ${formattedCaseNumber}` : 'ADICIONAR NOVO CASO'}</span>
            </div>
            <h2 className="text-xl font-cinzel font-bold text-[#F2EFE9] mt-0.5">
              {caseItemToEdit ? caseItemToEdit.title : (title || 'Novo Caso Criminal')}
            </h2>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              onClick={handlePreview}
              type="button"
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#16161B] hover:bg-stone-800 text-stone-200 hover:text-white text-xs font-mono font-bold transition-colors cursor-pointer border border-stone-700"
            >
              <Eye className="w-3.5 h-3.5 text-amber-400" />
              <span>Pré-visualização</span>
            </button>

            <button
              onClick={onClose}
              type="button"
              aria-label="Fechar editor"
              className="p-2 text-stone-400 hover:text-[#F2EFE9] hover:bg-stone-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-6 py-2 bg-[#0A0A0C] border-b border-stone-800 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab('info')}
            type="button"
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              activeTab === 'info'
                ? 'bg-[#16161B] text-[#F2EFE9] font-bold border-stone-700'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-amber-400" />
            <span>1. Caso & Jogadores</span>
          </button>

          <button
            onClick={() => setActiveTab('victims')}
            type="button"
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              activeTab === 'victims'
                ? 'bg-[#16161B] text-[#F2EFE9] font-bold border-stone-700'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Users className="w-3.5 h-3.5 text-red-400" />
            <span>2. Vítimas ({victims.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('media')}
            type="button"
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              activeTab === 'media'
                ? 'bg-[#16161B] text-[#F2EFE9] font-bold border-stone-700'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>3. Capa & Fotos ({evidenceImages.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('vault')}
            type="button"
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              activeTab === 'vault'
                ? 'bg-red-950/60 text-red-200 font-bold border-red-800'
                : 'border-transparent text-red-400 hover:text-red-300'
            }`}
          >
            <Lock className="w-3.5 h-3.5 text-red-400" />
            <span>4. Manual PDF & Cofre</span>
          </button>

          <button
            onClick={() => setActiveTab('review')}
            type="button"
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              activeTab === 'review'
                ? 'bg-emerald-950/50 text-emerald-200 font-bold border-emerald-800'
                : 'border-transparent text-emerald-400 hover:text-emerald-300'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>5. Estado ({status})</span>
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#111114]">
          {formError && (
            <div className="p-3.5 bg-red-950/80 border border-red-700 text-xs font-mono text-red-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <span>{formError}</span>
              </div>
              <button
                type="button"
                onClick={() => setFormError(null)}
                className="text-red-300 hover:text-white text-[11px] font-bold cursor-pointer shrink-0"
              >
                Fechar
              </button>
            </div>
          )}

          {activeTab === 'info' && (
            <div className="space-y-6">
              <div className="bg-[#0A0A0C] border border-stone-800 p-4 text-xs font-mono text-stone-400 leading-relaxed">
                Preencha os dados oficiais do processo. Os casos com país/região em <strong className="text-emerald-400">Angola</strong> destacam-se no catálogo com tarifa nacional reduzida.
              </div>

              {/* Row 1: Número, Título e Categoria */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-3 space-y-1">
                  <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                    Número do Caso <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 font-mono text-xs">CASO #</span>
                    <input
                      type="text"
                      value={caseNumberRaw}
                      onChange={(e) => setCaseNumberRaw(e.target.value)}
                      placeholder="0726"
                      className="w-full bg-[#0A0A0C] border border-stone-800 pl-18 pr-3 py-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600 font-bold"
                    />
                  </div>
                  <span className="text-[10px] font-mono text-stone-500">Exibição: {formattedCaseNumber}</span>
                </div>

                <div className="sm:col-span-6 space-y-1">
                  <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                    Título do Caso <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="O Último Testemunho"
                    className="w-full bg-[#0A0A0C] border border-stone-800 p-2 text-sm font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600 font-bold"
                  />
                </div>

                <div className="sm:col-span-3 space-y-1.5">
                  <label className="text-xs font-mono text-stone-300 block uppercase font-bold">Categoria</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CaseCategory)}
                    className="w-full bg-[#0A0A0C] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600 cursor-pointer"
                  >
                    {CASE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <div className="pt-0.5">
                    <CategoryBadge category={category} size="xs" />
                  </div>
                </div>
              </div>

              {/* Subtítulo */}
              <div className="space-y-1">
                <label className="text-xs font-mono text-stone-400 block uppercase font-bold">Subtítulo / Chamada Curta</label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Segredos Ocultos na Noite do Julgamento"
                  className="w-full bg-[#0A0A0C] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                />
              </div>

              {/* Localização Geográfica e Data */}
              <div className="p-4 bg-[#0A0A0C] border border-stone-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-mono text-red-400 font-bold uppercase flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5" />
                    <span>Localização do Caso & Regionalidade</span>
                  </div>
                  {isAngolaRegion && (
                    <span className="text-[10px] font-mono text-emerald-400 uppercase font-bold">
                      Região Nacional · Tarifa Angola Aplicável
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                      País / Região <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={countryRegion}
                      onChange={(e) => setCountryRegion(e.target.value)}
                      placeholder="Ex: Angola, Portugal, Brasil..."
                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600 font-bold"
                    />
                    <div className="flex flex-wrap gap-1 pt-1">
                      {REGION_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setCountryRegion(preset)}
                          className={`px-2 py-0.5 text-[10px] font-mono border cursor-pointer transition-colors ${
                            countryRegion === preset
                              ? 'border-red-600 bg-red-950/60 text-white font-bold'
                              : 'border-stone-800 bg-[#111114] text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                      Cenário / Local Exacto do Crime <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Ex: Condomínio Quinta das Belas, Luanda"
                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                      Data do Crime <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={crimeDate}
                      onChange={(e) => setCrimeDate(e.target.value)}
                      placeholder="14 de Outubro · 23h45"
                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                    />
                  </div>
                </div>
              </div>

              {/* Resumo Rápido das Vítimas (acesso ao separador dedicado) */}
              <div className="p-4 bg-[#0A0A0C] border border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-red-400 font-bold uppercase flex items-center gap-2">
                    <Users className="w-3.5 h-3.5" />
                    <span>Vítimas Associadas ao Caso ({victims.length})</span>
                  </div>
                  <p className="text-[11px] font-mono text-stone-400">
                    {victims.length === 0
                      ? 'Nenhuma vítima registada (opcional — ideal para desaparecimentos ou investigações sem vítima fatal).'
                      : victims.length === 1
                      ? `1 vítima registada: ${victims[0].name || 'Por preencher'}.`
                      : `${victims.length} vítimas registadas (${victims.map((v) => v.name || 'Sem nome').slice(0, 3).join(', ')}${victims.length > 3 ? '...' : ''}).`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('victims')}
                  className="px-3.5 py-2 bg-[#16161B] hover:bg-stone-800 border border-stone-700 text-xs font-mono font-bold text-[#F2EFE9] flex items-center gap-2 transition-colors cursor-pointer shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5 text-red-400" />
                  <span>Gerir Vítimas</span>
                </button>
              </div>

              {/* Descrição Pública */}
              <div className="space-y-1">
                <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                  Descrição / Resumo Apresentado ao Público <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Resumo envolvente que o cliente lerá no catálogo para se interessar pela investigação..."
                  className="w-full bg-[#0A0A0C] border border-stone-800 p-3 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                />
                <span className="text-[10px] font-mono text-stone-500">
                  Esta sinopse é exibida no catálogo público e no destaque editorial.
                </span>
              </div>

              {/* Dificuldade, Duração e Preço */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#0A0A0C] border border-stone-800">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                    Dificuldade do Caso <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as CaseDifficulty)}
                    className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600 cursor-pointer font-bold"
                  >
                    <option value="Fácil">Fácil (Verde)</option>
                    <option value="Intermédio">Intermédio (Amarelo Alaranjado)</option>
                    <option value="Difícil">Difícil (Vermelho)</option>
                    <option value="Extremo">Extremo (Roxo Intenso)</option>
                  </select>
                  <div className="pt-0.5">
                    <DifficultyPlate difficulty={difficulty} size="xs" showLevelBars />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                    Duração Estimada <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    placeholder="90 - 120 min"
                    className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                      Preço de Venda (Kz){' '}
                      <span className="text-[10px] font-normal text-stone-500">(Opcional)</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsPromotional((prev) => !prev);
                        }}
                        aria-pressed={isPromotional || isFreeCase}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono font-bold uppercase border transition-colors cursor-pointer ${
                          isPromotional || isFreeCase
                            ? 'bg-emerald-800 border-emerald-500 text-white'
                            : 'bg-[#111114] border-emerald-900/80 text-emerald-400 hover:bg-emerald-950/50'
                        }`}
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>{isPromotional || isFreeCase ? 'Promocional Activo' : 'Caso Promocional'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (isFreeCase) {
                            setIsFreeCase(false);
                            if (!priceInput.trim() || Number(priceInput) <= 0) {
                              setPriceInput('2500');
                            }
                          } else {
                            setIsFreeCase(true);
                            setIsPromotional(true);
                          }
                        }}
                        aria-pressed={isFreeCase}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono font-bold uppercase border transition-colors cursor-pointer ${
                          isFreeCase
                            ? 'bg-emerald-700 border-emerald-400 text-white'
                            : 'bg-[#111114] border-stone-700 text-stone-300 hover:border-emerald-700 hover:text-emerald-300'
                        }`}
                      >
                        <span>{isFreeCase ? 'Grátis (0 Kz)' : 'Definir 0 Kz'}</span>
                      </button>
                    </div>
                  </div>

                  {isFreeCase ? (
                    <div className="p-2.5 bg-emerald-950/35 border border-emerald-700/70 text-[11px] font-mono text-emerald-200 space-y-1">
                      <div className="font-bold text-emerald-300 uppercase">
                        Caso Promocional · Grátis (0 Kz)
                      </div>
                      <p className="text-[10px] text-emerald-200/80 leading-relaxed">
                        Exibido na secção <strong>Casos Promocionais</strong> com etiqueta <strong>GRÁTIS</strong>. Para definir um valor promocional pago, clique em &ldquo;Grátis (0 Kz)&rdquo; acima e introduza o montante desejado.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          value={priceInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPriceInput(val);
                            if (val.trim() === '0') {
                              setIsFreeCase(true);
                              setIsPromotional(true);
                            }
                          }}
                          placeholder="0 = Grátis (ou valor promocional)"
                          className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-emerald-400 font-bold tabular-nums focus:outline-none focus:border-red-600"
                        />
                        {isAngolaRegion && resolvedPriceKz !== 2500 && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsFreeCase(false);
                              setPriceInput('2500');
                            }}
                            className="shrink-0 px-2 py-2 border border-stone-800 hover:border-emerald-700 text-[10px] font-mono text-emerald-400 cursor-pointer"
                            title="Aplicar tarifa nacional Angola (2.500 Kz)"
                          >
                            2.500 Kz
                          </button>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-stone-400 pt-0.5 tabular-nums space-y-0.5">
                        {isFreeCasePrice(resolvedPriceKz) ? (
                          <span className="text-emerald-400 font-bold">
                            Valor 0 / vazio: será publicado como CASO PROMOCIONAL GRÁTIS (0 Kz)
                          </span>
                        ) : (
                          <>
                            <div>
                              Conversão pública:{' '}
                              <span className="text-[#F2EFE9] font-bold">
                                {formatPriceParts(resolvedPriceKz, 'BRL').fullText}
                              </span>{' '}
                              ·{' '}
                              <span className="text-[#F2EFE9] font-bold">
                                {formatPriceParts(resolvedPriceKz, 'EUR').fullText}
                              </span>
                            </div>
                            {isPromotional && (
                              <div className="text-emerald-400 font-bold">
                                Listado na secção Casos Promocionais com este valor especial.
                              </div>
                            )}
                          </>
                        )}
                      </div>
                      <div className="pt-2 border-t border-stone-800/80 space-y-1.5">
                        <label className="block text-[10px] font-mono uppercase tracking-wider text-amber-300 font-bold">
                          Preço do Jogo Interativo (Kz, opcional)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={gamePriceInput}
                          onChange={(e) => setGamePriceInput(e.target.value)}
                          placeholder={`Se vazio, usa o mesmo valor do PDF (${resolvedPriceKz.toLocaleString('pt-AO')} Kz)`}
                          className="w-full bg-[#111114] border border-amber-900/70 p-2 text-xs font-mono text-amber-300 font-bold tabular-nums focus:outline-none focus:border-amber-500"
                        />
                        <div className="text-[10px] font-mono text-stone-400 leading-relaxed">
                          Permite cobrar um valor diferente para quem quiser jogar no site com código único em vez de comprar apenas o PDF.
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Capacidade de Jogadores (Mínimo e Máximo) */}
              <div className="p-4 bg-[#0A0A0C] border border-stone-800 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-mono text-amber-400 font-bold uppercase flex items-center gap-2">
                    <Users className="w-3.5 h-3.5" />
                    <span>Número de Jogadores Recomendado</span>
                  </div>
                  <span
                    className={`text-xs font-mono font-bold px-2.5 py-0.5 border ${
                      playersValidationError
                        ? 'bg-red-950/60 border-red-700 text-red-300'
                        : 'bg-[#111114] border-stone-700 text-[#F2EFE9]'
                    }`}
                  >
                    Exibição Pública: {formattedPlayersPreview}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-stone-300 block uppercase font-bold">
                      Mínimo de Jogadores <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={minPlayersInput}
                      onChange={(e) => {
                        setMinPlayersInput(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] tabular-nums focus:outline-none focus:border-red-600 font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-stone-300 block uppercase font-bold">
                      Máximo de Jogadores <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={maxPlayersInput}
                      onChange={(e) => {
                        setMaxPlayersInput(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] tabular-nums focus:outline-none focus:border-red-600 font-bold"
                    />
                  </div>
                </div>

                {playersValidationError && (
                  <div className="text-[11px] font-mono text-red-400 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{playersValidationError}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] font-mono text-stone-500 mr-1 uppercase">Predefinições rápidas:</span>
                  {PLAYER_PRESETS.map((preset) => {
                    const isSelected =
                      !playersValidationError &&
                      safeMinPlayers === preset.min &&
                      safeMaxPlayers === preset.max;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setMinPlayersInput(String(preset.min));
                          setMaxPlayersInput(String(preset.max));
                          setFormError(null);
                        }}
                        className={`px-2.5 py-1 text-[10px] font-mono border cursor-pointer transition-colors ${
                          isSelected
                            ? 'border-red-600 bg-red-950/60 text-white font-bold'
                            : 'border-stone-800 bg-[#111114] text-stone-400 hover:text-stone-200'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'victims' && (
            <div className="space-y-6">
              {uploadError && (
                <div className="p-3 bg-red-950/80 border border-red-700 text-xs font-mono text-red-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              <input
                type="file"
                ref={victimPhotoInputRef}
                accept="image/*"
                onChange={handleVictimPhotoUpload}
                className="hidden"
              />

              <div className="p-4 bg-[#0A0A0C] border border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-red-400 font-bold uppercase flex items-center gap-2">
                    <Users className="w-4 h-4" />
                    <span>Gestão Dinâmica de Vítimas ({victims.length})</span>
                  </div>
                  <p className="text-xs font-mono text-stone-400 leading-relaxed">
                    Registar vítimas é <strong className="text-stone-200">opcional</strong> e <strong className="text-stone-200">sem limite de quantidade</strong>. Adicione 0 vítimas (ex.: desaparecimentos ou fraudes), 1 vítima ou várias (ex.: serial killer, massacre ou homicídios múltiplos).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {victims.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const allCollapsed = victims.every((v) => v.id && collapsedVictims[v.id]);
                        const next: Record<string, boolean> = {};
                        victims.forEach((v) => {
                          if (v.id) next[v.id] = !allCollapsed;
                        });
                        setCollapsedVictims(next);
                      }}
                      className="px-3 py-2 bg-[#111114] hover:bg-stone-800 border border-stone-700 text-xs font-mono text-stone-300 cursor-pointer transition-colors"
                    >
                      {victims.every((v) => v.id && collapsedVictims[v.id]) ? 'Expandir Todas' : 'Recolher Todas'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleAddVictim}
                    className="flex items-center gap-2 px-4 py-2 bg-red-700 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>+ Adicionar Vítima</span>
                  </button>
                </div>
              </div>

              {victims.length === 0 ? (
                <div className="p-10 bg-[#0A0A0C] border border-dashed border-stone-800 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-[#111114] border border-stone-800 flex items-center justify-center mx-auto">
                    <User className="w-5 h-5 text-stone-500" />
                  </div>
                  <div className="space-y-1.5 max-w-lg mx-auto">
                    <h3 className="text-sm font-cinzel font-bold text-[#F2EFE9] uppercase">
                      Caso Sem Vítima Registada (Opcional)
                    </h3>
                    <p className="text-xs font-mono text-stone-400 leading-relaxed">
                      Na página pública, o dossiê adaptará a ficha automaticamente sem apresentar campos de vítima vazios. Se esta investigação envolver uma ou mais vítimas, adicione-as abaixo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddVictim}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-red-700 hover:bg-red-600 text-white text-xs font-mono font-bold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Adicionar Primeira Vítima</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {victims.map((vic, idx) => {
                    const vId = vic.id || `vic-idx-${idx}`;
                    const isCollapsed = Boolean(collapsedVictims[vId]);
                    const isUploadingThisVictim = uploadingVictimId === vId;
                    const ageValue =
                      typeof vic.age === 'number' && Number.isFinite(vic.age) && vic.age > 0
                        ? String(vic.age)
                        : '';

                    return (
                      <div
                        key={vId}
                        className="bg-[#0A0A0C] border border-stone-800 overflow-hidden"
                      >
                        {/* Header da Vítima */}
                        <div className="px-4 py-3 bg-[#111114] border-b border-stone-800 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="px-2 py-0.5 bg-red-950/60 border border-red-800 text-[10px] font-mono font-bold text-red-300 uppercase shrink-0 tabular-nums">
                              Vítima #{String(idx + 1).padStart(2, '0')}
                            </span>
                            <span className="text-sm font-cinzel font-bold text-[#F2EFE9] truncate">
                              {vic.name.trim() || 'Nova Vítima (por preencher)'}
                            </span>
                            {vic.occupation.trim() && (
                              <span className="hidden sm:inline text-[11px] font-mono text-stone-400 truncate">
                                · {vic.occupation}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleMoveVictim(idx, 'up')}
                              disabled={idx === 0}
                              title="Mover vítima para cima"
                              className="p-1.5 text-stone-400 hover:text-white disabled:opacity-30 hover:bg-stone-800 border border-stone-800 cursor-pointer transition-colors"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveVictim(idx, 'down')}
                              disabled={idx === victims.length - 1}
                              title="Mover vítima para baixo"
                              className="p-1.5 text-stone-400 hover:text-white disabled:opacity-30 hover:bg-stone-800 border border-stone-800 cursor-pointer transition-colors"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCollapsedVictims((prev) => ({ ...prev, [vId]: !prev[vId] }))
                              }
                              title={isCollapsed ? 'Expandir ficha' : 'Recolher ficha'}
                              className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 border border-stone-800 cursor-pointer transition-colors"
                            >
                              {isCollapsed ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronUp className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveVictim(vId)}
                              title="Remover esta vítima"
                              className="p-1.5 text-stone-400 hover:text-red-400 hover:bg-red-950/60 border border-stone-800 hover:border-red-800 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {!isCollapsed && (
                          <div className="p-4 sm:p-5 space-y-4">
                            {/* Identidade & Foto */}
                            <div className="flex flex-col md:flex-row gap-5">
                              {/* Foto da Vítima */}
                              <div className="w-full md:w-52 shrink-0 space-y-2.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-mono text-stone-400 uppercase font-bold">
                                    Fotografia (Opcional)
                                  </span>
                                  {vic.photoUrl && (
                                    <span
                                      className={`text-[9px] font-mono font-bold px-1.5 py-0.5 border ${
                                        isTemporaryLocalUploadUrl(vic.photoUrl)
                                          ? 'bg-red-950/70 text-red-300 border-red-700'
                                          : 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                                      }`}
                                    >
                                      {isTemporaryLocalUploadUrl(vic.photoUrl) ? 'LOCAL' : 'PÚBLICA'}
                                    </span>
                                  )}
                                </div>

                                <div className="w-28 h-32 md:w-full md:h-40 border border-stone-800 bg-[#111114] overflow-hidden flex items-center justify-center">
                                  {vic.photoUrl ? (
                                    <SafeImage
                                      src={vic.photoUrl}
                                      alt={vic.name || `Vítima ${idx + 1}`}
                                      fallbackLabel="Sem foto"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <span className="text-[10px] font-mono text-stone-500 text-center px-2">
                                      Sem Fotografia
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isUploadingThisVictim}
                                    onClick={() => {
                                      setUploadingVictimId(vId);
                                      victimPhotoInputRef.current?.click();
                                    }}
                                    className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 bg-[#111114] hover:bg-stone-800 border border-stone-700 text-stone-200 font-mono text-[11px] font-bold cursor-pointer transition-colors"
                                  >
                                    {isUploadingThisVictim ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Upload className="w-3 h-3" />
                                    )}
                                    <span>{isUploadingThisVictim ? 'A enviar...' : 'Carregar'}</span>
                                  </button>

                                  {vic.photoUrl && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveVictimPhoto(vId)}
                                      title="Apagar fotografia desta vítima"
                                      className="px-2.5 py-1.5 bg-[#111114] hover:bg-red-950/60 text-red-400 border border-stone-700 hover:border-red-800 font-mono text-[11px] cursor-pointer transition-colors"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>

                                <div className="flex gap-1.5">
                                  <input
                                    type="url"
                                    value={victimUrlInputs[vId] || ''}
                                    onChange={(e) =>
                                      setVictimUrlInputs((prev) => ({
                                        ...prev,
                                        [vId]: e.target.value
                                      }))
                                    }
                                    placeholder="https://... (foto)"
                                    className="flex-1 min-w-0 bg-[#111114] border border-stone-800 px-2 py-1 text-[11px] font-mono text-[#F2EFE9] focus:outline-none focus:border-emerald-500"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleApplyVictimUrl(vId)}
                                    className="px-2 py-1 bg-[#16161B] hover:bg-stone-800 border border-stone-700 text-emerald-300 font-mono text-[10px] font-bold cursor-pointer shrink-0"
                                  >
                                    OK
                                  </button>
                                </div>
                              </div>

                              {/* Campos de Dados da Vítima */}
                              <div className="flex-1 space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                                  <div className="sm:col-span-6 space-y-1">
                                    <label className="text-[11px] font-mono text-stone-300 block font-bold">
                                      Nome Completo <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                      type="text"
                                      value={vic.name}
                                      onChange={(e) =>
                                        handleUpdateVictimField(vId, 'name', e.target.value)
                                      }
                                      placeholder="Ex: Henrique Albuquerque"
                                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600 font-bold"
                                    />
                                  </div>

                                  <div className="sm:col-span-2 space-y-1">
                                    <label className="text-[11px] font-mono text-stone-400 block">
                                      Idade (Opc.)
                                    </label>
                                    <input
                                      type="number"
                                      min={1}
                                      max={150}
                                      value={ageValue}
                                      onChange={(e) => {
                                        const raw = e.target.value.trim();
                                        handleUpdateVictimField(
                                          vId,
                                          'age',
                                          raw === '' ? null : Math.max(0, Number(raw))
                                        );
                                      }}
                                      placeholder="42"
                                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                                    />
                                  </div>

                                  <div className="sm:col-span-4 space-y-1">
                                    <label className="text-[11px] font-mono text-stone-400 block">
                                      Profissão / Ocupação
                                    </label>
                                    <input
                                      type="text"
                                      value={vic.occupation}
                                      onChange={(e) =>
                                        handleUpdateVictimField(vId, 'occupation', e.target.value)
                                      }
                                      placeholder="Ex: Advogado e Ex-Promotor"
                                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                                    />
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div className="space-y-1">
                                    <label className="text-[11px] font-mono text-stone-400 flex items-center gap-1.5">
                                      <Calendar className="w-3 h-3 text-red-400" />
                                      <span>Data do Crime / Ocorrência (quando aplicável)</span>
                                    </label>
                                    <input
                                      type="text"
                                      value={vic.crimeDate || ''}
                                      onChange={(e) =>
                                        handleUpdateVictimField(vId, 'crimeDate', e.target.value)
                                      }
                                      placeholder="Ex: 14 de Outubro · 23h45"
                                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <label className="text-[11px] font-mono text-stone-400 flex items-center gap-1.5">
                                      <MapPin className="w-3 h-3 text-red-400" />
                                      <span>Local Específico (quando aplicável)</span>
                                    </label>
                                    <input
                                      type="text"
                                      value={vic.location || ''}
                                      onChange={(e) =>
                                        handleUpdateVictimField(vId, 'location', e.target.value)
                                      }
                                      placeholder="Ex: Escritório Privado, Ala Norte"
                                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                                    />
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[11px] font-mono text-stone-300 block font-bold">
                                    Circunstâncias da Morte / Ocorrência
                                  </label>
                                  <textarea
                                    rows={2}
                                    value={vic.circumstances || ''}
                                    onChange={(e) =>
                                      handleUpdateVictimField(vId, 'circumstances', e.target.value)
                                    }
                                    placeholder="Ex: Encontrado no escritório trancado por dentro, sinais de envenenamento e ausência de arrombamento..."
                                    className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                                  />
                                </div>

                                <div className="space-y-1">
                                  <label className="text-[11px] font-mono text-stone-400 block">
                                    Biografia & Histórico Individual
                                  </label>
                                  <textarea
                                    rows={2}
                                    value={vic.biography}
                                    onChange={(e) =>
                                      handleUpdateVictimField(vId, 'biography', e.target.value)
                                    }
                                    placeholder="Antecedentes pessoais, ligações com suspeitos e contexto relevante desta vítima..."
                                    className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={handleAddVictim}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-[#16161B] hover:bg-stone-800 border border-stone-700 text-xs font-mono font-bold text-[#F2EFE9] cursor-pointer transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-red-400" />
                      <span>+ Adicionar Outra Vítima</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'media' && (
            <div className="space-y-8">
              {cloudinaryConfigured === true ? (
                <div className="p-3.5 bg-emerald-950/30 border border-emerald-800/70 flex items-center gap-3 text-xs font-mono text-emerald-200">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    <strong>Cloudinary Ativo:</strong> todas as fotos enviadas ficam guardadas permanentemente na nuvem e visíveis para todos os visitantes em qualquer dispositivo.
                  </span>
                </div>
              ) : cloudinaryConfigured === false ? (
                <div className="p-4 bg-amber-950/35 border border-amber-700/80 flex items-start gap-3 text-xs font-mono text-amber-100 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <p>
                      <strong>Cloudinary não configurado neste servidor:</strong> se carregar um ficheiro do PC aqui, ele fica gravado apenas no disco temporário deste servidor (<code>/uploads/...</code>) e <strong>outros clientes não verão a imagem</strong> se acederem noutro endereço ou após o servidor reiniciar.
                    </p>
                    <p className="text-amber-200/90">
                      <strong>Para que todos os clientes vejam as fotos:</strong> configure gratuitamente as 3 variáveis <code className="text-white">CLOUDINARY_CLOUD_NAME</code>, <code className="text-white">CLOUDINARY_API_KEY</code> e <code className="text-white">CLOUDINARY_API_SECRET</code> no Render — ou cole abaixo um <strong>link directo público (<code className="text-white">https://...</code>)</strong> da imagem (ex.: ImgBB, Postimages ou Cloudinary).
                    </p>
                  </div>
                </div>
              ) : null}

              {temporaryLocalUrlsCount > 0 && (
                <div className="p-4 bg-red-950/60 border border-red-700 flex items-start gap-3 text-xs font-mono text-red-100 leading-relaxed">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Atenção ({temporaryLocalUrlsCount} {temporaryLocalUrlsCount === 1 ? 'imagem temporária' : 'imagens temporárias'}):</strong>{' '}
                    existem imagens neste caso a apontar para <code className="text-white">/uploads/public_previews/...</code>. Só costumam aparecer na sua própria sessão/cache local e falham para outros utilizadores. Substitua por um envio com Cloudinary activo, por um link directo <code className="text-white">https://...</code> ou por uma capa do sistema.
                  </span>
                </div>
              )}

              {uploadError && (
                <div className="p-3 bg-red-950/80 border border-red-700 text-xs font-mono text-red-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{uploadError}</span>
                </div>
              )}

              {/* 1. Capa do Caso */}
              <div className="space-y-4 p-5 bg-[#0A0A0C] border border-stone-800">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-stone-200 font-bold uppercase">
                    <ImageIcon className="w-4 h-4 text-emerald-400" />
                    <span>Capa do Caso</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {coverImage && (
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 border ${
                          isTemporaryLocalUploadUrl(coverImage)
                            ? 'bg-red-950/70 text-red-300 border-red-700'
                            : 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                        }`}
                      >
                        {isTemporaryLocalUploadUrl(coverImage)
                          ? 'LOCAL TEMPORÁRIO (SÓ ESTE SERVIDOR)'
                          : 'VISÍVEL PARA TODOS'}
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-stone-400">Exibida no catálogo público</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-start gap-6">
                  <div className="w-36 h-48 overflow-hidden border border-stone-700 bg-[#111114] shrink-0 relative flex items-center justify-center">
                    {coverImage ? (
                      <SafeImage
                        src={coverImage}
                        alt="Capa"
                        fallbackLabel="Capa indisponível"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[10px] font-mono text-stone-500 uppercase text-center px-2">Sem Capa</span>
                    )}
                  </div>

                  <div className="space-y-3 flex-1 w-full">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="file"
                        ref={coverImageInputRef}
                        accept="image/*"
                        onChange={handleCoverFileUpload}
                        className="hidden"
                      />
                      <button
                        onClick={() => coverImageInputRef.current?.click()}
                        type="button"
                        disabled={isUploadingCover}
                        className="flex items-center justify-center gap-2 px-4 py-2.5 bg-red-700 hover:bg-red-600 disabled:opacity-50 text-white font-mono text-xs font-bold transition-colors cursor-pointer"
                      >
                        {isUploadingCover ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        <span>
                          {isUploadingCover
                            ? 'A carregar imagem...'
                            : 'Carregar Nova Capa'}
                        </span>
                      </button>

                      {coverImage && (
                        <button
                          onClick={handleRemoveCoverImage}
                          type="button"
                          className="flex items-center gap-1.5 px-3.5 py-2.5 bg-[#111114] hover:bg-red-950/60 text-red-400 border border-stone-700 hover:border-red-800 font-mono text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remover Capa</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <label className="text-[11px] font-mono text-stone-300 flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Ou colar link directo da imagem (https://...):</span>
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="url"
                          value={coverUrlInput}
                          onChange={(e) => setCoverUrlInput(e.target.value)}
                          placeholder="https://i.ibb.co/.../capa.jpg"
                          className="flex-1 bg-[#111114] border border-stone-800 px-3 py-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-emerald-500"
                        />
                        <button
                          type="button"
                          onClick={handleApplyCoverUrl}
                          className="px-3.5 py-2 bg-[#16161B] hover:bg-stone-800 border border-stone-700 text-emerald-300 font-mono text-xs font-bold transition-colors cursor-pointer shrink-0"
                        >
                          Aplicar Link
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-mono text-stone-400 block">Ou seleccionar uma imagem do sistema:</label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                        {AVAILABLE_COVERS.map((cov, idx) => (
                          <div
                            key={idx}
                            onClick={() => setCoverImage(cov.url)}
                            className={`p-1 border cursor-pointer transition-colors ${
                              coverImage === cov.url ? 'border-red-600 bg-red-950/40' : 'border-stone-800 bg-[#111114] hover:border-stone-700'
                            }`}
                          >
                            <img src={cov.url} alt={cov.label} className="aspect-16/10 object-cover mb-1" />
                            <div className="text-[9px] font-mono text-stone-300 truncate">{cov.label}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Fotografias de Apresentação */}
              <div className="space-y-4 p-5 bg-[#0A0A0C] border border-stone-800">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-stone-200 font-bold uppercase">
                    <ImageIcon className="w-4 h-4 text-amber-400" />
                    <span>Fotografias e Outras Imagens de Apresentação ({evidenceImages.length})</span>
                  </div>
                  {evidenceImages.length > 0 && (
                    <button
                      onClick={handleRemoveAllEvidencePhotos}
                      type="button"
                      className="flex items-center gap-1.5 px-2.5 py-1 bg-red-950/60 hover:bg-red-900 text-red-300 border border-red-800 text-[11px] font-mono font-bold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Apagar Todas as Fotos</span>
                    </button>
                  )}
                </div>

                <div className="bg-[#111114] border border-stone-800 p-4 space-y-3">
                  <div className="text-xs font-mono text-stone-300 font-bold uppercase">
                    + Adicionar Nova Fotografia de Apresentação
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-6 space-y-1">
                      <label className="text-[10px] font-mono text-stone-400 block">Título da Imagem</label>
                      <input
                        type="text"
                        value={newPhotoTitle}
                        onChange={(e) => setNewPhotoTitle(e.target.value)}
                        placeholder="Ex: Foto da Câmara do Portão Norte"
                        className="w-full bg-[#0A0A0C] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                      />
                    </div>
                    <div className="sm:col-span-3 space-y-1">
                      <label className="text-[10px] font-mono text-stone-400 block">Tag / Tipo</label>
                      <select
                        value={newPhotoTag}
                        onChange={(e) => setNewPhotoTag(e.target.value)}
                        className="w-full bg-[#0A0A0C] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                      >
                        <option value="PERÍCIA">PERÍCIA</option>
                        <option value="VESTÍGIOS">VESTÍGIOS</option>
                        <option value="CÂMARA CCTV">CÂMARA CCTV</option>
                        <option value="INTERROGATÓRIO">INTERROGATÓRIO</option>
                        <option value="DOCUMENTAL">DOCUMENTAL</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3 flex items-end">
                      <input
                        type="file"
                        ref={extraPhotoInputRef}
                        accept="image/*"
                        onChange={handleExtraPhotoUpload}
                        className="hidden"
                      />
                      <button
                        onClick={() => extraPhotoInputRef.current?.click()}
                        type="button"
                        disabled={isUploadingPhoto}
                        className="w-full py-2 px-3 bg-stone-800 hover:bg-stone-700 disabled:opacity-50 text-white text-xs font-mono font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-stone-700"
                      >
                        {isUploadingPhoto ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>{isUploadingPhoto ? 'A enviar...' : 'Carregar Imagem'}</span>
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-stone-400 block">Legenda Explicativa Autorizada</label>
                    <input
                      type="text"
                      value={newPhotoCaption}
                      onChange={(e) => setNewPhotoCaption(e.target.value)}
                      placeholder="Breve nota pericial permitida para os clientes visualizarem..."
                      className="w-full bg-[#0A0A0C] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div className="space-y-1 pt-1 border-t border-stone-800/80">
                    <label className="text-[10px] font-mono text-stone-300 flex items-center gap-1.5">
                      <Link2 className="w-3 h-3 text-emerald-400" />
                      <span>Ou adicionar fotografia por link directo (https://...):</span>
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={newPhotoUrl}
                        onChange={(e) => setNewPhotoUrl(e.target.value)}
                        placeholder="https://i.ibb.co/.../evidencia.jpg"
                        className="flex-1 bg-[#0A0A0C] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={handleAddExtraPhotoByUrl}
                        className="px-3.5 py-2 bg-[#16161B] hover:bg-stone-800 border border-stone-700 text-emerald-300 font-mono text-xs font-bold transition-colors cursor-pointer shrink-0"
                      >
                        Adicionar por Link
                      </button>
                    </div>
                  </div>
                </div>

                <input
                  type="file"
                  ref={replacePhotoInputRef}
                  accept="image/*"
                  onChange={handleReplacePhotoFile}
                  className="hidden"
                />

                <div className="space-y-3 pt-2">
                  {evidenceImages.map((img, idx) => (
                    <div
                      key={img.id}
                      className="p-3.5 bg-[#111114] border border-stone-800 hover:border-stone-700 transition-colors space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <span className="text-[11px] font-mono text-stone-500 font-bold w-6 text-center tabular-nums">
                            #{idx + 1}
                          </span>
                          <div className="w-16 h-14 border border-stone-800 shrink-0 overflow-hidden bg-[#0A0A0C]">
                            <SafeImage
                              src={img.imageUrl}
                              alt={img.title}
                              fallbackLabel="Erro"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-mono font-bold text-[#F2EFE9] truncate">{img.title}</span>
                              <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 border ${
                                img.isVisible !== false
                                  ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                                  : 'bg-stone-900 text-stone-400 border-stone-800'
                              }`}>
                                {img.isVisible !== false ? 'VISÍVEL AO PÚBLICO' : 'OCULTO'}
                              </span>
                              {isTemporaryLocalUploadUrl(img.imageUrl) && (
                                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 border bg-red-950/70 text-red-300 border-red-700">
                                  TEMPORÁRIO (/uploads)
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] font-mono text-amber-400 mt-0.5">{img.tag}</div>
                            <div className="text-[10px] font-mono text-stone-400 truncate max-w-sm">{img.caption}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                          <button
                            onClick={() => handleToggleVisibility(img.id)}
                            type="button"
                            className={`p-1.5 transition-colors cursor-pointer border ${
                              img.isVisible !== false
                                ? 'bg-emerald-950/40 text-emerald-400 border-emerald-800 hover:bg-emerald-900/60'
                                : 'bg-stone-900 text-stone-400 border-stone-800 hover:text-white'
                            }`}
                            title={img.isVisible !== false ? 'Ocultar imagem do catálogo' : 'Tornar imagem visível no catálogo'}
                          >
                            {img.isVisible !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          </button>

                          <button
                            onClick={() => handleMovePhoto(idx, 'up')}
                            disabled={idx === 0}
                            type="button"
                            className="p-1.5 text-stone-400 hover:text-white disabled:opacity-30 hover:bg-stone-800 transition-colors cursor-pointer border border-stone-800"
                            title="Mover para cima"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleMovePhoto(idx, 'down')}
                            disabled={idx === evidenceImages.length - 1}
                            type="button"
                            className="p-1.5 text-stone-400 hover:text-white disabled:opacity-30 hover:bg-stone-800 transition-colors cursor-pointer border border-stone-800"
                            title="Mover para baixo"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => {
                              setReplacingPhotoId(img.id);
                              replacePhotoInputRef.current?.click();
                            }}
                            type="button"
                            className="p-1.5 text-stone-400 hover:text-amber-300 hover:bg-stone-800 transition-colors cursor-pointer border border-stone-800"
                            title="Substituir carregando novo ficheiro"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => {
                              if (editingLinkPhotoId === img.id) {
                                setEditingLinkPhotoId(null);
                                setEditingLinkUrl('');
                              } else {
                                setEditingLinkPhotoId(img.id);
                                setEditingLinkUrl(img.imageUrl.startsWith('https://') ? img.imageUrl : '');
                              }
                            }}
                            type="button"
                            className={`p-1.5 transition-colors cursor-pointer border ${
                              editingLinkPhotoId === img.id
                                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-700'
                                : 'text-stone-400 hover:text-emerald-300 hover:bg-stone-800 border-stone-800'
                            }`}
                            title="Substituir colando link directo (https://...)"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => handleRemovePhoto(img.id)}
                            type="button"
                            className="p-1.5 text-stone-400 hover:text-red-400 hover:bg-stone-900 transition-colors cursor-pointer border border-stone-800"
                            title="Eliminar fotografia"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {editingLinkPhotoId === img.id && (
                        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-stone-800/80">
                          <input
                            type="url"
                            value={editingLinkUrl}
                            onChange={(e) => setEditingLinkUrl(e.target.value)}
                            placeholder="Cole o novo link directo https://... para esta imagem"
                            className="flex-1 bg-[#0A0A0C] border border-stone-700 px-3 py-1.5 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-emerald-500"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleReplacePhotoByUrl(img.id)}
                              className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-700 text-white font-mono text-xs font-bold transition-colors cursor-pointer"
                            >
                              Aplicar Novo Link
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingLinkPhotoId(null);
                                setEditingLinkUrl('');
                              }}
                              className="px-3 py-1.5 bg-[#0A0A0C] hover:bg-stone-800 border border-stone-700 text-stone-300 font-mono text-xs transition-colors cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'vault' && (
            <div className="space-y-6">
              <div className="p-5 bg-red-950/20 border border-red-800 space-y-2">
                <div className="flex items-center gap-2.5 text-red-400 font-mono font-bold text-xs uppercase tracking-wider">
                  <Lock className="w-4 h-4 text-red-400 shrink-0" />
                  <span>ÁREA PRIVADA · MODELO DE ENTREGA MANUAL VIA WHATSAPP</span>
                </div>
                <p className="text-xs text-stone-300 leading-relaxed">
                  <strong>Entrega Exclusiva pelo Proprietário:</strong> O dossiê completo em PDF (14 a 16 páginas) permanece consigo. O site não efectua downloads automáticos. O envio do PDF e a confirmação de pagamento são feitos manualmente via WhatsApp.
                </p>
              </div>

              <div className="p-5 bg-[#0A0A0C] border border-stone-800 space-y-4">
                <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                  <div className="text-xs font-mono text-[#F2EFE9] font-bold uppercase flex items-center gap-2">
                    <FileText className="w-4 h-4 text-amber-400" />
                    <span>Registo Administrativo do Dossiê Completo</span>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 px-2 py-0.5 border border-emerald-800">
                    PROTEÇÃO ATIVA
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-stone-400 block uppercase font-bold">
                      Nome do Ficheiro PDF (Arquivo Local)
                    </label>
                    <input
                      type="text"
                      value={pdfFileName}
                      onChange={(e) => setPdfFileName(e.target.value)}
                      placeholder="Dossie_Oficial_Caso_0726.pdf"
                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600 font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-stone-400 block uppercase font-bold">
                      Dimensão / Número de Páginas
                    </label>
                    <input
                      type="text"
                      value={pdfFileSize}
                      onChange={(e) => setPdfFileSize(e.target.value)}
                      placeholder="15 Páginas A4 · 2.4 MB"
                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600 font-bold"
                    />
                  </div>
                </div>

                <input
                  type="file"
                  ref={pdfInputRef}
                  accept=".pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setPdfFileName(f.name);
                      setPdfFileSize(`${(f.size / (1024 * 1024)).toFixed(1)} MB`);
                    }
                  }}
                  className="hidden"
                />

                <div className="p-3 bg-[#111114] border border-stone-800 text-[11px] font-mono text-stone-400 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Garantia COLD CASE: Nenhum visitante consegue aceder à solução ou descarregar o manual pelo site.</span>
                </div>
              </div>

              <div className="p-5 bg-[#0A0A0C] border border-stone-800 space-y-4">
                <div className="text-xs font-mono text-red-400 font-bold uppercase flex items-center gap-2 border-b border-stone-800 pb-2">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Solução Secreta do Mistério (Oculta do Público)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-stone-300 block uppercase font-bold">
                      Identidade Real do Culpado
                    </label>
                    <input
                      type="text"
                      value={culpritName}
                      onChange={(e) => setCulpritName(e.target.value)}
                      placeholder="Dr. Tiago Valente (Médico Particular)"
                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600 font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-mono text-stone-300 block uppercase font-bold">
                      Motivo Real do Crime
                    </label>
                    <input
                      type="text"
                      value={culpritMotive}
                      onChange={(e) => setCulpritMotive(e.target.value)}
                      placeholder="Dívida de 45 milhões que venceria no dia seguinte..."
                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-stone-300 block uppercase font-bold">
                    Como Tudo Aconteceu (Dinâmica dos Factos)
                  </label>
                  <textarea
                    rows={2}
                    value={howItHappened}
                    onChange={(e) => setHowItHappened(e.target.value)}
                    placeholder="Entrou na biblioteca, serviu o chá com sedativo hospitalar às 21h40 e fugiu pela janela..."
                    className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-stone-300 block uppercase font-bold">
                    A Falha Imperdoável no Álibi (A Chave da Dedução)
                  </label>
                  <input
                    type="text"
                    value={brokenAlibiProof}
                    onChange={(e) => setBrokenAlibiProof(e.target.value)}
                    placeholder="Tempo biológico de 30min de metabolização + molde de bota ortopédica tamanho 42"
                    className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'review' && (
            <div className="space-y-6">
              <div className="text-xs font-mono text-stone-400 leading-relaxed bg-[#0A0A0C] p-4 border border-stone-800">
                Seleccione o estado operacional deste inquérito. Pode publicar de imediato, guardar em rascunho ou <strong className="text-sky-300">agendar o dia e hora para lançamento automático</strong>.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div
                  onClick={() => setStatus('RASCUNHO')}
                  className={`p-4 border cursor-pointer transition-colors ${
                    status === 'RASCUNHO'
                      ? 'border-stone-400 bg-stone-900'
                      : 'border-stone-800 bg-[#0A0A0C] hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono font-bold text-stone-300 uppercase">
                      Rascunho
                    </span>
                    {status === 'RASCUNHO' && <Check className="w-4 h-4 text-white" />}
                  </div>
                  <p className="text-xs text-stone-400 leading-relaxed">
                    O caso ainda está em preparação. Permanece invisível na loja pública.
                  </p>
                </div>

                <div
                  onClick={() => setStatus('EM_REVISAO')}
                  className={`p-4 border cursor-pointer transition-colors ${
                    status === 'EM_REVISAO'
                      ? 'border-amber-600 bg-amber-950/30'
                      : 'border-stone-800 bg-[#0A0A0C] hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono font-bold text-amber-300 uppercase">
                      Em Revisão
                    </span>
                    {status === 'EM_REVISAO' && <Check className="w-4 h-4 text-amber-400" />}
                  </div>
                  <p className="text-xs text-stone-400 leading-relaxed">
                    A verificar informações, consistência dos laudos e a pré-visualização.
                  </p>
                </div>

                <div
                  onClick={() => setStatus('AGENDADO')}
                  className={`p-4 border cursor-pointer transition-colors ${
                    status === 'AGENDADO'
                      ? 'border-sky-500 bg-sky-950/35'
                      : 'border-stone-800 bg-[#0A0A0C] hover:border-sky-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono font-bold text-sky-300 uppercase flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5 text-sky-400" />
                      <span>Agendado</span>
                    </span>
                    {status === 'AGENDADO' && <Check className="w-4 h-4 text-sky-400" />}
                  </div>
                  <p className="text-xs text-stone-400 leading-relaxed">
                    Fica oculto ao público e é lançado automaticamente no dia e hora marcados.
                  </p>
                </div>

                <div
                  onClick={() => setStatus('PUBLICADO')}
                  className={`p-4 border cursor-pointer transition-colors ${
                    status === 'PUBLICADO'
                      ? 'border-emerald-600 bg-emerald-950/30'
                      : 'border-stone-800 bg-[#0A0A0C] hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono font-bold text-emerald-300 uppercase">
                      Publicado
                    </span>
                    {status === 'PUBLICADO' && <Check className="w-4 h-4 text-emerald-400" />}
                  </div>
                  <p className="text-xs text-stone-400 leading-relaxed">
                    Visível no catálogo público e activo para aquisição via WhatsApp.
                  </p>
                </div>

                <div
                  onClick={() => setStatus('ARQUIVADO')}
                  className={`p-4 border cursor-pointer transition-colors ${
                    status === 'ARQUIVADO'
                      ? 'border-red-800 bg-red-950/30'
                      : 'border-stone-800 bg-[#0A0A0C] hover:border-stone-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono font-bold text-stone-400 uppercase">
                      Arquivado
                    </span>
                    {status === 'ARQUIVADO' && <Check className="w-4 h-4 text-stone-400" />}
                  </div>
                  <p className="text-xs text-stone-400 leading-relaxed">
                    Indisponível para comercialização e oculto do catálogo público.
                  </p>
                </div>
              </div>

              {status === 'AGENDADO' && (
                <div className="p-5 bg-[#0A0A0C] border border-sky-700/70 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-mono font-bold text-sky-300 uppercase flex items-center gap-2">
                      <CalendarClock className="w-4 h-4 text-sky-400" />
                      <span>Programar Dia e Hora de Lançamento Automático</span>
                    </div>
                    <span className="text-[11px] font-mono text-stone-400">
                      Fuso horário local do seu dispositivo
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                        Dia do Lançamento <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        value={scheduleDate}
                        min={getTodayLocalDateStr()}
                        onChange={(e) => {
                          setScheduleDate(e.target.value);
                          setFormError(null);
                        }}
                        className="w-full bg-[#111114] border border-stone-700 p-2.5 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-sky-500 [color-scheme:dark] tabular-nums"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                        Hora Exacta <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="time"
                        value={scheduleTime}
                        onChange={(e) => {
                          setScheduleTime(e.target.value);
                          setFormError(null);
                        }}
                        className="w-full bg-[#111114] border border-stone-700 p-2.5 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-sky-500 [color-scheme:dark] tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono text-stone-400 mr-1">Atalhos:</span>
                    <button
                      type="button"
                      onClick={() => applySchedulePreset('plus2h')}
                      className="px-2.5 py-1 text-[11px] font-mono bg-[#16161B] hover:bg-stone-800 border border-stone-700 text-stone-200 cursor-pointer"
                    >
                      Daqui a 2h
                    </button>
                    <button
                      type="button"
                      onClick={() => applySchedulePreset('tomorrow18')}
                      className="px-2.5 py-1 text-[11px] font-mono bg-[#16161B] hover:bg-stone-800 border border-stone-700 text-stone-200 cursor-pointer"
                    >
                      Amanhã · 18:00
                    </button>
                    <button
                      type="button"
                      onClick={() => applySchedulePreset('friday20')}
                      className="px-2.5 py-1 text-[11px] font-mono bg-[#16161B] hover:bg-stone-800 border border-stone-700 text-stone-200 cursor-pointer"
                    >
                      Próxima Sexta · 20:00
                    </button>
                    <button
                      type="button"
                      onClick={() => applySchedulePreset('nextWeek18')}
                      className="px-2.5 py-1 text-[11px] font-mono bg-[#16161B] hover:bg-stone-800 border border-stone-700 text-stone-200 cursor-pointer"
                    >
                      +7 Dias · 18:00
                    </button>
                  </div>

                  <div className="pt-2 border-t border-stone-800/90 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                    {resolvedScheduledIso ? (
                      <>
                        <span className="text-sky-300 flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-sky-400" />
                          <span>
                            Publicação automática em:{' '}
                            <strong className="text-white">
                              {formatScheduledDateTimePt(resolvedScheduledIso)}
                            </strong>
                          </span>
                        </span>
                        <span
                          className={
                            Date.parse(resolvedScheduledIso) > Date.now()
                              ? 'text-emerald-400 font-bold'
                              : 'text-red-400 font-bold'
                          }
                        >
                          {Date.parse(resolvedScheduledIso) > Date.now()
                            ? formatScheduledCountdownPt(resolvedScheduledIso)
                            : 'Horário já passou — escolha uma data futura'}
                        </span>
                      </>
                    ) : (
                      <span className="text-amber-300">
                        Seleccione o dia e a hora para activar o lançamento automático.
                      </span>
                    )}
                  </div>
                </div>
              )}

              {isPromotional || isFreeCasePrice(resolvedPriceKz) ? (
                <div className="p-4 bg-[#0B1411] border border-emerald-800/70 rounded-lg flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-mono text-emerald-300 font-bold">
                      Priorizar nos Casos Promocionais do Início
                    </div>
                    <div className="text-[11px] font-mono text-stone-300 leading-relaxed">
                      Todos os casos promocionais publicados aparecem no carrossel <strong className="text-emerald-300">Casos Promocionais</strong> na aba Início e na secção separada no final do Arquivo. Marcar esta opção coloca este caso em primeiro lugar.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    aria-label="Priorizar nos Casos Promocionais do Início"
                    className="w-5 h-5 accent-emerald-500 cursor-pointer shrink-0"
                  />
                </div>
              ) : (
                <div className="p-4 bg-[#0A0A0C] border border-stone-800 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-mono text-[#F2EFE9] font-bold">
                      Incluir nos Destaques da Página Inicial (até 3)
                    </div>
                    <div className="text-[11px] font-mono text-stone-400">
                      Exibe este caso normal no carrossel principal de destaques da página inicial
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    aria-label="Incluir nos Destaques da Página Inicial"
                    className="w-5 h-5 accent-red-600 cursor-pointer shrink-0"
                  />
                </div>
              )}

              <div className="p-4 bg-[#0A0A0C] border border-stone-800 space-y-2 text-xs font-mono">
                <span className="text-stone-300 font-bold uppercase block">Checklist de Prontidão:</span>
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{formattedCaseNumber} · {title || 'Sem título'} ({countryRegion || 'Internacional'})</span>
                </div>
                {status === 'AGENDADO' && resolvedScheduledIso && (
                  <div className="flex items-center gap-2 text-sky-300 tabular-nums">
                    <CalendarClock className="w-4 h-4 text-sky-400" />
                    <span>
                      Agendamento automático: {formatScheduledDateTimePt(resolvedScheduledIso)} (
                      {formatScheduledCountdownPt(resolvedScheduledIso)})
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-emerald-400 tabular-nums">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Preço:{' '}
                    {isFreeCasePrice(resolvedPriceKz)
                      ? 'GRÁTIS (0 Kz · Edição Aberta)'
                      : `${resolvedPriceKz.toLocaleString('pt-AO')} Kz`}{' '}
                    · Dificuldade: {difficulty} · Jogadores: {formattedPlayersPreview}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Vítimas:{' '}
                    {victims.length === 0
                      ? '0 (Caso sem vítima fatal registada)'
                      : `${victims.length} ${victims.length === 1 ? 'vítima' : 'vítimas'} (${victims
                          .map((v) => v.name.trim() || 'Por preencher')
                          .slice(0, 3)
                          .join(', ')}${victims.length > 3 ? '...' : ''})`}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Manual PDF: {pdfFileName} ({pdfFileSize}) — Protegido na Área Privada</span>
                </div>
                {temporaryLocalUrlsCount > 0 ? (
                  <div className="flex items-start gap-2 text-amber-300 pt-1">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      Aviso de Imagens: {temporaryLocalUrlsCount} {temporaryLocalUrlsCount === 1 ? 'imagem está' : 'imagens estão'} em armazenamento local temporário (/uploads/) e não aparecerão para clientes noutros servidores.
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Imagens: todas as fotos estão em endereço público permanente</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Bottom Actions */}
        <div className="px-6 py-4 border-t border-stone-800 bg-[#0A0A0C] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs font-mono text-stone-400 tabular-nums">
            Estado Seleccionado:{' '}
            <strong className={status === 'AGENDADO' ? 'text-sky-300' : 'text-[#F2EFE9]'}>
              {status}
            </strong>
            {status === 'AGENDADO' && resolvedScheduledIso && (
              <span className="text-sky-400 ml-2">
                ({formatScheduledDateTimePt(resolvedScheduledIso)})
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-end">
            <button
              onClick={handlePreview}
              type="button"
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#16161B] hover:bg-stone-800 text-stone-200 text-xs font-mono font-bold transition-colors cursor-pointer border border-stone-700"
            >
              <Eye className="w-4 h-4 text-amber-400" />
              <span>Pré-visualização</span>
            </button>

            {status === 'AGENDADO' ? (
              <>
                <button
                  onClick={() => handleSaveWithStatus('PUBLICADO')}
                  type="button"
                  disabled={isUploadingCover || Boolean(uploadingVictimId) || isUploadingPhoto}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#16161B] hover:bg-stone-800 disabled:opacity-50 text-emerald-300 text-xs font-mono font-bold transition-colors cursor-pointer border border-emerald-800/70"
                >
                  <Check className="w-4 h-4" />
                  <span>Publicar Agora</span>
                </button>

                <button
                  onClick={() => handleSaveWithStatus('AGENDADO')}
                  type="button"
                  disabled={isUploadingCover || Boolean(uploadingVictimId) || isUploadingPhoto}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2.5 bg-sky-700 hover:bg-sky-600 active:bg-sky-800 disabled:opacity-50 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <CalendarClock className="w-4 h-4" />
                  <span>Confirmar Agendamento</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => handleSaveWithStatus(status === 'RASCUNHO' ? 'EM_REVISAO' : status)}
                  type="button"
                  disabled={isUploadingCover || Boolean(uploadingVictimId) || isUploadingPhoto}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#16161B] hover:bg-stone-800 disabled:opacity-50 text-[#F2EFE9] text-xs font-mono font-bold transition-colors cursor-pointer border border-stone-600"
                >
                  <Save className="w-4 h-4 text-stone-400" />
                  <span>Guardar</span>
                </button>

                <button
                  onClick={() => handleSaveWithStatus('PUBLICADO')}
                  type="button"
                  disabled={isUploadingCover || Boolean(uploadingVictimId) || isUploadingPhoto}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2.5 bg-red-700 hover:bg-red-600 active:bg-red-800 disabled:opacity-50 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Publicar Caso</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
