import {
  CaseGameConfig,
  DetectiveGender,
  GameDetectiveProfile,
  GameImageAsset,
  GameQuizQuestion,
  GameStep,
  InspectorVoiceName
} from '../types/game';
import { InvestigationDocument, PublicEvidenceImage, VictimProfile } from '../types/case';
import {
  DEFAULT_MASCOT_IMAGE_URL,
  DEFAULT_MASCOT_OBJECT_POSITION
} from '../data/paginaViradaGame';
import { DEFAULT_INSPECTOR_VOICE_AGE, normalizeVoiceAge } from '../services/inspectorVoice';

export interface GameDraftInput {
  clientCaseId: string;
  caseNumber: string;
  title: string;
  subtitle: string;
  location: string;
  crimeDate: string;
  shortSummary: string;
  fullDescription: string;
  estimatedDuration: string;
  coverImage: string;
  victims: VictimProfile[];
  evidenceImages: PublicEvidenceImage[];
  investigationDocs: InvestigationDocument[];
  vault: {
    culpritName: string;
    culpritMotive: string;
    howItHappened: string;
    brokenAlibiProof: string;
    stepByStepChronology: string[];
    adminPrivateNotes: string;
  };
  quizQuestions: Array<{
    number: number;
    question: string;
    options: Array<{ id: string; label: string }>;
    correctOptionId: string;
    explanation: string;
  }>;
  detectiveImageUrl?: string;
  detectiveName?: string;
  detectiveTitle?: string;
  detectives?: GameDetectiveProfile[];
  isPaid?: boolean;
}

const MALE_VOICES = new Set<InspectorVoiceName>(['Charon', 'Orus', 'Fenrir']);
const FEMALE_VOICES = new Set<InspectorVoiceName>(['Kore', 'Aoede', 'Leda']);

function normalizeDetectiveProfiles(draft: GameDraftInput): GameDetectiveProfile[] {
  if (Array.isArray(draft.detectives) && draft.detectives.length > 0) {
    return draft.detectives.slice(0, 2).map((d, idx) => {
      const gender: DetectiveGender = d.gender === 'female' ? 'female' : 'male';
      const voiceName: InspectorVoiceName =
        gender === 'female'
          ? FEMALE_VOICES.has(d.voiceName)
            ? d.voiceName
            : 'Kore'
          : MALE_VOICES.has(d.voiceName)
            ? d.voiceName
            : 'Charon';
      const photoUrl = (d.photoUrl || '').trim() || DEFAULT_MASCOT_IMAGE_URL;
      const defaultName =
        gender === 'female' ? 'Inspetora Responsável' : 'Inspetor Responsável';
      return {
        id: d.id || `detective-${idx + 1}`,
        name: (d.name || '').trim().slice(0, 80) || defaultName,
        title:
          (d.title || '').trim().slice(0, 140) ||
          'Divisão de Homicídios · Arquivo Central',
        photoUrl,
        objectPosition: (d.photoUrl || '').trim() ? '50% 20%' : DEFAULT_MASCOT_OBJECT_POSITION,
        gender,
        voiceName,
        voiceAge: normalizeVoiceAge(d.voiceAge)
      };
    });
  }

  const photo = (draft.detectiveImageUrl || '').trim() || DEFAULT_MASCOT_IMAGE_URL;
  return [
    {
      id: 'detective-1',
      name: (draft.detectiveName || '').trim().slice(0, 80) || 'Inspetor Responsável',
      title:
        (draft.detectiveTitle || '').trim().slice(0, 140) ||
        'Divisão de Homicídios · Arquivo Central',
      photoUrl: photo,
      objectPosition: (draft.detectiveImageUrl || '').trim()
        ? '50% 20%'
        : DEFAULT_MASCOT_OBJECT_POSITION,
      gender: 'male',
      voiceName: 'Charon',
      voiceAge: DEFAULT_INSPECTOR_VOICE_AGE
    }
  ];
}

function toImageAsset(
  url: string,
  label: string,
  caption: string,
  id: string,
  objectPosition?: string
): GameImageAsset {
  return {
    id,
    url: url.trim(),
    label: label.trim().slice(0, 140),
    caption: caption.trim().slice(0, 500),
    objectPosition
  };
}

/**
 * Converts an AdminAssistant case draft (including auto-cropped Cloudinary photos,
 * victim portraits, investigation documents, balanced quiz questions, and private vault)
 * into a Firestore-ready interactive CaseGameConfig.
 */
export function buildGameConfigFromDraft(
  caseId: string,
  draft: GameDraftInput
): CaseGameConfig {
  const steps: GameStep[] = [];
  let order = 0;

  const summaryParagraphs = draft.fullDescription
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  // 1. Cover / Memo opening step
  steps.push({
    id: `step-${caseId}-memo`,
    order: order++,
    kind: 'cover_memo',
    docCode: `MEMO · ${(draft.caseNumber || 'CASO').replace(/^CASO\s*#?\s*/i, '').slice(0, 20)}`,
    title: draft.title.trim() || 'Abertura do Dossiê',
    subtitle: draft.subtitle.trim() || undefined,
    paperStyle: 'cream',
    mascotSpeech: `Bem-vindo, detetive. Acabamos de receber o dossiê "${draft.title.trim()}". Analise cada folha com atenção antes de abrir o envelope final.`,
    mascotNote: 'Converse comigo em caso de dúvida sobre qualquer documento já desbloqueado.',
    bodyParagraphs:
      summaryParagraphs.length > 0
        ? summaryParagraphs
        : [draft.shortSummary.trim() || 'Leia todas as provas e interrogatórios pela ordem apresentada.'],
    metaRows: [
      { label: 'Dossiê', value: draft.caseNumber || 'CASO' },
      { label: 'Local', value: draft.location || 'Por confirmar' },
      { label: 'Data do Crime', value: draft.crimeDate || 'Por confirmar' },
      { label: 'Duração', value: draft.estimatedDuration || '60 - 120 min' }
    ].filter((r) => Boolean(r.value)),
    images: draft.coverImage
      ? [
          toImageAsset(
            draft.coverImage,
            `Capa — ${draft.title.trim()}`,
            draft.subtitle.trim() || draft.shortSummary.trim(),
            `img-${caseId}-cover`
          )
        ]
      : []
  });

  // 2. Victim profile step(s)
  if (draft.victims.length > 0) {
    const victimImages: GameImageAsset[] = draft.victims
      .filter((v) => Boolean(v.photoUrl))
      .map((v, idx) =>
        toImageAsset(
          v.photoUrl || '',
          v.name,
          v.occupation ? `${v.name} — ${v.occupation}` : v.name,
          `img-${caseId}-victim-${idx}`,
          '50% 20%'
        )
      );

    steps.push({
      id: `step-${caseId}-victim`,
      order: order++,
      kind: 'victim',
      docCode: 'DOC. A1',
      title: draft.victims.length === 1 ? 'Ficha da Vítima' : 'Fichas das Vítimas',
      subtitle: draft.victims.map((v) => v.name).join(' · '),
      paperStyle: 'cream',
      mascotSpeech:
        draft.victims.length === 1
          ? `Esta é a ficha oficial de ${draft.victims[0].name}. Estude a rotina, os contactos e o que antecedeu o crime.`
          : 'Reunimos os perfis oficiais das vítimas deste processo. Procure ligações entre elas.',
      bodyParagraphs: draft.victims.flatMap((v) => {
        const header = `${v.name}${v.age ? `, ${v.age} anos` : ''}${v.occupation ? ` — ${v.occupation}` : ''}`;
        const lines = [header];
        if (v.biography) lines.push(v.biography);
        if (v.circumstances) lines.push(`Circunstâncias: ${v.circumstances}`);
        return lines;
      }),
      images: victimImages
    });
  }

  // 3. Public Evidence Gallery step (if photos exist)
  if (draft.evidenceImages.length > 0) {
    steps.push({
      id: `step-${caseId}-evidence`,
      order: order++,
      kind: 'crime_scene',
      docCode: 'DOC. A2',
      title: 'Evidências Fotográficas',
      subtitle: `${draft.evidenceImages.length} registo(s) pericial(is) recolhido(s)`,
      paperStyle: 'dark',
      mascotSpeech:
        'Separei as fotografias e provas visuais públicas do arquivo. Cada detalhe fora do lugar pode desmontar um álibi.',
      bodyParagraphs: draft.evidenceImages.map(
        (ev, idx) => `${idx + 1}. ${ev.title}${ev.caption ? ` — ${ev.caption}` : ''}`
      ),
      images: draft.evidenceImages.map((ev, idx) =>
        toImageAsset(ev.imageUrl, ev.title, ev.caption, ev.id || `img-${caseId}-ev-${idx}`)
      )
    });
  }

  // 4. Investigation Documents steps (up to 10 key docs)
  draft.investigationDocs.slice(0, 10).forEach((docItem, idx) => {
    const isSealed = docItem.securityLevel === 'LACRADO';
    steps.push({
      id: `step-${caseId}-doc-${idx + 1}`,
      order: order++,
      kind:
        docItem.category === 'Câmara de Segurança'
          ? 'cctv'
          : docItem.category === 'Interrogatório'
            ? 'interviews'
            : docItem.category === 'Laudo Pericial'
              ? 'autopsy'
              : 'forensics',
      docCode: `DOC. A${idx + 3}`,
      title: docItem.title,
      subtitle: docItem.category,
      paperStyle:
        docItem.category === 'Câmara de Segurança'
          ? 'cctv'
          : isSealed
            ? 'sealed'
            : 'cream',
      mascotSpeech: `Consulte agora "${docItem.title}" (${docItem.category}). Cruza estas informações com o que já leste.`,
      bodyParagraphs: [docItem.previewSnippet || 'Documento anexado ao arquivo de investigação.'],
      images: []
    });
  });

  // 5. Quiz Step (balanced questions)
  const quizQuestions: GameQuizQuestion[] = draft.quizQuestions.map((q, idx) => ({
    id: `q-${caseId}-${idx + 1}`,
    number: q.number || idx + 1,
    question: q.question,
    options: q.options,
    correctOptionId: q.correctOptionId,
    explanation: q.explanation
  }));

  if (quizQuestions.length > 0) {
    steps.push({
      id: `step-${caseId}-quiz`,
      order: order++,
      kind: 'quiz',
      docCode: `DOC. A${Math.max(9, order + 1)}`,
      title: 'Questionário de Acusação',
      subtitle: `${quizQuestions.length} perguntas finais antes de abrir o envelope selado`,
      paperStyle: 'cream',
      mascotSpeech:
        'Chegou a hora de formalizar a sua conclusão. Responda às perguntas finais antes de romper o lacre da solução.',
      bodyParagraphs: [
        'As respostas abaixo verificam a sua dedução. Assim que submeter, o Envelope Selado será desbloqueado.'
      ],
      images: []
    });
  }

  // 6. Solution / Sealed Envelope step
  steps.push({
    id: `step-${caseId}-solution`,
    order: order++,
    kind: 'solution',
    docCode: `DOC. A${Math.max(10, order + 1)}`,
    title: 'Envelope Selado — Resolução Oficial',
    subtitle: 'Conclusão do processo',
    paperStyle: 'sealed',
    mascotSpeech:
      'Lacre rompido. Confira abaixo a reconstrução oficial dos factos e compare com as suas anotações.',
    bodyParagraphs: [
      draft.vault.howItHappened || 'Resolução registada no cofre privado deste processo.'
    ],
    timeline: (draft.vault.stepByStepChronology || []).slice(0, 20).map((entry, idx) => ({
      time: `Passo ${idx + 1}`,
      event: entry,
      source: 'Relatório Final'
    })),
    images: []
  });

  const normalizedDetectives = normalizeDetectiveProfiles(draft);
  const primaryDetective = normalizedDetectives[0];

  return {
    caseId,
    enabled: true,
    isPaid: Boolean(draft.isPaid),
    caseNumber: (draft.caseNumber || 'CASO').trim().slice(0, 40),
    caseTitle: (draft.title || 'Dossiê Interativo').trim().slice(0, 180),
    mascotImageUrl: primaryDetective.photoUrl,
    mascotObjectPosition: primaryDetective.objectPosition || DEFAULT_MASCOT_OBJECT_POSITION,
    mascotName: primaryDetective.name,
    mascotTitle: primaryDetective.title,
    detectives: normalizedDetectives,
    estimatedDurationLabel: (draft.estimatedDuration || '60 a 120 min · Sem cronómetro').slice(0, 80),
    lineupImageUrl: '',
    steps,
    suspects: [],
    questions: quizQuestions,
    solution: {
      culpritName: (draft.vault.culpritName || 'Por preencher').slice(0, 180),
      culpritRole: 'Autor identificado no dossiê',
      summary: (draft.vault.howItHappened || draft.shortSummary || '').slice(0, 2000),
      howItHappened: (draft.vault.howItHappened || '').slice(0, 3000),
      motive: (draft.vault.culpritMotive || '').slice(0, 1500),
      nonCulpritLies: (draft.vault.brokenAlibiProof || '').slice(0, 1500),
      closingMessage: 'Obrigado por encerrar mais um processo nos arquivos da COLD CASE.',
      scoreBands: [
        {
          min: 0,
          max: 2,
          title: 'Investigação em Curso',
          message: 'Reveja as provas principais e os horários registados no dossiê.'
        },
        {
          min: 3,
          max: 4,
          title: 'Detetive Perspicaz',
          message: 'Boa leitura do caso — identificou pistas decisivas, embora alguns detalhes escaparam.'
        },
        {
          min: 5,
          max: 25,
          title: 'Inspetor de Elite',
          message: 'Dedução impecável. Todas as peças do crime encaixaram com precisão pericial.'
        }
      ]
    }
  };
}
