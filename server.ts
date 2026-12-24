import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };
import type { AdminUser } from './src/types/case.ts';

import http from 'http';
import { generateCaseEvaluationCode } from './server/ratingService.ts';
import {
  generateInspectorReply,
  generateInspectorSpeech
} from './server/inspectorService.ts';
import { attachInspectorLiveWs } from './server/inspectorLiveWs.ts';
import {
  detectPhotosInPdfPagesWithAi,
  parseCasePdfFileWithAi,
  parseCasePdfPageImagesWithAi,
  parseCasePdfTextWithAi,
  runAdminAssistantChat
} from './server/adminAssistantService.ts';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (process.env.npm_lifecycle_event === 'start' &&
    fs.existsSync(path.resolve(ROOT_DIR, 'dist', 'index.html')));

// Persistent local directories for optional local preview fallback
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const PUBLIC_PREVIEWS_DIR = path.resolve(UPLOADS_DIR, 'public_previews');

const AUTHORIZED_ADMIN_EMAILS = ['egmanoficial@gmail.com'];

const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
const FIREBASE_DATABASE_ID = firebaseConfig.firestoreDatabaseId || '(default)';
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

interface AuthenticatedRequest extends Request {
  adminUser?: AdminUser;
}

fs.mkdirSync(PUBLIC_PREVIEWS_DIR, { recursive: true });

function cleanEnvValue(raw?: string): string {
  return (raw || '')
    .trim()
    .replace(/^["']|["']$/g, '')
    .trim();
}

function getCloudinaryConfig(): {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
} | null {
  const cloudinaryUrl = cleanEnvValue(process.env.CLOUDINARY_URL);
  if (cloudinaryUrl.startsWith('cloudinary://')) {
    try {
      const parsed = new URL(cloudinaryUrl);
      const cloudName = decodeURIComponent(parsed.hostname || '').trim();
      const apiKey = decodeURIComponent(parsed.username || '').trim();
      const apiSecret = decodeURIComponent(parsed.password || '').trim();
      if (cloudName && apiKey && apiSecret) {
        return { cloudName, apiKey, apiSecret };
      }
    } catch {
      // fall through to individual env vars
    }
  }

  let cloudName = cleanEnvValue(process.env.CLOUDINARY_CLOUD_NAME);
  if (cloudName.toLowerCase().startsWith('cloudinary_cloud_name=')) {
    cloudName = cleanEnvValue(cloudName.slice('cloudinary_cloud_name='.length));
  }
  let apiKey = cleanEnvValue(process.env.CLOUDINARY_API_KEY);
  if (apiKey.toLowerCase().startsWith('cloudinary_api_key=')) {
    apiKey = cleanEnvValue(apiKey.slice('cloudinary_api_key='.length));
  }
  let apiSecret = cleanEnvValue(process.env.CLOUDINARY_API_SECRET);
  if (apiSecret.toLowerCase().startsWith('cloudinary_api_secret=')) {
    apiSecret = cleanEnvValue(apiSecret.slice('cloudinary_api_secret='.length));
  }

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

function formatSafeCloudinaryError(status: number, rawMessage?: string): string {
  const msg = (rawMessage || '').trim();
  const lower = msg.toLowerCase();

  if (lower.includes('invalid signature')) {
    return 'Assinatura Cloudinary inválida: verifique se CLOUDINARY_API_KEY e CLOUDINARY_API_SECRET no Render são da mesma conta (sem espaços ou aspas).';
  }
  if (lower.includes('unknown api key') || lower.includes('api_key')) {
    return 'CLOUDINARY_API_KEY inválida ou não reconhecida no Render.';
  }
  if (status === 404 || lower.includes('cloud_name') || lower.includes('disabled')) {
    return 'CLOUDINARY_CLOUD_NAME inválido ou inexistente no Render (use o Cloud Name em minúsculas do painel Programmable Media).';
  }
  if (lower.includes('stale request') || lower.includes('timestamp')) {
    return 'Relógio/timestamp rejeitado pelo Cloudinary. Tente novamente dentro de instantes.';
  }
  if (lower.includes('invalid image') || lower.includes('unsupported')) {
    return 'O Cloudinary rejeitou o ficheiro como imagem inválida. Experimente converter para JPG ou PNG.';
  }
  if (lower.includes('file size too large')) {
    return 'A imagem excede o limite permitido pela sua conta Cloudinary.';
  }
  if (msg) {
    return `Erro no Cloudinary (HTTP ${status}): ${msg.slice(0, 140)}. Também pode colar um link directo https://... abaixo.`;
  }
  return `Falha ao guardar imagem na nuvem (HTTP ${status}). Verifique as chaves do Cloudinary no Render ou cole um link directo https://... abaixo.`;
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

  const dataUri = `data:${mimeType};base64,${buffer.toString('base64')}`;
  const body = new URLSearchParams();
  body.set('file', dataUri);
  body.set('api_key', cfg.apiKey);
  body.set('timestamp', String(timestamp));
  body.set('folder', folder);
  body.set('public_id', publicId);
  body.set('signature', signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`;
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString()
  });

  const rawText = await resp.text();
  let json: { secure_url?: string; error?: { message?: string } } = {};
  try {
    json = JSON.parse(rawText) as { secure_url?: string; error?: { message?: string } };
  } catch {
    // Non-JSON response (e.g., 404 HTML when cloudName is wrong)
  }

  if (!resp.ok || !json.secure_url || !json.secure_url.startsWith('https://res.cloudinary.com/')) {
    const safeMsg = formatSafeCloudinaryError(resp.status, json?.error?.message);
    console.error(`Cloudinary upload failed (${resp.status}):`, json?.error?.message || rawText.slice(0, 200));
    throw new Error(safeMsg);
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



function stripDefaultHostPort(host: string): string {
  return host.trim().toLowerCase().replace(/:(80|443)$/, '');
}

function getAllowedRequestHosts(req: Request): Set<string> {
  const allowed = new Set<string>();
  const addRaw = (raw: string | string[] | undefined) => {
    if (!raw) return;
    const text = Array.isArray(raw) ? raw.join(',') : raw;
    for (const part of text.split(',')) {
      const cleaned = stripDefaultHostPort(part);
      if (cleaned) {
        allowed.add(cleaned);
        allowed.add(cleaned.split(':')[0]);
      }
    }
  };
  addRaw(req.headers['x-forwarded-host']);
  addRaw(req.headers.host);
  if (process.env.RENDER_EXTERNAL_HOSTNAME) {
    addRaw(process.env.RENDER_EXTERNAL_HOSTNAME);
  }
  if (process.env.RENDER_EXTERNAL_URL) {
    try {
      addRaw(new URL(process.env.RENDER_EXTERNAL_URL).host);
    } catch {
      // ignore invalid URL
    }
  }
  if (process.env.APP_URL) {
    try {
      addRaw(new URL(process.env.APP_URL).host);
    } catch {
      // ignore invalid URL
    }
  }
  return allowed;
}

function verifySameOrigin(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const allowed = getAllowedRequestHosts(req);
  const xRequestedWith = req.headers['x-requested-with'];

  if (origin) {
    try {
      const parsed = new URL(origin);
      const originHost = stripDefaultHostPort(parsed.host);
      const originName = parsed.hostname.toLowerCase();
      if (allowed.has(originHost) || allowed.has(originName)) {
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
  if (referer && allowed.size > 0) {
    try {
      const parsed = new URL(referer);
      const refHost = stripDefaultHostPort(parsed.host);
      const refName = parsed.hostname.toLowerCase();
      if (allowed.has(refHost) || allowed.has(refName)) {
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
    // Ignore and return null below
  }
  return null;
}



async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=()');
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
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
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
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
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
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'Falha ao guardar imagem na nuvem.';
        console.error('Erro no upload de imagem:', message);
        res.status(500).json({ error: message });
      }
    }
  );

  // Admin-only PDF ingestion for Assistente Administrativo (streamed to temp file, no 15 MB cap)
  app.post(
    '/api/admin/assistant/parse-pdf',
    verifySameOrigin,
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      req.setTimeout(10 * 60 * 1000);
      res.setTimeout(10 * 60 * 1000);

      const ip = getClientIp(req);
      if (!checkRateLimit(`admin-pdf:${ip}`, 15, 10 * 60 * 1000)) {
        res.status(429).json({
          error: 'Limite temporário de leitura de PDFs atingido. Aguarde alguns minutos.'
        });
        return;
      }

      // Stream PDF directly to a temporary file on disk to avoid buffering large PDFs in RAM.
      // Hard safety ceiling matches Gemini Files API's 2 GB maximum.
      const MAX_GEMINI_FILES_API_BYTES = 2 * 1024 * 1024 * 1024;
      const tmpPath = path.join(os.tmpdir(), `coldcase_pdf_${crypto.randomUUID()}.pdf`);
      let totalBytes = 0;
      let headerChecked = false;
      let headerChunks: Buffer[] = [];

      interface StreamPdfError extends Error {
        httpStatus?: number;
        userMessage?: string;
      }

      try {
        await new Promise<void>((resolve, reject) => {
          const out = fs.createWriteStream(tmpPath, { flags: 'wx' });
          let settled = false;

          const finishError = (err: Error, status = 500, userMessage?: string) => {
            if (settled) return;
            settled = true;
            const streamErr = err as StreamPdfError;
            if (userMessage) {
              streamErr.httpStatus = status;
              streamErr.userMessage = userMessage;
            }
            req.unpipe(out);
            out.destroy();
            req.resume();
            reject(streamErr);
          };

          out.on('error', (err) => {
            const code = (err as NodeJS.ErrnoException)?.code;
            if (code === 'ENOSPC') {
              finishError(
                err,
                507,
                'Espaço temporário insuficiente no servidor para processar um PDF tão grande agora.'
              );
              return;
            }
            finishError(err);
          });

          req.on('aborted', () => {
            finishError(new Error('Upload aborted by client'), 499, 'Envio do PDF cancelado.');
          });

          req.on('error', (err) => {
            finishError(err);
          });

          req.on('data', (chunk: Buffer) => {
            totalBytes += chunk.length;
            if (totalBytes > MAX_GEMINI_FILES_API_BYTES) {
              finishError(
                new Error('PDF exceeds Gemini Files API 2 GB limit'),
                413,
                'Este PDF excede o limite técnico máximo da API Gemini (2 GB).'
              );
              return;
            }
            if (!headerChecked) {
              headerChunks.push(chunk);
              const combined = Buffer.concat(headerChunks);
              if (combined.length >= 5) {
                headerChecked = true;
                headerChunks = [];
                if (combined.subarray(0, 5).toString('ascii') !== '%PDF-') {
                  finishError(
                    new Error('Invalid PDF header'),
                    400,
                    'O ficheiro enviado não parece ser um PDF válido.'
                  );
                }
              }
            }
          });

          out.on('finish', () => {
            if (settled) return;
            settled = true;
            resolve();
          });

          req.pipe(out);
        });

        if (totalBytes < 16 || !headerChecked) {
          res.status(400).json({ error: 'Ficheiro PDF vazio ou inválido.' });
          return;
        }

        const mode = req.query.mode === 'solution' ? 'solution' : 'case';
        const rawFileName = decodeURIComponent(String(req.headers['x-file-name'] || 'caso.pdf'));
        const result = await parseCasePdfFileWithAi(tmpPath, totalBytes, mode, rawFileName);
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.json({ draft: result.draft });
      } catch (err) {
        const streamErr = err as StreamPdfError;
        if (streamErr?.httpStatus && streamErr?.userMessage) {
          if (!res.headersSent) {
            res.status(streamErr.httpStatus).json({ error: streamErr.userMessage });
          }
          return;
        }
        const msg = err instanceof Error ? err.message : 'Falha ao processar o PDF.';
        console.error('Admin PDF parse error:', msg);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Falha ao ler o PDF neste momento.' });
        }
      } finally {
        await fs.promises.unlink(tmpPath).catch(() => {
          // Ignore if temp file was never created or already deleted
        });
      }
    }
  );

  // Admin-only extracted PDF text ingestion (bypasses proxy binary size limits for large PDFs)
  app.post(
    '/api/admin/assistant/parse-text',
    verifySameOrigin,
    requireAdmin,
    express.json({ limit: '8mb' }),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const ip = getClientIp(req);
        if (!checkRateLimit(`admin-pdf-text:${ip}`, 25, 10 * 60 * 1000)) {
          res.status(429).json({
            error: 'Limite temporário de leitura de PDFs atingido. Aguarde alguns minutos.'
          });
          return;
        }
        const body = (req.body || {}) as Record<string, unknown>;
        const text = typeof body.text === 'string' ? body.text : '';
        const numPages = Number(body.numPages) || 1;
        const mode = body.mode === 'solution' ? 'solution' : 'case';
        const fileName = typeof body.fileName === 'string' ? body.fileName : 'caso.pdf';
        const result = await parseCasePdfTextWithAi(text, numPages, mode, fileName);
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.json({ draft: result.draft });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Falha ao processar texto do PDF.';
        console.error('Admin PDF text parse error:', msg);
        res.status(500).json({ error: 'Falha ao interpretar o texto do PDF.' });
      }
    }
  );

  // Admin-only scanned PDF page-images fallback (handles large scanned PDFs safely under HTTP limits)
  app.post(
    '/api/admin/assistant/parse-pages',
    verifySameOrigin,
    requireAdmin,
    express.json({ limit: '12mb' }),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const ip = getClientIp(req);
        if (!checkRateLimit(`admin-pdf-pages:${ip}`, 15, 10 * 60 * 1000)) {
          res.status(429).json({
            error: 'Limite temporário de leitura de PDFs digitalizados atingido. Aguarde alguns minutos.'
          });
          return;
        }
        const body = (req.body || {}) as Record<string, unknown>;
        const pages = Array.isArray(body.pages)
          ? (body.pages as Array<{ pageNumber: number; base64: string }>)
          : [];
        const totalPages = Number(body.totalPages) || pages.length || 1;
        const mode = body.mode === 'solution' ? 'solution' : 'case';
        const fileName = typeof body.fileName === 'string' ? body.fileName : 'caso.pdf';
        const result = await parseCasePdfPageImagesWithAi(pages, totalPages, mode, fileName);
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.json({ draft: result.draft });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Falha ao processar páginas do PDF.';
        console.error('Admin PDF pages parse error:', msg);
        res.status(500).json({ error: 'Falha ao interpretar as páginas digitalizadas do PDF.' });
      }
    }
  );

  // Admin-only visual photo & face detection across rendered PDF page thumbnails (returns box_2d)
  app.post(
    '/api/admin/assistant/detect-photos',
    verifySameOrigin,
    requireAdmin,
    express.json({ limit: '10mb' }),
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const ip = getClientIp(req);
        if (!checkRateLimit(`admin-pdf-photos:${ip}`, 45, 10 * 60 * 1000)) {
          res.status(429).json({
            error: 'Limite temporário de deteção de imagens atingido. Aguarde alguns minutos.'
          });
          return;
        }
        const body = (req.body || {}) as Record<string, unknown>;
        const pages = Array.isArray(body.pages)
          ? (body.pages as Array<{ pageNumber: number; base64: string }>)
          : [];
        const victimNames = Array.isArray(body.victimNames)
          ? body.victimNames.filter((n): n is string => typeof n === 'string')
          : [];
        const mode = body.mode === 'solution' ? 'solution' : 'case';
        const fileName = typeof body.fileName === 'string' ? body.fileName : 'caso.pdf';
        const result = await detectPhotosInPdfPagesWithAi(pages, victimNames, mode, fileName);
        if (!result.ok) {
          res.status(result.status).json({ error: result.error });
          return;
        }
        res.json({ photos: result.photos });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Falha ao detetar fotos no PDF.';
        console.error('Admin PDF photo detection error:', msg);
        res.status(500).json({ error: 'Falha ao detetar fotos nas páginas do PDF.' });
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

  // Rate-limited SHA-256 hashing endpoint for buyer game unlock codes (prevents brute-force guessing)
  app.post('/api/game/hash-unlock-code', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`game-unlock-hash:${ip}`, 15, 10 * 60 * 1000)) {
      res.status(429).json({
        error: 'Demasiadas tentativas seguidas. Aguarde alguns minutos e tente novamente.'
      });
      return;
    }

    const rawCaseId = typeof req.body?.caseId === 'string' ? req.body.caseId.trim() : '';
    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    if (!isValidCaseId(rawCaseId)) {
      res.status(400).json({ error: 'Caso inválido.' });
      return;
    }
    const normalizedCode = rawCode.trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9-]{8,64}$/.test(normalizedCode)) {
      res.status(400).json({
        error: 'Formato de código inválido. Use o código recebido no WhatsApp (ex.: CC-001-XXXX-XXXX-XXXX).'
      });
      return;
    }

    const codeHash = crypto
      .createHash('sha256')
      .update(`${normalizedCode}:${rawCaseId}`)
      .digest('hex');

    res.json({ codeHash });
  });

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

  // Interactive game AI inspector chat (strictly zero-spoiler, uses only unlocked documents)
  app.post('/api/game/inspector-chat', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`inspector-chat:${ip}`, 25, 5 * 60 * 1000)) {
      res.status(429).json({
        error: 'Calma, colega — muitas perguntas seguidas. Aguarde um minuto para voltar a conversar.'
      });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const result = await generateInspectorReply(body);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      reply: result.reply,
      unlockedCount: result.unlockedCount,
      maxUnlockedDocCode: result.maxUnlockedDocCode
    });
  });

  // Masculine TTS narration for Inspector monologues and chat replies
  app.post('/api/game/inspector-tts', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`inspector-tts:${ip}`, 35, 5 * 60 * 1000)) {
      res.status(429).json({
        error: 'Muitos pedidos de áudio seguidos. Aguarde um momento.'
      });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const result = await generateInspectorSpeech(body);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({
      audioBase64: result.audioBase64,
      mimeType: result.mimeType,
      voice: result.voice
    });
  });

  // Admin-only AI Assistant chat with full catalog snapshot & confirmable action proposals
  app.post(
    '/api/admin/assistant/chat',
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      const ip = getClientIp(req);
      if (!checkRateLimit(`admin-chat:${ip}`, 40, 5 * 60 * 1000)) {
        res.status(429).json({
          error: 'Muitos pedidos seguidos ao assistente. Aguarde um instante.'
        });
        return;
      }
      const body =
        req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const result = await runAdminAssistantChat(body);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({
        reply: result.reply,
        proposedActions: result.proposedActions
      });
    }
  );

  // Health check and server clock sync endpoint for scheduled publication accuracy
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, mode: IS_PROD ? 'production' : 'development' });
  });

  app.get('/api/time', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ nowMs: Date.now(), iso: new Date().toISOString() });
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

  const server = http.createServer(app);
  attachInspectorLiveWs(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`COLD CASE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
