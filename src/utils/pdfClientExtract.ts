import * as pdfjsLib from 'pdfjs-dist';

// Ensure the worker URL is configured consistently with PdfImageCropper.tsx
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export interface ExtractedPdfTextResult {
  text: string;
  numPages: number;
  charCount: number;
}

export interface RenderedPdfPageImage {
  pageNumber: number;
  mimeType: 'image/jpeg';
  base64: string;
}

const MAX_EXTRACTED_TEXT_CHARS = 450_000;

/**
 * Extracts selectable text from every page of a PDF directly in the browser.
 * This bypasses reverse-proxy binary upload size limits (e.g., 32 MB on Cloud Run)
 * even when a dossier PDF is 50–300 MB due to embedded high-resolution photos.
 */
export async function extractTextFromPdfFile(
  file: File,
  onProgress?: (label: string) => void
): Promise<ExtractedPdfTextResult> {
  onProgress?.('A abrir o PDF no navegador...');
  const buf = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });

  try {
    const doc = await loadingTask.promise;
    const numPages = doc.numPages;
    const parts: string[] = [];
    let totalChars = 0;

    for (let p = 1; p <= numPages; p++) {
      if (p === 1 || p % 3 === 0 || p === numPages) {
        onProgress?.(`A extrair texto da página ${p} de ${numPages}...`);
      }
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = '';

      for (const item of content.items) {
        if (!('str' in item)) continue;
        const chunk = item.str;
        if (chunk) {
          currentLine += (currentLine && !currentLine.endsWith(' ') && !chunk.startsWith(' ') ? ' ' : '') + chunk;
        }
        if (item.hasEOL) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = '';
        }
      }
      if (currentLine.trim()) lines.push(currentLine.trim());

      const pageText = lines.join('\n').trim();
      if (pageText) {
        const block = `--- PÁGINA ${p} ---\n${pageText}`;
        if (totalChars + block.length > MAX_EXTRACTED_TEXT_CHARS) {
          parts.push(block.slice(0, Math.max(0, MAX_EXTRACTED_TEXT_CHARS - totalChars)));
          totalChars = MAX_EXTRACTED_TEXT_CHARS;
          break;
        }
        parts.push(block);
        totalChars += block.length;
      }
    }

    const joined = parts.join('\n\n').trim();
    return {
      text: joined,
      numPages,
      charCount: joined.replace(/---\s*PÁGINA\s*\d+\s*---/g, '').trim().length
    };
  } finally {
    await loadingTask.destroy().catch(() => {
      // Ignore cleanup errors
    });
  }
}

/**
 * Fallback for large scanned PDFs (images of text with little selectable text)
 * when the original binary exceeds reverse-proxy upload limits.
 */
export async function renderPdfPagesAsJpegs(
  file: File,
  onProgress?: (label: string) => void
): Promise<{ pages: RenderedPdfPageImage[]; totalPages: number }> {
  const buf = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });

  try {
    const doc = await loadingTask.promise;
    const totalPages = doc.numPages;
    // Cap rendered scanned pages and total payload size to stay safely inside HTTP JSON limits
    const maxPages = Math.min(totalPages, 24);
    const pages: RenderedPdfPageImage[] = [];
    let totalBase64Bytes = 0;
    const MAX_TOTAL_BASE64 = 7_500_000;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Não foi possível inicializar o leitor visual de páginas.');
    }

    for (let p = 1; p <= maxPages; p++) {
      onProgress?.(`PDF digitalizado — a preparar página ${p} de ${maxPages}...`);
      const page = await doc.getPage(p);
      const baseVp = page.getViewport({ scale: 1 });
      const targetWidth = 1000;
      const scale = Math.min(1.6, Math.max(0.6, targetWidth / baseVp.width));
      const vp = page.getViewport({ scale });

      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
      const dataUrl = canvas.toDataURL('image/jpeg', 0.62);
      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : '';
      if (!base64) continue;

      if (totalBase64Bytes + base64.length > MAX_TOTAL_BASE64) {
        break;
      }

      totalBase64Bytes += base64.length;
      pages.push({
        pageNumber: p,
        mimeType: 'image/jpeg',
        base64
      });
    }

    return { pages, totalPages };
  } finally {
    await loadingTask.destroy().catch(() => {
      // Ignore cleanup errors
    });
  }
}

export async function openPdfDocumentForProcessing(
  file: File
): Promise<{ doc: pdfjsLib.PDFDocumentProxy; destroy: () => Promise<void> }> {
  const buf = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
  const doc = await loadingTask.promise;
  return {
    doc,
    destroy: async () => {
      await loadingTask.destroy().catch(() => {
        // Ignore cleanup errors
      });
    }
  };
}

/**
 * Renders a small batch of PDF pages as compact JPEG thumbnails (~880px wide)
 * so Gemini Vision can locate cover, victim face, and evidence boxes safely under HTTP limits.
 */
export async function renderPdfThumbnailBatch(
  doc: pdfjsLib.PDFDocumentProxy,
  startPage: number,
  endPage: number
): Promise<RenderedPdfPageImage[]> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  const results: RenderedPdfPageImage[] = [];
  const safeStart = Math.max(1, startPage);
  const safeEnd = Math.min(doc.numPages, endPage);

  for (let p = safeStart; p <= safeEnd; p++) {
    const page = await doc.getPage(p);
    const baseVp = page.getViewport({ scale: 1 });
    const targetWidth = 880;
    const scale = Math.min(1.6, Math.max(0.6, targetWidth / baseVp.width));
    const vp = page.getViewport({ scale });

    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
    const dataUrl = canvas.toDataURL('image/jpeg', 0.68);
    const commaIdx = dataUrl.indexOf(',');
    const base64 = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : '';
    if (!base64) continue;
    results.push({
      pageNumber: p,
      mimeType: 'image/jpeg',
      base64
    });
  }

  return results;
}

/**
 * Renders a single PDF page at crisp high resolution and crops a normalized
 * [ymin, xmin, ymax, xmax] (0..1000) box returned by Gemini Vision into a JPEG File.
 * Applies smart extra framing padding around victim faces so head/chin are never clipped.
 */
export async function cropPdfRegionToJpegFile(
  doc: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  box2d: [number, number, number, number],
  kind: 'cover' | 'victim' | 'evidence',
  prefix: string
): Promise<File | null> {
  const page = await doc.getPage(Math.max(1, Math.min(doc.numPages, pageNumber)));
  const baseVp = page.getViewport({ scale: 1 });
  const targetWidth = 1600;
  const scale = Math.min(2.8, Math.max(1.4, targetWidth / baseVp.width));
  const vp = page.getViewport({ scale });

  const pageCanvas = document.createElement('canvas');
  pageCanvas.width = Math.round(vp.width);
  pageCanvas.height = Math.round(vp.height);
  const pageCtx = pageCanvas.getContext('2d');
  if (!pageCtx) return null;

  pageCtx.fillStyle = '#FFFFFF';
  pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
  await page.render({ canvas: pageCanvas, canvasContext: pageCtx, viewport: vp }).promise;

  const [rawYmin, rawXmin, rawYmax, rawXmax] = box2d;
  const padFrac = kind === 'victim' ? 0.045 : 0.015;
  const boxH = rawYmax - rawYmin;
  const boxW = rawXmax - rawXmin;

  const ymin = Math.max(0, rawYmin - boxH * (kind === 'victim' ? 0.08 : padFrac));
  const ymax = Math.min(1000, rawYmax + boxH * padFrac);
  const xmin = Math.max(0, rawXmin - boxW * padFrac);
  const xmax = Math.min(1000, rawXmax + boxW * padFrac);

  const sx = Math.floor((xmin / 1000) * pageCanvas.width);
  const sy = Math.floor((ymin / 1000) * pageCanvas.height);
  const sw = Math.max(48, Math.round(((xmax - xmin) / 1000) * pageCanvas.width));
  const sh = Math.max(48, Math.round(((ymax - ymin) / 1000) * pageCanvas.height));

  const clampedSw = Math.min(sw, pageCanvas.width - sx);
  const clampedSh = Math.min(sh, pageCanvas.height - sy);
  if (clampedSw < 40 || clampedSh < 40) return null;

  const cropCanvas = document.createElement('canvas');
  // Limit final image dimensions to stay crisp yet fast for Cloudinary
  const maxDim = 1400;
  const downscale = Math.min(1, maxDim / Math.max(clampedSw, clampedSh));
  cropCanvas.width = Math.max(1, Math.round(clampedSw * downscale));
  cropCanvas.height = Math.max(1, Math.round(clampedSh * downscale));

  const cropCtx = cropCanvas.getContext('2d');
  if (!cropCtx) return null;
  cropCtx.drawImage(
    pageCanvas,
    sx,
    sy,
    clampedSw,
    clampedSh,
    0,
    0,
    cropCanvas.width,
    cropCanvas.height
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    cropCanvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88)
  );
  if (!blob) return null;

  return new File([blob], `${prefix}_p${pageNumber}_${Date.now()}.jpg`, {
    type: 'image/jpeg'
  });
}
