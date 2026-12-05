import crypto from 'crypto';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const EVALUATION_CODE_PATTERN = /^[A-Z0-9-]{8,64}$/;
const CASE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;

export interface SubmitRatingInput {
  caseId: string;
  evaluationCode: string;
  stars: number;
}

export interface PreparedRatingSubmission {
  caseId: string;
  codeHash: string;
  stars: number;
}

export type RatingErrorCode =
  | 'INVALID_CASE_ID'
  | 'INVALID_STARS'
  | 'INVALID_CODE_FORMAT';

export class RatingServiceError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: RatingErrorCode;

  constructor(statusCode: number, errorCode: RatingErrorCode, message: string) {
    super(message);
    this.name = 'RatingServiceError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

/**
 * Normalizes an evaluation code entered by a customer without changing valid code characters.
 */
export function normalizeEvaluationCode(rawCode: unknown): string {
  if (typeof rawCode !== 'string') return '';
  return rawCode.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Computes the exact SHA-256 digest used when registering purchases:
 * sha256(`${evaluationCode}:${caseId}`).
 * Notice this binds each code cryptographically to a single caseId.
 */
export function computeEvaluationCodeHash(normalizedCode: string, caseId: string): string {
  return crypto
    .createHash('sha256')
    .update(`${normalizedCode}:${caseId}`)
    .digest('hex');
}

function generateRandomCodeGroup(length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return out;
}

/**
 * Generates a unique, case-bound evaluation code and its SHA-256 hash.
 * Plaintext evaluationCode is returned only once to the authenticated admin
 * and is never persisted on the server or in Firestore.
 */
export function generateCaseEvaluationCode(
  caseId: string,
  caseNumber: string
): {
  purchaseId: string;
  evaluationCode: string;
  codeHash: string;
} {
  const sanitizedTag =
    (caseNumber || caseId)
      .toUpperCase()
      .replace(/CASO/g, '')
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'DOSSIE';

  const evaluationCode = `CC-${sanitizedTag}-${generateRandomCodeGroup(4)}-${generateRandomCodeGroup(
    4
  )}-${generateRandomCodeGroup(4)}`;

  const codeHash = computeEvaluationCodeHash(evaluationCode, caseId);
  const purchaseId = `pur_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;

  return { purchaseId, evaluationCode, codeHash };
}

export function validateRatingSubmissionInput(input: SubmitRatingInput): {
  caseId: string;
  normalizedCode: string;
  codeHash: string;
  stars: number;
} {
  const caseId = typeof input.caseId === 'string' ? input.caseId.trim() : '';
  if (!CASE_ID_PATTERN.test(caseId)) {
    throw new RatingServiceError(
      400,
      'INVALID_CASE_ID',
      'Identificador de caso inválido.'
    );
  }

  const stars = Number(input.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    throw new RatingServiceError(
      400,
      'INVALID_STARS',
      'Seleccione uma classificação válida entre 1 e 5 estrelas.'
    );
  }

  const normalizedCode = normalizeEvaluationCode(input.evaluationCode);
  if (!EVALUATION_CODE_PATTERN.test(normalizedCode)) {
    throw new RatingServiceError(
      400,
      'INVALID_CODE_FORMAT',
      'Introduza um código de avaliação válido (ex: CC-0407B-XXXX-XXXX-XXXX).'
    );
  }

  const codeHash = computeEvaluationCodeHash(normalizedCode, caseId);
  return { caseId, normalizedCode, codeHash, stars };
}

/**
 * Validates customer rating input and computes the case-bound SHA-256 codeHash
 * without persisting or logging the plaintext code.
 */
export function preparePurchaseVerifiedRatingHash(
  input: SubmitRatingInput
): PreparedRatingSubmission {
  const { caseId, codeHash, stars } = validateRatingSubmissionInput(input);
  return { caseId, codeHash, stars };
}
