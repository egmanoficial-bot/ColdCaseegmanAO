import React, { useState, useRef, useEffect } from 'react';
import { CASE_CATEGORIES, ColdCaseItem, PublicationStatus, CaseDifficulty, CaseCategory, PublicEvidenceImage } from '../../types/case';
import {
  X,
  Save,
  Eye,
  FileText,
  User,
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
  AlertTriangle
} from 'lucide-react';
import { caseStorage } from '../../services/caseStorage';
import { SafeImage } from '../SafeImage';
import { normalizeCaseCategory } from '../../utils/caseStyles';
import { CategoryBadge, DifficultyPlate } from '../DossierMetaPlates';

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
  const [activeTab, setActiveTab] = useState<'info' | 'media' | 'vault' | 'review'>('info');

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

  const [victimName, setVictimName] = useState(caseItemToEdit?.victim.name || '');
  const [victimAge, setVictimAge] = useState(caseItemToEdit?.victim.age || 40);
  const [victimOccupation, setVictimOccupation] = useState(caseItemToEdit?.victim.occupation || 'Empresário');
  const [victimBiography, setVictimBiography] = useState(caseItemToEdit?.victim.biography || '');
  const [victimPhotoUrl, setVictimPhotoUrl] = useState(caseItemToEdit?.victim.photoUrl ?? '');

  const [countryRegion, setCountryRegion] = useState(caseItemToEdit?.countryRegion || 'Angola');
  const [location, setLocation] = useState(caseItemToEdit?.location || 'Luanda — Zona Sul');
  const [crimeDate, setCrimeDate] = useState(caseItemToEdit?.crimeDate || '14 de Outubro · 23h45');

  const [description, setDescription] = useState(caseItemToEdit?.shortSummary || '');
  const [fullDescription] = useState(caseItemToEdit?.fullDescription || '');

  const [difficulty, setDifficulty] = useState<CaseDifficulty>(
    caseItemToEdit?.difficulty === 'Normal' ? 'Intermédio' : (caseItemToEdit?.difficulty || 'Intermédio')
  );

  const [duration, setDuration] = useState(caseItemToEdit?.estimatedDuration || '90 - 120 min');
  const [playerCount] = useState(caseItemToEdit?.playerCount || '1 - 4 Jogadores (Casal ou Solo)');
  const [priceKz, setPriceKz] = useState<number>(caseItemToEdit?.priceKz || 2500);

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
  const [victimUrlInput, setVictimUrlInput] = useState('');

  const [status, setStatus] = useState<PublicationStatus>(caseItemToEdit?.status || 'RASCUNHO');
  const [featured, setFeatured] = useState<boolean>(caseItemToEdit?.featured || false);

  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isUploadingVictim, setIsUploadingVictim] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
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

  const temporaryLocalUrlsCount =
    (isTemporaryLocalUploadUrl(coverImage) ? 1 : 0) +
    (isTemporaryLocalUploadUrl(victimPhotoUrl) ? 1 : 0) +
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

  const handleVictimPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setIsUploadingVictim(true);
    try {
      const targetCaseId = caseItemToEdit?.id || tempCaseIdRef.current;
      const result = await caseStorage.uploadPresentationImageWithMeta(targetCaseId, file, 'evidence');
      if (victimPhotoUrl) {
        await caseStorage.deleteStorageImage(victimPhotoUrl);
      }
      setVictimPhotoUrl(result.imageUrl);
      if (!result.permanent) {
        setCloudinaryConfigured(false);
      }
    } catch (err: any) {
      setUploadError(err.message || 'Erro ao carregar foto da vítima.');
    } finally {
      setIsUploadingVictim(false);
      if (victimPhotoInputRef.current) victimPhotoInputRef.current.value = '';
    }
  };

  const handleApplyVictimUrl = async () => {
    setUploadError(null);
    const check = validateExternalImageUrl(victimUrlInput);
    if (!check.ok) {
      setUploadError(check.error);
      return;
    }
    if (victimPhotoUrl && victimPhotoUrl !== check.url) {
      await caseStorage.deleteStorageImage(victimPhotoUrl);
    }
    setVictimPhotoUrl(check.url);
    setVictimUrlInput('');
  };

  const handleRemoveVictimPhoto = async () => {
    if (victimPhotoUrl) {
      await caseStorage.deleteStorageImage(victimPhotoUrl);
    }
    setVictimPhotoUrl('');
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

  const buildCurrentPayload = (): Omit<ColdCaseItem, 'id' | 'createdAt' | 'updatedAt'> & { clientCaseId?: string } => {
    return {
      ...(!caseItemToEdit ? { clientCaseId: tempCaseIdRef.current } : {}),
      caseNumber: formattedCaseNumber,
      title: title.trim() || 'Novo Inquérito Policial',
      subtitle: subtitle.trim() || 'Dossiê Completo de Investigação Criminal',
      category,
      status,
      featured,
      coverImage,
      victim: {
        name: victimName.trim() || 'Nome da Vítima',
        age: Number(victimAge) || 40,
        occupation: victimOccupation.trim() || 'Ocupação',
        biography: victimBiography.trim() || 'Circunstâncias e antecedentes sob investigação.',
        photoUrl: victimPhotoUrl
      },
      countryRegion: countryRegion.trim() || 'Internacional',
      location: location.trim() || 'Local do Crime',
      crimeDate: crimeDate.trim() || 'Data do Crime',
      shortSummary: description.trim() || 'Resumo apresentado ao público para aguçar a curiosidade investigativa.',
      fullDescription: fullDescription.trim() || description.trim() || 'Descrição completa do local da ocorrência e achados preliminares.',
      difficulty,
      estimatedDuration: duration.trim() || '90 - 120 min',
      playerCount,
      priceKz: Number(priceKz) || 2500,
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
    const payload = buildCurrentPayload();
    if (newStatus) {
      payload.status = newStatus;
    }
    onSave(payload, caseItemToEdit?.id);
    onClose();
  };

  const handlePreview = () => {
    const payload = buildCurrentPayload();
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
            <span>1. Informações & Localização</span>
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
            <span>2. Capa & Fotos ({evidenceImages.length})</span>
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
            <span>3. Manual PDF & Cofre Privado</span>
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
            <span>4. Estado ({status})</span>
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#111114]">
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

              {/* Vítima */}
              <div className="p-4 bg-[#0A0A0C] border border-stone-800 space-y-3">
                <div className="text-xs font-mono text-red-400 font-bold uppercase flex items-center gap-2">
                  <User className="w-3.5 h-3.5" />
                  <span>Ficha da Vítima</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-6 space-y-1">
                    <label className="text-[11px] font-mono text-stone-400 block">Nome da Vítima</label>
                    <input
                      type="text"
                      value={victimName}
                      onChange={(e) => setVictimName(e.target.value)}
                      placeholder="Henrique Albuquerque"
                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[11px] font-mono text-stone-400 block">Idade</label>
                    <input
                      type="number"
                      value={victimAge}
                      onChange={(e) => setVictimAge(Number(e.target.value))}
                      placeholder="45"
                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                    />
                  </div>
                  <div className="sm:col-span-4 space-y-1">
                    <label className="text-[11px] font-mono text-stone-400 block">Profissão / Ocupação</label>
                    <input
                      type="text"
                      value={victimOccupation}
                      onChange={(e) => setVictimOccupation(e.target.value)}
                      placeholder="Advogado e Ex-Promotor"
                      className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-stone-400 block">Biografia e Histórico da Vítima</label>
                  <textarea
                    rows={2}
                    value={victimBiography}
                    onChange={(e) => setVictimBiography(e.target.value)}
                    placeholder="Conhecido por acumular segredos comprometedores e litígios contratuais com sócios..."
                    className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-red-600"
                  />
                </div>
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

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-mono text-stone-300 block uppercase font-bold">
                      Preço de Venda (Kz) <span className="text-red-500">*</span>
                    </label>
                    {isAngolaRegion && priceKz !== 2500 && (
                      <button
                        type="button"
                        onClick={() => setPriceKz(2500)}
                        className="text-[10px] font-mono text-emerald-400 hover:underline cursor-pointer"
                      >
                        Aplicar 2.500 Kz
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    value={priceKz}
                    onChange={(e) => setPriceKz(Number(e.target.value))}
                    placeholder="2500"
                    className="w-full bg-[#111114] border border-stone-800 p-2 text-xs font-mono text-emerald-400 font-bold tabular-nums focus:outline-none focus:border-red-600"
                  />
                </div>
              </div>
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

              {/* 2. Fotografia da Vítima */}
              <div className="space-y-3 p-5 bg-[#0A0A0C] border border-stone-800">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-stone-200 font-bold uppercase">
                    <User className="w-4 h-4 text-red-400" />
                    <span>Fotografia da Vítima</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {victimPhotoUrl && (
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 border ${
                          isTemporaryLocalUploadUrl(victimPhotoUrl)
                            ? 'bg-red-950/70 text-red-300 border-red-700'
                            : 'bg-emerald-950/60 text-emerald-300 border-emerald-800'
                        }`}
                      >
                        {isTemporaryLocalUploadUrl(victimPhotoUrl) ? 'TEMPORÁRIO' : 'PÚBLICO'}
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-stone-400">Opcional · Ficha forense</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="w-20 h-24 border border-stone-700 bg-[#111114] overflow-hidden flex items-center justify-center shrink-0">
                    {victimPhotoUrl ? (
                      <SafeImage
                        src={victimPhotoUrl}
                        alt="Vítima"
                        fallbackLabel="Vítima"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[10px] font-mono text-stone-500 text-center px-1">Sem Foto</span>
                    )}
                  </div>

                  <div className="flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="file"
                        ref={victimPhotoInputRef}
                        accept="image/*"
                        onChange={handleVictimPhotoUpload}
                        className="hidden"
                      />
                      <button
                        onClick={() => victimPhotoInputRef.current?.click()}
                        type="button"
                        disabled={isUploadingVictim}
                        className="flex items-center gap-2 px-3.5 py-2 bg-[#111114] hover:bg-stone-800 border border-stone-700 text-stone-200 font-mono text-xs font-bold transition-colors cursor-pointer"
                      >
                        {isUploadingVictim ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                        <span>{isUploadingVictim ? 'A enviar...' : 'Carregar Foto da Vítima'}</span>
                      </button>

                      {victimPhotoUrl && (
                        <button
                          onClick={handleRemoveVictimPhoto}
                          type="button"
                          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#111114] hover:bg-red-950/60 text-red-400 border border-stone-700 hover:border-red-800 font-mono text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Apagar Foto da Vítima</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={victimUrlInput}
                        onChange={(e) => setVictimUrlInput(e.target.value)}
                        placeholder="Ou colar link directo https://... da foto da vítima"
                        className="flex-1 bg-[#111114] border border-stone-800 px-3 py-1.5 text-xs font-mono text-[#F2EFE9] focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={handleApplyVictimUrl}
                        className="px-3 py-1.5 bg-[#16161B] hover:bg-stone-800 border border-stone-700 text-emerald-300 font-mono text-xs font-bold transition-colors cursor-pointer shrink-0"
                      >
                        Aplicar Link
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Fotografias de Apresentação */}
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
                Seleccione o estado operacional deste inquérito. Fluxo: <strong className="text-stone-200">Preencher informações → Carregar imagens → Pré-visualizar → Rever → Publicar.</strong>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

              <div className="p-4 bg-[#0A0A0C] border border-stone-800 flex items-center justify-between">
                <div>
                  <div className="text-xs font-mono text-[#F2EFE9] font-bold">Incluir nos Destaques da Página Inicial (até 3)</div>
                  <div className="text-[11px] font-mono text-stone-400">Exibe este caso no carrossel de destaques da página inicial</div>
                </div>
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                  className="w-5 h-5 accent-red-600 cursor-pointer"
                />
              </div>

              <div className="p-4 bg-[#0A0A0C] border border-stone-800 space-y-2 text-xs font-mono">
                <span className="text-stone-300 font-bold uppercase block">Checklist de Prontidão:</span>
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{formattedCaseNumber} · {title || 'Sem título'} ({countryRegion || 'Internacional'})</span>
                </div>
                <div className="flex items-center gap-2 text-emerald-400 tabular-nums">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Preço: {priceKz.toLocaleString('pt-AO')} Kz · Dificuldade: {difficulty}</span>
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
          <div className="text-xs font-mono text-stone-400">
            Estado Seleccionado: <strong className="text-[#F2EFE9]">{status}</strong>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              onClick={handlePreview}
              type="button"
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#16161B] hover:bg-stone-800 text-stone-200 text-xs font-mono font-bold transition-colors cursor-pointer border border-stone-700"
            >
              <Eye className="w-4 h-4 text-amber-400" />
              <span>Pré-visualização</span>
            </button>

            <button
              onClick={() => handleSaveWithStatus(status === 'RASCUNHO' ? 'EM_REVISAO' : status)}
              type="button"
              disabled={isUploadingCover || isUploadingVictim || isUploadingPhoto}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#16161B] hover:bg-stone-800 disabled:opacity-50 text-[#F2EFE9] text-xs font-mono font-bold transition-colors cursor-pointer border border-stone-600"
            >
              <Save className="w-4 h-4 text-stone-400" />
              <span>Guardar</span>
            </button>

            <button
              onClick={() => handleSaveWithStatus('PUBLICADO')}
              type="button"
              disabled={isUploadingCover || isUploadingVictim || isUploadingPhoto}
              className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-6 py-2.5 bg-red-700 hover:bg-red-600 active:bg-red-800 disabled:opacity-50 text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Publicar Caso</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
