import fs from 'fs';
import { getGeminiTextClient } from './inspectorService.ts';

const ADMIN_AI_MODEL = 'gemini-3.5-flash-lite';
const INLINE_PDF_THRESHOLD_BYTES = 10 * 1024 * 1024;

const VALID_CATEGORIES = [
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

const VALID_DIFFICULTIES = [
  'Fácil',
  'Intermédio',
  'Normal',
  'Difícil',
  'Extremo',
  'Pericial'
] as const;

const VALID_STATUSES = [
  'RASCUNHO',
  'EM_REVISAO',
  'AGENDADO',
  'PUBLICADO',
  'ARQUIVADO'
] as const;

const VALID_DOC_CATEGORIES = [
  'Laudo Pericial',
  'Interrogatório',
  'Vestígios & Balística',
  'Câmara de Segurança',
  'Envelope Selado',
  'Evidência Oculta'
] as const;

function cleanStr(raw: unknown, maxLen: number): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function pickEnum<T extends string>(raw: unknown, allowed: readonly T[], fallback: T): T {
  const value = cleanStr(raw, 100);
  if ((allowed as readonly string[]).includes(value)) return value as T;
  const lower = value.toLowerCase();
  const matched = allowed.find((item) => item.toLowerCase() === lower);
  return matched ?? fallback;
}

function formatGeminiError(err: unknown): { status: number; error: string } {
  const statusRaw = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err);
  console.error('Admin AI error:', msg.slice(0, 300));

  if (statusRaw === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      error: 'Limite temporário da API Gemini atingido. Aguarde alguns segundos e tente novamente.'
    };
  }
  if (statusRaw === 403 || statusRaw === 401 || msg.includes('API_KEY_INVALID')) {
    return {
      status: 503,
      error:
        'Chave GEMINI_API_KEY inválida ou sem permissão. Verifique no Render (Environment Variables) ou em Settings > Secrets.'
    };
  }
  const lower = msg.toLowerCase();
  if (lower.includes('page') && (lower.includes('1000') || lower.includes('exceed') || lower.includes('limit'))) {
    return {
      status: 400,
      error: 'A API Gemini aceita até 1.000 páginas por PDF. Divida o documento em partes menores e tente novamente.'
    };
  }
  if (lower.includes('file too large') || lower.includes('exceeds maximum') || lower.includes('payload too large')) {
    return {
      status: 413,
      error: 'Este PDF excede o limite técnico máximo da API Gemini (2 GB via Files API).'
    };
  }
  return {
    status: 502,
    error: 'Não foi possível concluir o pedido com o assistente agora. Tente novamente.'
  };
}

function parseJsonObjectSafe(rawText: string | undefined): Record<string, unknown> | null {
  if (!rawText) return null;
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        const sliced = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
        if (sliced && typeof sliced === 'object' && !Array.isArray(sliced)) {
          return sliced as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

export interface ExtractedCaseDraft {
  caseNumber: string;
  title: string;
  subtitle: string;
  category: (typeof VALID_CATEGORIES)[number];
  countryRegion: string;
  location: string;
  crimeDate: string;
  shortSummary: string;
  fullDescription: string;
  difficulty: (typeof VALID_DIFFICULTIES)[number];
  estimatedDuration: string;
  playerCount: string;
  minPlayers: number;
  maxPlayers: number;
  priceKz: number;
  isPromotional: boolean;
  includedItems: string[];
  victims: Array<{
    name: string;
    age: number | null;
    occupation: string;
    biography: string;
    circumstances: string;
    crimeDate: string;
    location: string;
  }>;
  investigationDocs: Array<{
    title: string;
    category: (typeof VALID_DOC_CATEGORIES)[number];
    previewSnippet: string;
    securityLevel: 'CONFIDENCIAL' | 'PARCIAL' | 'LACRADO';
  }>;
  evidenceSuggestions: Array<{
    title: string;
    tag: string;
    caption: string;
  }>;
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
  summaryMessage: string;
}

function sanitizeQuizQuestions(raw: unknown): ExtractedCaseDraft['quizQuestions'] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 10)
    .map((q, idx) => {
      if (!q || typeof q !== 'object') return null;
      const obj = q as Record<string, unknown>;
      const question = cleanStr(obj.question, 400);
      const rawOpts = Array.isArray(obj.options) ? obj.options : [];
      const options = rawOpts
        .slice(0, 6)
        .map((opt, oi) => {
          if (!opt || typeof opt !== 'object') return null;
          const o = opt as Record<string, unknown>;
          const id = cleanStr(o.id || String.fromCharCode(97 + oi), 10).toLowerCase();
          const label = cleanStr(o.label, 350);
          if (!label) return null;
          return { id, label };
        })
        .filter((v): v is { id: string; label: string } => v !== null);
      if (!question || options.length < 2) return null;
      const correctOptionId = cleanStr(obj.correctOptionId, 10).toLowerCase();
      return {
        number: clampInt(obj.number, 1, 20, idx + 1),
        question,
        options,
        correctOptionId: options.some((o) => o.id === correctOptionId)
          ? correctOptionId
          : options[0].id,
        explanation: cleanStr(obj.explanation, 800)
      };
    })
    .filter((v): v is ExtractedCaseDraft['quizQuestions'][number] => v !== null);
}

function sanitizeExtractedDraft(raw: Record<string, unknown>): ExtractedCaseDraft {
  const rawVictims = Array.isArray(raw.victims) ? raw.victims : [];
  const victims = rawVictims
    .slice(0, 12)
    .map((v) => {
      if (!v || typeof v !== 'object') return null;
      const o = v as Record<string, unknown>;
      const name = cleanStr(o.name, 140);
      if (!name) return null;
      const ageNum = o.age === null || o.age === undefined || o.age === '' ? null : Number(o.age);
      return {
        name,
        age: ageNum !== null && Number.isFinite(ageNum) ? clampInt(ageNum, 0, 130, 35) : null,
        occupation: cleanStr(o.occupation, 140),
        biography: cleanStr(o.biography, 2000),
        circumstances: cleanStr(o.circumstances, 1200),
        crimeDate: cleanStr(o.crimeDate, 120),
        location: cleanStr(o.location, 200)
      };
    })
    .filter((v): v is ExtractedCaseDraft['victims'][number] => v !== null);

  const rawDocs = Array.isArray(raw.investigationDocs) ? raw.investigationDocs : [];
  const investigationDocs = rawDocs
    .slice(0, 16)
    .map((d) => {
      if (!d || typeof d !== 'object') return null;
      const o = d as Record<string, unknown>;
      const title = cleanStr(o.title, 140);
      if (!title) return null;
      const sec = pickEnum(
        o.securityLevel,
        ['CONFIDENCIAL', 'PARCIAL', 'LACRADO'] as const,
        'CONFIDENCIAL'
      );
      return {
        title,
        category: pickEnum(o.category, VALID_DOC_CATEGORIES, 'Laudo Pericial'),
        previewSnippet: cleanStr(o.previewSnippet, 320),
        securityLevel: sec
      };
    })
    .filter((v): v is ExtractedCaseDraft['investigationDocs'][number] => v !== null);

  const rawEvidence = Array.isArray(raw.evidenceSuggestions) ? raw.evidenceSuggestions : [];
  const evidenceSuggestions = rawEvidence
    .slice(0, 10)
    .map((e) => {
      if (!e || typeof e !== 'object') return null;
      const o = e as Record<string, unknown>;
      const title = cleanStr(o.title, 140);
      if (!title) return null;
      return {
        title,
        tag: cleanStr(o.tag || 'EVIDÊNCIA', 40).toUpperCase(),
        caption: cleanStr(o.caption, 400)
      };
    })
    .filter((v): v is ExtractedCaseDraft['evidenceSuggestions'][number] => v !== null);

  const rawVault = raw.vault && typeof raw.vault === 'object' ? (raw.vault as Record<string, unknown>) : {};
  const minPlayers = clampInt(raw.minPlayers, 1, 20, 1);
  const maxPlayers = Math.max(minPlayers, clampInt(raw.maxPlayers, 1, 30, 6));

  return {
    caseNumber: cleanStr(raw.caseNumber, 40) || 'CASO #NOVO',
    title: cleanStr(raw.title, 180) || 'Novo Caso Investigativo',
    subtitle: cleanStr(raw.subtitle, 240),
    category: pickEnum(raw.category, VALID_CATEGORIES, 'Homicídio'),
    countryRegion: cleanStr(raw.countryRegion, 80) || 'Internacional',
    location: cleanStr(raw.location, 200),
    crimeDate: cleanStr(raw.crimeDate, 120),
    shortSummary: cleanStr(raw.shortSummary, 400),
    fullDescription: cleanStr(raw.fullDescription, 4500),
    difficulty: pickEnum(raw.difficulty, VALID_DIFFICULTIES, 'Normal'),
    estimatedDuration: cleanStr(raw.estimatedDuration, 80) || '60 - 120 min',
    playerCount: cleanStr(raw.playerCount, 60) || `${minPlayers}–${maxPlayers} jogadores`,
    minPlayers,
    maxPlayers,
    priceKz: clampInt(raw.priceKz, 0, 1000000, 0),
    isPromotional: Boolean(raw.isPromotional),
    includedItems: Array.isArray(raw.includedItems)
      ? raw.includedItems.map((i) => cleanStr(i, 180)).filter(Boolean).slice(0, 15)
      : [],
    victims,
    investigationDocs,
    evidenceSuggestions,
    vault: {
      culpritName: cleanStr(rawVault.culpritName, 180),
      culpritMotive: cleanStr(rawVault.culpritMotive, 1500),
      howItHappened: cleanStr(rawVault.howItHappened, 3000),
      brokenAlibiProof: cleanStr(rawVault.brokenAlibiProof, 1500),
      stepByStepChronology: Array.isArray(rawVault.stepByStepChronology)
        ? rawVault.stepByStepChronology.map((s) => cleanStr(s, 300)).filter(Boolean).slice(0, 20)
        : [],
      adminPrivateNotes: cleanStr(rawVault.adminPrivateNotes, 1500)
    },
    quizQuestions: sanitizeQuizQuestions(raw.quizQuestions),
    summaryMessage: cleanStr(raw.summaryMessage, 600)
  };
}

const PDF_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    caseNumber: { type: 'string' },
    title: { type: 'string' },
    subtitle: { type: 'string' },
    category: { type: 'string', enum: [...VALID_CATEGORIES] },
    countryRegion: { type: 'string' },
    location: { type: 'string' },
    crimeDate: { type: 'string' },
    shortSummary: { type: 'string' },
    fullDescription: { type: 'string' },
    difficulty: { type: 'string', enum: [...VALID_DIFFICULTIES] },
    estimatedDuration: { type: 'string' },
    playerCount: { type: 'string' },
    minPlayers: { type: 'integer' },
    maxPlayers: { type: 'integer' },
    priceKz: { type: 'integer' },
    isPromotional: { type: 'boolean' },
    includedItems: { type: 'array', items: { type: 'string' } },
    victims: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          age: { type: 'integer' },
          occupation: { type: 'string' },
          biography: { type: 'string' },
          circumstances: { type: 'string' },
          crimeDate: { type: 'string' },
          location: { type: 'string' }
        },
        required: ['name', 'occupation', 'biography']
      }
    },
    investigationDocs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          category: { type: 'string', enum: [...VALID_DOC_CATEGORIES] },
          previewSnippet: { type: 'string' },
          securityLevel: { type: 'string', enum: ['CONFIDENCIAL', 'PARCIAL', 'LACRADO'] }
        },
        required: ['title', 'category', 'previewSnippet', 'securityLevel']
      }
    },
    evidenceSuggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          tag: { type: 'string' },
          caption: { type: 'string' }
        },
        required: ['title', 'tag', 'caption']
      }
    },
    vault: {
      type: 'object',
      properties: {
        culpritName: { type: 'string' },
        culpritMotive: { type: 'string' },
        howItHappened: { type: 'string' },
        brokenAlibiProof: { type: 'string' },
        stepByStepChronology: { type: 'array', items: { type: 'string' } },
        adminPrivateNotes: { type: 'string' }
      }
    },
    quizQuestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          number: { type: 'integer' },
          question: { type: 'string' },
          options: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                label: { type: 'string' }
              },
              required: ['id', 'label']
            }
          },
          correctOptionId: { type: 'string' },
          explanation: { type: 'string' }
        },
        required: ['number', 'question', 'options', 'correctOptionId', 'explanation']
      }
    },
    summaryMessage: { type: 'string' }
  },
  required: ['caseNumber', 'title', 'category', 'shortSummary', 'fullDescription', 'summaryMessage']
};

async function isPdfHeaderValid(filePath: string): Promise<boolean> {
  const fh = await fs.promises.open(filePath, 'r');
  try {
    const header = Buffer.alloc(16);
    const { bytesRead } = await fh.read(header, 0, 16, 0);
    if (bytesRead < 5) return false;
    return header.subarray(0, 5).toString('ascii') === '%PDF-';
  } finally {
    await fh.close();
  }
}

function buildPdfExtractionPrompt(mode: 'case' | 'solution', fileName: string, extraNote = ''): string {
  const safeName = cleanStr(fileName, 120) || 'caso.pdf';
  const noteBlock = extraNote ? `\n${extraNote}` : '';
  if (mode === 'solution') {
    return `Analise este PDF de SOLUÇÃO ("${safeName}") de um caso criminal do catálogo COLD CASE.${noteBlock}
Extraia exclusivamente os dados para o COFRE PRIVADO (vault: culpritName, culpritMotive, howItHappened, brokenAlibiProof, stepByStepChronology, adminPrivateNotes) e crie 6 perguntas equilibradas (quizQuestions) para encerramento do caso.
REGRA ESSENCIAL PARA AS PERGUNTAS: TODAS as alternativas (certa e erradas) de cada pergunta devem ter comprimento muito semelhante (mesmo número aproximado de palavras/caracteres) e igual nível de detalhe investigativo, para que a resposta correta NUNCA seja óbvia.
Escreva tudo em português natural e preencha summaryMessage com um resumo curto (2–3 frases) para o administrador.`;
  }
  return `Analise este PDF de DOSSIÊ CRIMINAL ("${safeName}") da plataforma COLD CASE e extraia toda a informação estruturada para publicar no site.${noteBlock}
REGRAS IMPORTANTES:
1. NUNCA revele o culpado, motivo final ou solução dentro de shortSummary, fullDescription, previewSnippet ou evidenceSuggestions (todos esses campos são PÚBLICOS no catálogo).
2. Se o PDF contiver solução/envelope selado, coloque esses segredos APENAS dentro de vault (cofre privado do administrador).
3. Extraia todas as vítimas encontradas (nome, idade aproximada inteira, ocupação, biografia, circunstâncias, data, local).
4. Em investigationDocs liste os principais documentos/laudos/interrogatórios/câmaras encontrados, com trechos curtos sem spoiler.
5. Em evidenceSuggestions sugira até 6 legendas úteis de fotos/páginas do PDF que o administrador pode recortar para capa, vítima ou galeria pública.
6. Em includedItems liste os itens que compõem o dossiê.
7. Se houver solução no PDF, gere também 6 perguntas equilibradas em quizQuestions (TODAS as alternativas com tamanho e nível de detalhe semelhantes para não entregar a resposta certa).
8. Escreva shortSummary envolvente (máx 260 caracteres) e fullDescription editorial bem estruturada em português natural (2 a 4 parágrafos).
9. Se não houver preço no documento, use priceKz: 0. Em summaryMessage resuma ao administrador o que foi encontrado e que fotos vale a pena recortar (informe números de página se visíveis).`;
}

export async function parseCasePdfTextWithAi(
  extractedText: string,
  numPages: number,
  mode: 'case' | 'solution',
  fileName: string
): Promise<{ ok: true; draft: ExtractedCaseDraft } | { ok: false; status: number; error: string }> {
  const ai = getGeminiTextClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error:
        'A chave GEMINI_API_KEY não está definida neste servidor. No Render, adicione-a em Environment → Environment Variables (no AI Studio, em Settings > Secrets).'
    };
  }

  const text = cleanStr(extractedText, 450_000);
  if (text.length < 40) {
    return {
      ok: false,
      status: 400,
      error: 'Texto insuficiente extraído do PDF.'
    };
  }

  const prompt = buildPdfExtractionPrompt(
    mode,
    fileName,
    `Total de páginas do PDF: ${clampInt(numPages, 1, 5000, 1)}.`
  );

  try {
    const interaction = await ai.interactions.create({
      model: ADMIN_AI_MODEL,
      input: [
        {
          type: 'text',
          text: `${prompt}\n\nCONTEÚDO COMPLETO EXTRAÍDO DO PDF:\n${text}`
        }
      ],
      system_instruction:
        'Você é o Assistente Editorial e Investigativo da plataforma COLD CASE. Responda exclusivamente em JSON válido seguindo o schema fornecido, sempre em português natural e rigoroso.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PDF_EXTRACTION_SCHEMA
      },
      generation_config: { thinking_level: 'low' },
      store: false
    });

    const parsed = parseJsonObjectSafe(interaction.output_text);
    if (!parsed) {
      return {
        ok: false,
        status: 502,
        error: 'Não foi possível estruturar os dados deste PDF. Tente novamente.'
      };
    }

    return {
      ok: true,
      draft: sanitizeExtractedDraft(parsed)
    };
  } catch (err) {
    const formatted = formatGeminiError(err);
    return { ok: false, status: formatted.status, error: formatted.error };
  }
}

export async function parseCasePdfPageImagesWithAi(
  pages: Array<{ pageNumber: number; base64: string }>,
  totalPages: number,
  mode: 'case' | 'solution',
  fileName: string
): Promise<{ ok: true; draft: ExtractedCaseDraft } | { ok: false; status: number; error: string }> {
  const ai = getGeminiTextClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error:
        'A chave GEMINI_API_KEY não está definida neste servidor. No Render, adicione-a em Environment → Environment Variables (no AI Studio, em Settings > Secrets).'
    };
  }

  const validPages = pages
    .slice(0, 24)
    .filter((p) => p && typeof p.base64 === 'string' && p.base64.length > 50);

  if (validPages.length === 0) {
    return {
      ok: false,
      status: 400,
      error: 'Nenhuma página visual válida recebida do PDF.'
    };
  }

  const prompt = buildPdfExtractionPrompt(
    mode,
    fileName,
    `As imagens abaixo correspondem às páginas digitalizadas do PDF (${validPages.length} de ${clampInt(totalPages, 1, 5000, validPages.length)} páginas).`
  );

  const inputBlocks: Array<
    | { type: 'image'; mime_type: 'image/jpeg'; data: string }
    | { type: 'text'; text: string }
  > = [];
  for (const p of validPages) {
    inputBlocks.push({ type: 'text', text: `PÁGINA ${clampInt(p.pageNumber, 1, 5000, 1)}:` });
    inputBlocks.push({
      type: 'image',
      mime_type: 'image/jpeg',
      data: p.base64
    });
  }
  inputBlocks.push({ type: 'text', text: prompt });

  try {
    const interaction = await ai.interactions.create({
      model: ADMIN_AI_MODEL,
      input: inputBlocks,
      system_instruction:
        'Você é o Assistente Editorial e Investigativo da plataforma COLD CASE. Responda exclusivamente em JSON válido seguindo o schema fornecido, sempre em português natural e rigoroso.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PDF_EXTRACTION_SCHEMA
      },
      generation_config: { thinking_level: 'low' },
      store: false
    });

    const parsed = parseJsonObjectSafe(interaction.output_text);
    if (!parsed) {
      return {
        ok: false,
        status: 502,
        error: 'Não foi possível estruturar os dados das páginas digitalizadas.'
      };
    }

    return {
      ok: true,
      draft: sanitizeExtractedDraft(parsed)
    };
  } catch (err) {
    const formatted = formatGeminiError(err);
    return { ok: false, status: formatted.status, error: formatted.error };
  }
}

export async function parseCasePdfFileWithAi(
  filePath: string,
  fileSizeBytes: number,
  mode: 'case' | 'solution',
  fileName: string
): Promise<{ ok: true; draft: ExtractedCaseDraft } | { ok: false; status: number; error: string }> {
  const ai = getGeminiTextClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error:
        'A chave GEMINI_API_KEY não está definida neste servidor. No Render, adicione-a em Environment → Environment Variables (no AI Studio, em Settings > Secrets).'
    };
  }

  if (fileSizeBytes < 16 || !(await isPdfHeaderValid(filePath))) {
    return {
      ok: false,
      status: 400,
      error: 'O ficheiro enviado não parece ser um PDF válido.'
    };
  }

  const prompt = buildPdfExtractionPrompt(mode, fileName);

  let uploadedRemoteName: string | null = null;

  try {
    let documentBlock:
      | { type: 'document'; mime_type: 'application/pdf'; data: string }
      | { type: 'document'; mime_type: 'application/pdf'; uri: string };

    if (fileSizeBytes <= INLINE_PDF_THRESHOLD_BYTES) {
      const pdfBuffer = await fs.promises.readFile(filePath);
      documentBlock = {
        type: 'document',
        mime_type: 'application/pdf',
        data: pdfBuffer.toString('base64')
      };
    } else {
      let uploaded = await ai.files.upload({
        file: filePath,
        config: {
          mimeType: 'application/pdf',
          displayName: cleanStr(fileName, 120) || 'caso.pdf'
        }
      });
      uploadedRemoteName = uploaded.name || null;

      // Wait briefly if Gemini is still indexing a large PDF
      let attempts = 0;
      while (uploaded.state === 'PROCESSING' && uploaded.name && attempts < 30) {
        await new Promise((r) => setTimeout(r, 2000));
        uploaded = await ai.files.get({ name: uploaded.name });
        attempts += 1;
      }

      if (uploaded.state === 'FAILED' || !uploaded.uri) {
        return {
          ok: false,
          status: 502,
          error: 'A API Gemini não conseguiu processar este PDF grande. Tente dividir o ficheiro ou exportar novamente em PDF.'
        };
      }

      documentBlock = {
        type: 'document',
        mime_type: 'application/pdf',
        uri: uploaded.uri
      };
    }

    const interaction = await ai.interactions.create({
      model: ADMIN_AI_MODEL,
      input: [
        documentBlock,
        {
          type: 'text',
          text: prompt
        }
      ],
      system_instruction:
        'Você é o Assistente Editorial e Investigativo da plataforma COLD CASE. Responda exclusivamente em JSON válido seguindo o schema fornecido, sempre em português natural e rigoroso.',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PDF_EXTRACTION_SCHEMA
      },
      generation_config: { thinking_level: 'low' },
      store: false
    });

    const parsed = parseJsonObjectSafe(interaction.output_text);
    if (!parsed) {
      return {
        ok: false,
        status: 502,
        error: 'Não foi possível estruturar os dados deste PDF. Tente novamente ou envie um PDF mais legível.'
      };
    }

    return {
      ok: true,
      draft: sanitizeExtractedDraft(parsed)
    };
  } catch (err) {
    const formatted = formatGeminiError(err);
    return { ok: false, status: formatted.status, error: formatted.error };
  } finally {
    if (uploadedRemoteName) {
      await ai.files.delete({ name: uploadedRemoteName }).catch(() => {
        // Ignore cleanup errors for temporary remote files
      });
    }
  }
}

export interface DetectedPdfPhoto {
  pageNumber: number;
  kind: 'cover' | 'victim' | 'evidence';
  victimName: string;
  title: string;
  tag: string;
  caption: string;
  confidence: number;
  /** Normalized bounding box [ymin, xmin, ymax, xmax] in 0..1000 */
  box_2d: [number, number, number, number];
}

const PHOTO_DETECTION_SCHEMA = {
  type: 'object',
  properties: {
    photos: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          pageNumber: { type: 'integer' },
          kind: { type: 'string', enum: ['cover', 'victim', 'evidence'] },
          victimName: { type: 'string' },
          title: { type: 'string' },
          tag: { type: 'string' },
          caption: { type: 'string' },
          confidence: { type: 'number' },
          box_2d: {
            type: 'array',
            items: { type: 'number' }
          }
        },
        required: ['pageNumber', 'kind', 'title', 'confidence', 'box_2d']
      }
    }
  },
  required: ['photos']
};

function sanitizeBox2d(raw: unknown): [number, number, number, number] | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const nums = raw.map((v) => Number(v));
  if (nums.some((n) => !Number.isFinite(n))) return null;
  const ymin = Math.max(0, Math.min(1000, Math.round(nums[0])));
  const xmin = Math.max(0, Math.min(1000, Math.round(nums[1])));
  const ymax = Math.max(0, Math.min(1000, Math.round(nums[2])));
  const xmax = Math.max(0, Math.min(1000, Math.round(nums[3])));
  // Reject degenerate/tiny slivers or invalid boxes
  if (ymax - ymin < 55 || xmax - xmin < 55) return null;
  return [ymin, xmin, ymax, xmax];
}

export async function detectPhotosInPdfPagesWithAi(
  pages: Array<{ pageNumber: number; base64: string }>,
  victimNames: string[],
  mode: 'case' | 'solution',
  fileName: string
): Promise<{ ok: true; photos: DetectedPdfPhoto[] } | { ok: false; status: number; error: string }> {
  const ai = getGeminiTextClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error:
        'A chave GEMINI_API_KEY não está definida neste servidor. No Render, adicione-a em Environment → Environment Variables (no AI Studio, em Settings > Secrets).'
    };
  }

  const validPages = pages
    .slice(0, 6)
    .filter((p) => p && typeof p.base64 === 'string' && p.base64.length > 100);

  if (validPages.length === 0) {
    return { ok: true, photos: [] };
  }

  const safeVictims = victimNames
    .slice(0, 12)
    .map((n) => cleanStr(n, 120))
    .filter(Boolean);

  const inputBlocks: Array<
    | { type: 'image'; mime_type: 'image/jpeg'; data: string }
    | { type: 'text'; text: string }
  > = [];

  for (const p of validPages) {
    inputBlocks.push({
      type: 'text',
      text: `PÁGINA ${clampInt(p.pageNumber, 1, 5000, 1)}:`
    });
    inputBlocks.push({
      type: 'image',
      mime_type: 'image/jpeg',
      data: p.base64
    });
  }

  const prompt = `Analise visualmente as páginas deste PDF de dossiê criminal ("${cleanStr(fileName, 120)}"${mode === 'solution' ? ' — PDF de solução' : ''}).
Encontre TODAS as fotografias ou ilustrações úteis para montar automaticamente a ficha pública no site e devolva a caixa delimitadora exata "box_2d": [ymin, xmin, ymax, xmax] em escala de 0 a 1000 relativa à imagem daquela página.

VÍTIMAS CONHECIDAS DESTE CASO: ${safeVictims.length > 0 ? safeVictims.join(', ') : '(verifique se há foto de vítima identificada na própria página)'}.

REGRAS DE RECORTE INTELIGENTE (MUITO IMPORTANTE):
1. kind="victim": Quando houver retrato/foto de uma vítima, recorte FOCADO NA PARTE IMPORTANTE — o ROSTO/CABEÇA e ombros da vítima (bem enquadrado, sem bordas vazias, sem cortar a testa ou o queixo). Preencha "victimName" com o nome exato da vítima se visível ou compatível com a lista acima.
2. kind="cover": Quando houver uma capa visual forte, ilustração principal, cena dramática ou arte de abertura do caso, devolva a caixa completa dessa imagem/capa sem margens brancas inúteis.
3. kind="evidence": Para fotografias de local do crime, objetos, armas, impressões digitais, câmaras de segurança, documentos/recortes visuais ou outras provas PÚBLICAS sem spoiler do culpado.
4. NUNCA selecione páginas compostas apenas por texto corrido, tabelas vazias ou logótipos minúsculos.
5. NUNCA revele o culpado nem devolva imagens marcadas como "CONFIDENCIAL - SOLUÇÃO / CULPADO" como cover ou evidence.
6. Use "confidence" de 0.0 a 1.0 (devolva apenas deteções >= 0.55).
7. Preencha "title" curto (máx 60 car.), "tag" (ex: "CAPA", "VÍTIMA", "LOCAL", "PERÍCIA", "CCTV", "EVIDÊNCIA") e "caption" curta sem spoiler em português.`;

  inputBlocks.push({ type: 'text', text: prompt });

  try {
    const interaction = await ai.interactions.create({
      model: ADMIN_AI_MODEL,
      input: inputBlocks,
      system_instruction:
        'Você é um especialista em visão computacional e diagramação editorial para dossiês criminais. Devolva apenas JSON válido com caixas box_2d precisas em [ymin, xmin, ymax, xmax] (0..1000).',
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: PHOTO_DETECTION_SCHEMA
      },
      generation_config: { thinking_level: 'low' },
      store: false
    });

    const parsed = parseJsonObjectSafe(interaction.output_text);
    const rawPhotos = Array.isArray(parsed?.photos) ? parsed.photos : [];
    const allowedPageSet = new Set(validPages.map((p) => p.pageNumber));

    const photos: DetectedPdfPhoto[] = rawPhotos
      .slice(0, 18)
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const o = item as Record<string, unknown>;
        const pageNumber = clampInt(o.pageNumber, 1, 5000, validPages[0].pageNumber);
        if (!allowedPageSet.has(pageNumber)) return null;
        const box = sanitizeBox2d(o.box_2d);
        if (!box) return null;
        const kind = pickEnum(o.kind, ['cover', 'victim', 'evidence'] as const, 'evidence');
        const confidence = Math.max(0, Math.min(1, Number(o.confidence) || 0.7));
        if (confidence < 0.5) return null;
        return {
          pageNumber,
          kind,
          victimName: cleanStr(o.victimName, 120),
          title: cleanStr(o.title, 80) || (kind === 'cover' ? 'Capa do Dossiê' : kind === 'victim' ? 'Foto da Vítima' : 'Evidência Fotográfica'),
          tag: cleanStr(o.tag, 30) || (kind === 'cover' ? 'CAPA' : kind === 'victim' ? 'VÍTIMA' : 'EVIDÊNCIA'),
          caption: cleanStr(o.caption, 200),
          confidence,
          box_2d: box
        };
      })
      .filter((v): v is DetectedPdfPhoto => v !== null);

    return { ok: true, photos };
  } catch (err) {
    const formatted = formatGeminiError(err);
    return { ok: false, status: formatted.status, error: formatted.error };
  }
}

export interface AdminProposedAction {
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
  status?: (typeof VALID_STATUSES)[number];
  scheduledAtIso?: string | null;
  patch?: Record<string, unknown>;
  quizQuestions?: ExtractedCaseDraft['quizQuestions'];
}

const ADMIN_CHAT_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    proposedActions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: [
              'PATCH_DRAFT',
              'SET_QUIZ_QUESTIONS',
              'CREATE_CASE_FROM_DRAFT',
              'UPDATE_CASE',
              'SET_STATUS',
              'TOGGLE_FEATURED'
            ]
          },
          label: { type: 'string' },
          description: { type: 'string' },
          targetCaseId: { type: 'string' },
          targetCaseTitle: { type: 'string' },
          status: { type: 'string', enum: [...VALID_STATUSES] },
          scheduledAtIso: { type: 'string' },
          patchJson: { type: 'string' },
          quizQuestions: PDF_EXTRACTION_SCHEMA.properties.quizQuestions
        },
        required: ['type', 'label', 'description']
      }
    }
  },
  required: ['reply', 'proposedActions']
};

function sanitizeProposedActions(raw: unknown): AdminProposedAction[] {
  if (!Array.isArray(raw)) return [];
  const allowedTypes = new Set([
    'PATCH_DRAFT',
    'SET_QUIZ_QUESTIONS',
    'CREATE_CASE_FROM_DRAFT',
    'UPDATE_CASE',
    'SET_STATUS',
    'TOGGLE_FEATURED'
  ]);

  return raw
    .slice(0, 5)
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const type = cleanStr(obj.type, 40);
      if (!allowedTypes.has(type)) return null;

      let patch: Record<string, unknown> | undefined;
      if (typeof obj.patchJson === 'string' && obj.patchJson.trim()) {
        const parsedPatch = parseJsonObjectSafe(obj.patchJson);
        if (parsedPatch) patch = parsedPatch;
      } else if (obj.patch && typeof obj.patch === 'object' && !Array.isArray(obj.patch)) {
        patch = obj.patch as Record<string, unknown>;
      }

      const status =
        typeof obj.status === 'string' && (VALID_STATUSES as readonly string[]).includes(obj.status)
          ? (obj.status as (typeof VALID_STATUSES)[number])
          : undefined;

      const scheduledAtIso =
        typeof obj.scheduledAtIso === 'string' && obj.scheduledAtIso.trim()
          ? cleanStr(obj.scheduledAtIso, 40)
          : null;

      return {
        id: `act_${Date.now()}_${idx}`,
        type: type as AdminProposedAction['type'],
        label: cleanStr(obj.label, 90) || 'Aplicar alteração',
        description: cleanStr(obj.description, 320),
        targetCaseId: cleanStr(obj.targetCaseId, 128) || undefined,
        targetCaseTitle: cleanStr(obj.targetCaseTitle, 180) || undefined,
        status,
        scheduledAtIso,
        patch,
        quizQuestions: obj.quizQuestions ? sanitizeQuizQuestions(obj.quizQuestions) : undefined
      } as AdminProposedAction;
    })
    .filter((v): v is AdminProposedAction => v !== null);
}

export async function runAdminAssistantChat(
  rawBody: Record<string, unknown>
): Promise<
  | { ok: true; reply: string; proposedActions: AdminProposedAction[] }
  | { ok: false; status: number; error: string }
> {
  const ai = getGeminiTextClient();
  if (!ai) {
    return {
      ok: false,
      status: 503,
      error:
        'A chave GEMINI_API_KEY não está definida neste servidor. No Render, adicione-a em Environment → Environment Variables (no AI Studio, em Settings > Secrets).'
    };
  }

  const message = cleanStr(rawBody.message, 1500);
  if (!message) {
    return { ok: false, status: 400, error: 'Escreva uma instrução ou pergunta.' };
  }

  const nowIso = new Date().toISOString();
  const timezone = cleanStr(rawBody.timezone, 60) || 'Africa/Luanda';

  const platformSnapshot = cleanStr(
    typeof rawBody.platformSnapshot === 'string'
      ? rawBody.platformSnapshot
      : JSON.stringify(rawBody.platformSnapshot || {}),
    14000
  );

  const activeDraft = cleanStr(
    typeof rawBody.activeDraft === 'string'
      ? rawBody.activeDraft
      : JSON.stringify(rawBody.activeDraft || {}),
    8000
  );

  const rawHistory = Array.isArray(rawBody.history) ? rawBody.history : [];
  const historyInputs = rawHistory
    .slice(-10)
    .map((turn) => {
      if (!turn || typeof turn !== 'object') return null;
      const t = turn as Record<string, unknown>;
      const role =
        t.role === 'assistant'
          ? ('model_output' as const)
          : t.role === 'user'
            ? ('user_input' as const)
            : null;
      const text = cleanStr(t.text, 900);
      if (!role || !text) return null;
      return { type: role, content: [{ type: 'text' as const, text }] };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const input =
    historyInputs.length > 0
      ? [
          ...historyInputs,
          { type: 'user_input' as const, content: [{ type: 'text' as const, text: message }] }
        ]
      : message;

  const systemInstruction = `Você é o Assistente Administrativo Oficial da plataforma COLD CASE (uso exclusivo do administrador dono da conta).
Data/hora atual do servidor (UTC): ${nowIso}. Fuso horário do administrador: ${timezone}.

Você tem visão completa do catálogo, vendas, avaliações, comentários e do rascunho aberto no Estúdio.
Sempre responda em português natural, claro e objetivo (sem markdown excessivo).

QUANDO O ADMINISTRADOR PEDIR UMA AÇÃO (editar caso, mudar preço, publicar, agendar, destacar, ajustar rascunho, gerar perguntas equilibradas, etc.), devolva a ação correspondente dentro de "proposedActions" para que o administrador confirme com 1 clique antes de gravar no Firestore:
- PATCH_DRAFT: atualiza campos do rascunho atual no Estúdio (use patchJson como string JSON com chaves como caseNumber, title, subtitle, category, countryRegion, location, crimeDate, shortSummary, fullDescription, difficulty, estimatedDuration, playerCount, priceKz, isPromotional, status, scheduledAtIso, vault).
- SET_QUIZ_QUESTIONS: define até 6 perguntas equilibradas no rascunho (TODAS as alternativas com comprimento e detalhe parecidos para que a certa não pareça óbvia!).
- CREATE_CASE_FROM_DRAFT: pede para publicar/agendar/guardar o rascunho atual como novo caso no Firestore (inclua status: "RASCUNHO" | "EM_REVISAO" | "PUBLICADO" | "AGENDADO", e scheduledAtIso em formato ISO UTC se for AGENDADO).
- UPDATE_CASE: atualiza um caso já existente no catálogo (informe targetCaseId EXATO do snapshot, targetCaseTitle, e patchJson com apenas os campos a alterar: title, subtitle, category, shortSummary, fullDescription, priceKz, isPromotional, difficulty, location, crimeDate, countryRegion, playerCount, estimatedDuration, featured).
- SET_STATUS: publica, arquiva, coloca em revisão/rascunho ou agenda um caso existente (targetCaseId, targetCaseTitle, status, e scheduledAtIso ISO UTC no futuro se status="AGENDADO").
- TOGGLE_FEATURED: ativa ou remove destaque de um caso existente (targetCaseId, targetCaseTitle).

Se for apenas uma pergunta de análise, estratégia, vendas ou copywriting sem pedir alterações, devolva proposedActions: [].
Nunca invente IDs de casos: use sempre os IDs exatos presentes no snapshot abaixo.

SNAPSHOT ATUAL DA PLATAFORMA:
${platformSnapshot}

RASCUNHO ATUAL NO ESTÚDIO:
${activeDraft}`;

  try {
    const interaction = await ai.interactions.create({
      model: ADMIN_AI_MODEL,
      input,
      system_instruction: systemInstruction,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ADMIN_CHAT_SCHEMA
      },
      generation_config: { thinking_level: 'minimal' },
      store: false
    });

    const parsed = parseJsonObjectSafe(interaction.output_text);
    const reply =
      cleanStr(parsed?.reply, 3000) ||
      cleanStr(interaction.output_text, 2500).replace(/\*+/g, '') ||
      'Pronto — pode dizer o que pretende ajustar a seguir.';

    return {
      ok: true,
      reply,
      proposedActions: sanitizeProposedActions(parsed?.proposedActions)
    };
  } catch (err) {
    const formatted = formatGeminiError(err);
    return { ok: false, status: formatted.status, error: formatted.error };
  }
}
