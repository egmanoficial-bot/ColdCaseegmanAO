import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import { INITIAL_CASES } from './src/data/initialCases.ts';
import type { AdminUser } from './src/types/case.ts';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (process.env.npm_lifecycle_event === 'start' &&
    fs.existsSync(path.resolve(ROOT_DIR, 'dist', 'index.html')));

// Persistent local directories (used for ratings cache and optional local preview fallback)
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const PUBLIC_PREVIEWS_DIR = path.resolve(UPLOADS_DIR, 'public_previews');
const RATINGS_FILE = path.join(DATA_DIR, 'ratings.json');

// Signing secret for anonymous voter cookies (never hardcoded)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const AUTHORIZED_ADMIN_EMAILS = ['egmanoficial@gmail.com'];

const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

interface CaseRatingData {
  sum: number;
  count: number;
  voters: Record<string, number>;
}

interface AuthenticatedRequest extends Request {
  adminUser?: AdminUser;
}

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_PREVIEWS_DIR, { recursive: true });

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

if (!fs.existsSync(RATINGS_FILE)) {
  writeJsonAtomic(RATINGS_FILE, {});
}

function getCloudinaryConfig(): {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
} | null {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  if (!cloudName || !apiKey || !apiSecret) {
    return null;
  }
  return { cloudName, apiKey, apiSecret };
}

function signCloudinaryParams(params: Record<string, string | number>, apiSecret: string): string {
  const sorted = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${sorted}${apiSecret}`).digest('hex');
}

async function uploadToCloudinary(
  buffer: Buffer,
  mimeType: string,
  caseId: string,
  prefix: string,
  baseName: string
): Promise<string> {
  const cfg = getCloudinaryConfig();
  if (!cfg) {
    throw new Error('Cloudinary não configurado.');
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `coldcase/public_previews/${caseId}`;
  const publicId = `${prefix}_${Date.now()}_${baseName}`;
  const signature = signCloudinaryParams({ folder, public_id: publicId, timestamp }, cfg.apiSecret);

  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), `${publicId}.bin`);
  form.append('api_key', cfg.apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('public_id', publicId);
  form.append('signature', signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`;
  const resp = await fetch(endpoint, { method: 'POST', body: form });
  const json = (await resp.json()) as { secure_url?: string; error?: { message?: string } };
  if (!resp.ok || !json.secure_url || !json.secure_url.startsWith('https://res.cloudinary.com/')) {
    throw new Error(json?.error?.message || 'Falha ao enviar imagem para o Cloudinary.');
  }
  return json.secure_url;
}

function extractCloudinaryPublicId(imageUrl: string, cloudName: string): string | null {
  try {
    const parsed = new URL(imageUrl);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'res.cloudinary.com') {
      return null;
    }
    const prefix = `/${cloudName}/image/upload/`;
    if (!parsed.pathname.startsWith(prefix)) {
      return null;
    }
    let rest = parsed.pathname.slice(prefix.length);
    // Strip optional version segment v123456789/
    rest = rest.replace(/^v\d+\//, '');
    // Strip file extension
    const publicId = rest.replace(/\.[^/.]+$/, '');
    if (!publicId.startsWith('coldcase/public_previews/')) {
      return null;
    }
    return publicId;
  } catch {
    return null;
  }
}

async function deleteFromCloudinary(imageUrl: string): Promise<boolean> {
  const cfg = getCloudinaryConfig();
  if (!cfg) return false;
  const publicId = extractCloudinaryPublicId(imageUrl, cfg.cloudName);
  if (!publicId) return false;

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signCloudinaryParams({ public_id: publicId, timestamp }, cfg.apiSecret);

  const form = new FormData();
  form.append('public_id', publicId);
  form.append('api_key', cfg.apiKey);
  form.append('timestamp', String(timestamp));
  form.append('signature', signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/destroy`;
  const resp = await fetch(endpoint, { method: 'POST', body: form });
  return resp.ok;
}

function signValue(payload: string): string {
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedValue(signed: string): string | null {
  const dotIdx = signed.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const payload = signed.slice(0, dotIdx);
  const sig = signed.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return payload;
}

// In-memory sliding window rate limiter
const rateBuckets = new Map<string, number[]>();

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(bucketKey: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  if (rateBuckets.size > 2000) {
    for (const [key, list] of rateBuckets.entries()) {
      const fresh = list.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        rateBuckets.delete(key);
      } else {
        rateBuckets.set(key, fresh);
      }
    }
  }
  const timestamps = (rateBuckets.get(bucketKey) || []).filter((ts) => ts > cutoff);
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(bucketKey, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBuckets.set(bucketKey, timestamps);
  return true;
}

function isValidCaseId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,80}$/.test(id);
}

function isAllowedAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return AUTHORIZED_ADMIN_EMAILS.some((e) => e.toLowerCase() === normalized);
}

async function verifyFirebaseAdminToken(idToken: string): Promise<AdminUser | null> {
  if (!idToken || idToken.length > 8192) return null;
  try {
    const { payload } = await jwtVerify(idToken, FIREBASE_JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID
    });
    if (typeof payload.sub !== 'string' || !payload.sub.trim()) {
      return null;
    }
    const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
    const emailVerified = payload.email_verified === true;
    if (!email || !emailVerified || !isAllowedAdminEmail(email)) {
      return null;
    }
    const displayName =
      typeof payload.name === 'string' && payload.name.trim()
        ? payload.name.trim().slice(0, 80)
        : email.split('@')[0] || 'Investigador Administrador';

    return {
      email,
      name: displayName,
      role: 'SUPER_ADMIN',
      lastLogin: new Date().toISOString()
    };
  } catch {
    return null;
  }
}

async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação administrativa necessária.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const user = await verifyFirebaseAdminToken(token);
  if (!user) {
    res.status(401).json({ error: 'Sessão administrativa inválida, expirada ou não autorizada.' });
    return;
  }
  req.adminUser = user;
  next();
}

function hashVoterKey(raw: string): string {
  return crypto.createHmac('sha256', SESSION_SECRET).update(`voter:${raw}`).digest('hex');
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      result[k] = v;
    }
  }
  return result;
}

function setVoterCookie(res: Response, req: Request, voterId: string): void {
  const signed = signValue(voterId);
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('coldcase_vid', signed, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    partitioned: isHttps,
    maxAge: 365 * 24 * 60 * 60 * 1000,
    path: '/'
  });
}

function getOrCreateVoterKeys(req: Request, res: Response): {
  cookieKey: string | null;
  tokenKey: string | null;
} {
  const cookies = parseCookies(req.headers.cookie);
  let cookieVoterId: string | null = null;

  if (cookies.coldcase_vid) {
    cookieVoterId = verifySignedValue(cookies.coldcase_vid);
  }
  if (!cookieVoterId) {
    cookieVoterId = crypto.randomUUID();
    setVoterCookie(res, req, cookieVoterId);
  }

  const rawHeaderToken =
    typeof req.headers['x-voter-token'] === 'string' ? req.headers['x-voter-token'].trim() : '';
  const validHeaderToken = /^[a-zA-Z0-9_-]{8,128}$/.test(rawHeaderToken) ? rawHeaderToken : null;

  return {
    cookieKey: cookieVoterId ? hashVoterKey(`c:${cookieVoterId}`) : null,
    tokenKey: validHeaderToken ? hashVoterKey(`t:${validHeaderToken}`) : null
  };
}

function getNormalizedRequestHost(req: Request): string {
  const rawHost = req.headers['x-forwarded-host'] || req.headers.host || '';
  const first = Array.isArray(rawHost) ? rawHost[0] : rawHost;
  return String(first || '').split(',')[0].trim().toLowerCase();
}

function verifySameOrigin(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = getNormalizedRequestHost(req);
  const xRequestedWith = req.headers['x-requested-with'];

  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (host && originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through to 403
    }
    res.status(403).json({ error: 'Origem inválida.' });
    return;
  }

  if (xRequestedWith === 'XMLHttpRequest') {
    next();
    return;
  }

  const referer = req.headers.referer;
  if (referer && host) {
    try {
      if (new URL(referer).host.toLowerCase() === host) {
        next();
        return;
      }
    } catch {
      // ignore
    }
  }
  res.status(403).json({ error: 'Pedido bloqueado por verificação de origem.' });
}

function verifyImageMagicBytes(buf: Buffer, mimeType: string): { valid: boolean; ext: string } {
  if (buf.length < 12) return { valid: false, ext: '' };
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { valid: false, ext: '' };
  }
  if (
    buf[0] === 0xff &&
    buf[1] === 0xd8 &&
    buf[2] === 0xff &&
    (mimeType === 'image/jpeg' || mimeType === 'image/jpg')
  ) {
    return { valid: true, ext: 'jpg' };
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    mimeType === 'image/png'
  ) {
    return { valid: true, ext: 'png' };
  }
  if (buf.subarray(0, 4).toString('ascii') === 'GIF8' && mimeType === 'image/gif') {
    return { valid: true, ext: 'gif' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP' &&
    mimeType === 'image/webp'
  ) {
    return { valid: true, ext: 'webp' };
  }
  return { valid: false, ext: '' };
}

async function isCasePublishedInFirestoreOrSeed(caseId: string): Promise<boolean> {
  if (INITIAL_CASES.some((c) => c.id === caseId && c.status === 'PUBLICADO')) {
    return true;
  }
  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      FIREBASE_PROJECT_ID
    )}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/cases/${encodeURIComponent(
      caseId
    )}`;
    const resp = await fetch(endpoint);
    if (!resp.ok) return false;
    const doc = (await resp.json()) as {
      fields?: { status?: { stringValue?: string } };
    };
    return doc?.fields?.status?.stringValue === 'PUBLICADO';
  } catch {
    return false;
  }
}

async function resolveCaseMetadataForAdmin(
  caseId: string,
  adminBearerToken: string
): Promise<{ caseNumber: string; title: string } | null> {
  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      FIREBASE_PROJECT_ID
    )}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents/cases/${encodeURIComponent(
      caseId
    )}`;
    const resp = await fetch(endpoint, {
      headers: {
        Authorization: `Bearer ${adminBearerToken}`
      }
    });
    if (resp.ok) {
      const doc = (await resp.json()) as {
        fields?: {
          caseNumber?: { stringValue?: string };
          title?: { stringValue?: string };
        };
      };
      const caseNumber = doc?.fields?.caseNumber?.stringValue?.trim();
      const title = doc?.fields?.title?.stringValue?.trim();
      if (caseNumber && title) {
        return {
          caseNumber: caseNumber.slice(0, 40),
          title: title.slice(0, 180)
        };
      }
    }
  } catch {
    // Fall back to seed catalog check below
  }

  const seeded = INITIAL_CASES.find((c) => c.id === caseId);
  if (seeded) {
    return {
      caseNumber: seeded.caseNumber.slice(0, 40),
      title: seeded.title.slice(0, 180)
    };
  }
  return null;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRandomCodeGroup(length: number): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return out;
}

function generateCaseEvaluationCode(caseId: string, caseNumber: string): {
  purchaseId: string;
  evaluationCode: string;
  codeHash: string;
} {
  const sanitizedTag = (caseNumber || caseId)
    .toUpperCase()
    .replace(/CASO/g, '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6) || 'DOSSIE';

  const evaluationCode = `CC-${sanitizedTag}-${generateRandomCodeGroup(4)}-${generateRandomCodeGroup(
    4
  )}-${generateRandomCodeGroup(4)}`;

  const codeHash = crypto
    .createHash('sha256')
    .update(`${evaluationCode}:${caseId}`)
    .digest('hex');

  const purchaseId = `pur_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;

  return { purchaseId, evaluationCode, codeHash };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    next();
  });

  // Explicitly block direct HTTP access to internal data, secrets, and server files
  app.use((req: Request, res: Response, next: NextFunction) => {
    const reqPath = req.path.toLowerCase();
    if (
      reqPath === '/data' ||
      reqPath.startsWith('/data/') ||
      reqPath.startsWith('/.env') ||
      reqPath.startsWith('/.git') ||
      reqPath.startsWith('/.aistudio') ||
      reqPath === '/server.ts' ||
      reqPath === '/package.json' ||
      reqPath === '/bun.lock' ||
      reqPath === '/tsconfig.json' ||
      reqPath === '/walkthrough.md' ||
      reqPath === '/security_spec.md' ||
      reqPath === '/readme.md' ||
      reqPath === '/render.yaml' ||
      reqPath === '/eslint.config.mjs' ||
      reqPath.endsWith('.rules')
    ) {
      res.status(404).end();
      return;
    }
    next();
  });

  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
      res.setHeader('Cache-Control', 'public, max-age=86400');
      next();
    },
    express.static(UPLOADS_DIR, { index: false })
  );

  const staticImagesHandler = express.static(path.resolve(ROOT_DIR, 'src/assets/images'), {
    index: false
  });
  app.use('/src/assets/images', (req, res, next) => {
    if ('import' in req.query || 'url' in req.query || 'raw' in req.query || 'inline' in req.query) {
      next();
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
    staticImagesHandler(req, res, next);
  });

  // Raw binary image upload endpoint -> Cloudinary (when configured) or local preview fallback
  app.post(
    '/api/upload',
    verifySameOrigin,
    requireAdmin,
    express.raw({
      type: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'],
      limit: '5mb'
    }),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const ip = getClientIp(req);
        if (!checkRateLimit(`upload:${ip}`, 40, 10 * 60 * 1000)) {
          res.status(429).json({ error: 'Limite de carregamentos atingido. Aguarde alguns minutos.' });
          return;
        }
        const rawCaseId = String(req.query.caseId || '').trim();
        const rawPrefix = req.query.prefix === 'cover' ? 'cover' : 'evidence';
        const rawFileName = decodeURIComponent(String(req.headers['x-file-name'] || 'image'));

        if (!isValidCaseId(rawCaseId)) {
          res.status(400).json({ error: 'Identificador de caso inválido.' });
          return;
        }
        if (rawFileName.toLowerCase().endsWith('.pdf')) {
          res.status(400).json({ error: 'Uploads de PDFs completos são estritamente proibidos.' });
          return;
        }

        const contentType = String(req.headers['content-type'] || '')
          .split(';')[0]
          .trim()
          .toLowerCase();
        if (
          !['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'].includes(contentType)
        ) {
          res.status(400).json({ error: 'Apenas imagens (JPG, PNG, WEBP, GIF) são permitidas.' });
          return;
        }

        const buf = req.body;
        if (!Buffer.isBuffer(buf) || buf.length === 0) {
          res.status(400).json({ error: 'Ficheiro de imagem vazio ou inválido.' });
          return;
        }
        if (buf.length > 5 * 1024 * 1024) {
          res.status(413).json({ error: 'A imagem excede o limite máximo de 5 MB.' });
          return;
        }

        const check = verifyImageMagicBytes(buf, contentType);
        if (!check.valid) {
          res.status(400).json({ error: 'Conteúdo do ficheiro não corresponde a uma imagem válida.' });
          return;
        }

        const baseName =
          rawFileName
            .replace(/\.[^/.]+$/, '')
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .slice(0, 48) || 'img';

        if (getCloudinaryConfig()) {
          const secureUrl = await uploadToCloudinary(buf, contentType, rawCaseId, rawPrefix, baseName);
          res.json({
            imageUrl: secureUrl,
            provider: 'cloudinary',
            permanent: true
          });
          return;
        }

        const caseDir = path.resolve(PUBLIC_PREVIEWS_DIR, rawCaseId);
        if (!caseDir.startsWith(PUBLIC_PREVIEWS_DIR + path.sep)) {
          res.status(400).json({ error: 'Caminho de destino inválido.' });
          return;
        }
        fs.mkdirSync(caseDir, { recursive: true });

        const finalFileName = `${rawPrefix}_${Date.now()}_${baseName}.${check.ext}`;
        const destPath = path.resolve(caseDir, finalFileName);
        if (!destPath.startsWith(caseDir + path.sep)) {
          res.status(400).json({ error: 'Nome de ficheiro inválido.' });
          return;
        }

        fs.writeFileSync(destPath, buf);
        const publicUrl = `/uploads/public_previews/${rawCaseId}/${finalFileName}`;
        res.json({
          imageUrl: publicUrl,
          provider: 'temporary_local',
          permanent: false
        });
      } catch (err) {
        console.error('Erro no upload de imagem:', err);
        res.status(500).json({ error: 'Falha ao guardar imagem na nuvem.' });
      }
    }
  );

  app.use('/api', express.json({ limit: '1mb' }));
  app.use('/api', verifySameOrigin);

  // Admin verification & storage status
  app.post('/api/auth/verify', requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.adminUser });
  });

  app.get('/api/storage/status', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const configured = Boolean(getCloudinaryConfig());
    res.json({
      cloudinaryConfigured: configured,
      provider: configured ? 'cloudinary' : 'temporary_local'
    });
  });

  // Admin-only cryptographic generation of unique case-bound evaluation codes
  app.post(
    '/api/admin/purchases/generate-code',
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const ip = getClientIp(req);
        if (!checkRateLimit(`purchase-code:${ip}`, 60, 10 * 60 * 1000)) {
          res.status(429).json({
            error: 'Demasiados pedidos seguidos. Aguarde alguns minutos.'
          });
          return;
        }

        const rawCaseId = typeof req.body?.caseId === 'string' ? req.body.caseId.trim() : '';
        if (!isValidCaseId(rawCaseId)) {
          res.status(400).json({ error: 'Caso selecionado inválido.' });
          return;
        }

        const rawAmount = Number(req.body?.amountPaidKz);
        if (!Number.isFinite(rawAmount) || rawAmount < 0 || rawAmount > 10000000) {
          res.status(400).json({
            error: 'O valor pago deve ser um número válido entre 0 e 10.000.000 Kz.'
          });
          return;
        }
        const amountPaidKz = Math.round(rawAmount);

        const rawCustomerName =
          typeof req.body?.customerName === 'string' ? req.body.customerName.trim() : '';
        const customerName = rawCustomerName.replace(/[\r\n\t]+/g, ' ').slice(0, 140);

        const authHeader = req.headers.authorization || '';
        const idToken = authHeader.startsWith('Bearer ')
          ? authHeader.slice('Bearer '.length).trim()
          : '';

        const resolvedCase = await resolveCaseMetadataForAdmin(rawCaseId, idToken);
        const fallbackCaseNumber =
          typeof req.body?.caseNumber === 'string' ? req.body.caseNumber.trim().slice(0, 40) : '';
        const fallbackTitle =
          typeof req.body?.caseTitle === 'string' ? req.body.caseTitle.trim().slice(0, 180) : '';

        const caseNumber = resolvedCase?.caseNumber || fallbackCaseNumber;
        const caseTitle = resolvedCase?.title || fallbackTitle;

        if (!resolvedCase && (!caseNumber || !caseTitle)) {
          res.status(404).json({ error: 'Caso não encontrado para associar a compra.' });
          return;
        }

        const { purchaseId, evaluationCode, codeHash } = generateCaseEvaluationCode(
          rawCaseId,
          caseNumber
        );

        res.json({
          purchaseId,
          caseId: rawCaseId,
          caseNumber,
          caseTitle,
          customerName,
          amountPaidKz,
          evaluationCode,
          codeHash
        });
      } catch {
        res.status(500).json({ error: 'Falha ao gerar código seguro de avaliação.' });
      }
    }
  );

  app.delete('/api/uploads', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
    if (!imageUrl) {
      res.json({ deleted: false });
      return;
    }

    if (imageUrl.startsWith('https://res.cloudinary.com/')) {
      try {
        const deleted = await deleteFromCloudinary(imageUrl);
        res.json({ deleted });
        return;
      } catch {
        res.json({ deleted: false });
        return;
      }
    }

    if (!imageUrl.startsWith('/uploads/public_previews/')) {
      res.json({ deleted: false });
      return;
    }
    const relPath = imageUrl.replace(/^\/uploads\/public_previews\//, '');
    const targetPath = path.resolve(PUBLIC_PREVIEWS_DIR, relPath);
    if (!targetPath.startsWith(PUBLIC_PREVIEWS_DIR + path.sep)) {
      res.status(400).json({ error: 'Caminho inválido.' });
      return;
    }
    try {
      if (fs.existsSync(targetPath) && fs.statSync(targetPath).isFile()) {
        fs.unlinkSync(targetPath);
        res.json({ deleted: true });
        return;
      }
    } catch (e) {
      console.warn('Aviso ao eliminar imagem:', e);
    }
    res.json({ deleted: false });
  });

  // Health check endpoint for free Node hosting (Render, Railway, Cloud Run, UptimeRobot)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, mode: IS_PROD ? 'production' : 'development' });
  });

  // Public Ratings (no login required, 1 vote per visitor per case)
  app.get('/api/ratings', (req: Request, res: Response) => {
    const { cookieKey, tokenKey } = getOrCreateVoterKeys(req, res);
    const ratingsMap = readJsonFile<Record<string, CaseRatingData>>(RATINGS_FILE, {});
    const summaries: Record<
      string,
      { ratingAverage: number; ratingCount: number; userRating: number | null }
    > = {};

    for (const [caseId, stats] of Object.entries(ratingsMap)) {
      if (!stats || stats.count === 0) continue;
      let userRating: number | null = null;
      if (cookieKey && typeof stats.voters[cookieKey] === 'number') {
        userRating = stats.voters[cookieKey];
      } else if (tokenKey && typeof stats.voters[tokenKey] === 'number') {
        userRating = stats.voters[tokenKey];
      }
      summaries[caseId] = {
        ratingAverage: Math.round((stats.sum / stats.count) * 10) / 10,
        ratingCount: stats.count,
        userRating
      };
    }

    res.json({ ratings: summaries });
  });

  app.post('/api/cases/:id/rate', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`rate:${ip}`, 20, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Demasiados votos seguidos. Aguarde alguns minutos.' });
      return;
    }

    const id = String(req.params.id || '');
    if (!isValidCaseId(id)) {
      res.status(400).json({ error: 'Identificador de caso inválido.' });
      return;
    }

    const stars = Number(req.body?.stars);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      res.status(400).json({ error: 'A classificação deve ser um número inteiro de 1 a 5 estrelas.' });
      return;
    }

    const isPublished = await isCasePublishedInFirestoreOrSeed(id);
    if (!isPublished) {
      res.status(404).json({ error: 'Caso não disponível para avaliação.' });
      return;
    }

    const { cookieKey, tokenKey } = getOrCreateVoterKeys(req, res);
    const ratingsMap = readJsonFile<Record<string, CaseRatingData>>(RATINGS_FILE, {});
    const current: CaseRatingData = ratingsMap[id] || { sum: 0, count: 0, voters: {} };

    const existingFromCookie = cookieKey ? current.voters[cookieKey] : undefined;
    const existingFromToken = tokenKey ? current.voters[tokenKey] : undefined;
    const existingVote = existingFromCookie ?? existingFromToken;

    if (typeof existingVote === 'number') {
      const avg = current.count > 0 ? Math.round((current.sum / current.count) * 10) / 10 : 0;
      res.status(409).json({
        error: 'Você já classificou este caso. Apenas 1 voto por pessoa é permitido.',
        alreadyRated: true,
        ratingAverage: avg,
        ratingCount: current.count,
        userRating: existingVote
      });
      return;
    }

    current.sum += stars;
    current.count += 1;
    if (cookieKey) current.voters[cookieKey] = stars;
    if (tokenKey) current.voters[tokenKey] = stars;

    ratingsMap[id] = current;
    writeJsonAtomic(RATINGS_FILE, ratingsMap);

    const ratingAverage = Math.round((current.sum / current.count) * 10) / 10;
    res.json({
      ratingAverage,
      ratingCount: current.count,
      userRating: stars
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`COLD CASE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
