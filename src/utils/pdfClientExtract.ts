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
