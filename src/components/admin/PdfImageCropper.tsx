import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Crop,
  ImagePlus,
  Loader2,
  RotateCcw,
  UserCircle2
} from 'lucide-react';
import { caseStorage } from '../../services/caseStorage';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export type CropTarget = 'cover' | 'victim' | 'evidence';

interface PdfImageCropperProps {
  pdfFile: File | null;
  draftCaseId: string;
  onImageUploaded: (
    target: CropTarget,
    url: string,
    permanent: boolean,
    labelHint?: string
  ) => void;
  onNotify?: (msg: string) => void;
}

interface NormalizedRect {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

export const PdfImageCropper: React.FC<PdfImageCropperProps> = ({
  pdfFile,
  draftCaseId,
  onImageUploaded,
  onNotify
}) => {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState<CropTarget | null>(null);
  const [labelHint, setLabelHint] = useState('');

  // Normalized drag selection rectangle (0..1 relative to rendered canvas)
  const [cropRect, setCropRect] = useState<NormalizedRect | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    if (!pdfFile) {
      setPdfDoc(null);
      setPageCount(0);
      setCurrentPage(1);
      setCropRect(null);
      setRenderError(null);
      return;
    }

    setIsLoadingDoc(true);
    setRenderError(null);
    setCropRect(null);

    pdfFile
      .arrayBuffer()
      .then((buf) => {
        if (!active) return null;
        loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
        return loadingTask.promise;
      })
      .then((doc) => {
        if (!doc) return;
        if (!active) {
          void loadingTask?.destroy();
          return;
        }
        setPdfDoc(doc);
        setPageCount(Math.min(doc.numPages, 40));
        setCurrentPage(1);
      })
      .catch(() => {
        if (active) {
          setRenderError('Não foi possível abrir a pré-visualização visual deste PDF.');
        }
      })
      .finally(() => {
        if (active) setIsLoadingDoc(false);
      });

    return () => {
      active = false;
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [pdfFile]);

  useEffect(() => {
    let cancelled = false;
    if (!pdfDoc || !canvasRef.current) return;

    setIsRenderingPage(true);
    setCropRect(null);

    pdfDoc
      .getPage(currentPage)
      .then((page) => {
        if (cancelled || !canvasRef.current) return;
        const viewportBase = page.getViewport({ scale: 1 });
        // Render sharp at ~1400px width for crisp Cloudinary crops
        const targetWidth = 1400;
        const scale = Math.min(2.5, Math.max(1.2, targetWidth / viewportBase.width));
        const viewport = page.getViewport({ scale });

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);

        return page.render({ canvas, canvasContext: ctx, viewport }).promise;
      })
      .catch(() => {
        if (!cancelled) {
          setRenderError('Erro ao desenhar esta página do PDF.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsRenderingPage(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage]);

  const getRelativePoint = (clientX: number, clientY: number) => {
    const el = wrapperRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canvasRef.current || isRenderingPage) return;
    const pt = getRelativePoint(e.clientX, e.clientY);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = pt;
    setCropRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const pt = getRelativePoint(e.clientX, e.clientY);
    if (!pt) return;
    const start = dragStartRef.current;
    setCropRect({
      x: Math.min(start.x, pt.x),
      y: Math.min(start.y, pt.y),
      w: Math.abs(pt.x - start.x),
      h: Math.abs(pt.y - start.y)
    });
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
    setCropRect((prev) => (prev && (prev.w < 0.03 || prev.h < 0.03) ? null : prev));
  };

  const handleCropAndUpload = async (target: CropTarget) => {
    const srcCanvas = canvasRef.current;
    if (!srcCanvas || isUploading) return;

    const area: NormalizedRect =
      cropRect && cropRect.w >= 0.03 && cropRect.h >= 0.03
        ? cropRect
        : { x: 0, y: 0, w: 1, h: 1 };

    const sx = Math.round(area.x * srcCanvas.width);
    const sy = Math.round(area.y * srcCanvas.height);
    const sw = Math.max(20, Math.round(area.w * srcCanvas.width));
    const sh = Math.max(20, Math.round(area.h * srcCanvas.height));

    const outCanvas = document.createElement('canvas');
    outCanvas.width = sw;
    outCanvas.height = sh;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

    setIsUploading(target);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        outCanvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
      );
      if (!blob) {
        throw new Error('Não foi possível gerar o recorte em JPG.');
      }

      const fileName = `${target}_p${currentPage}_${Date.now()}.jpg`;
      const file = new File([blob], fileName, { type: 'image/jpeg' });
      const prefix = target === 'cover' ? 'cover' : 'evidence';
      const result = await caseStorage.uploadPresentationImageWithMeta(
        draftCaseId,
        file,
        prefix
      );

      onImageUploaded(target, result.imageUrl, result.permanent, labelHint.trim() || undefined);
      setLabelHint('');
      onNotify?.(
        result.permanent
          ? `Imagem recortada da página ${currentPage} e guardada no Cloudinary.`
          : `Imagem recortada da página ${currentPage} (pré-visualização local temporária).`
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Erro ao enviar recorte.');
    } finally {
      setIsUploading(null);
    }
  };

  if (!pdfFile) {
    return (
      <div className="rounded-lg border border-dashed border-stone-700 bg-[#0A0A0E] p-6 text-center space-y-2">
        <Crop className="w-7 h-7 text-stone-500 mx-auto" />
        <p className="text-xs font-mono text-stone-300">
          Envie primeiro um PDF do caso na coluna ao lado para recortar capa, foto da vítima e evidências diretamente aqui.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={currentPage <= 1 || isLoadingDoc}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="p-1.5 rounded border border-stone-700 bg-[#0A0A0E] hover:border-stone-500 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-stone-300 tabular-nums px-1">
            Página <strong className="text-[#F2EFE9]">{currentPage}</strong> de{' '}
            <strong className="text-[#F2EFE9]">{pageCount || '—'}</strong>
          </span>
          <button
            type="button"
            disabled={currentPage >= pageCount || isLoadingDoc}
            onClick={() => setCurrentPage((p) => Math.min(pageCount, p + 1))}
            className="p-1.5 rounded border border-stone-700 bg-[#0A0A0E] hover:border-stone-500 disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2 text-[10px] text-stone-400">
          <Crop className="w-3 h-3 text-amber-400" />
          <span>
            {cropRect
              ? 'Recorte selecionado — escolha o destino abaixo'
              : 'Arraste sobre a página para recortar (ou use a página inteira)'}
          </span>
          {cropRect && (
            <button
              type="button"
              onClick={() => setCropRect(null)}
              className="inline-flex items-center gap-1 text-red-400 hover:text-red-300 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Limpar
            </button>
          )}
        </div>
      </div>

      {renderError && (
        <div className="rounded-lg border border-red-800 bg-red-950/50 px-3 py-2 text-xs font-mono text-red-200">
          {renderError}
        </div>
      )}

      {/* Interactive PDF Canvas */}
      <div className="rounded-lg border border-stone-800 bg-black p-2 flex items-center justify-center min-h-[260px] max-h-[430px] overflow-auto">
        {isLoadingDoc ? (
          <div className="flex items-center gap-2 text-xs font-mono text-stone-400 py-10">
            <Loader2 className="w-4 h-4 animate-spin text-red-500" />
            <span>A preparar páginas do PDF...</span>
          </div>
        ) : (
          <div
            ref={wrapperRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative inline-block select-none touch-none cursor-crosshair max-w-full"
          >
            <canvas
              ref={canvasRef}
              className="block max-w-full max-h-[400px] w-auto h-auto rounded-[2px]"
            />
            {isRenderingPage && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
              </div>
            )}
            {cropRect && cropRect.w > 0 && cropRect.h > 0 && (
              <div
                style={{
                  left: `${cropRect.x * 100}%`,
                  top: `${cropRect.y * 100}%`,
                  width: `${cropRect.w * 100}%`,
                  height: `${cropRect.h * 100}%`
                }}
                className="absolute border-2 border-amber-400 bg-amber-400/15 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] pointer-events-none"
              />
            )}
          </div>
        )}
      </div>

      {/* Optional Caption + Upload Action Buttons */}
      <div className="space-y-2">
        <input
          type="text"
          value={labelHint}
          onChange={(e) => setLabelHint(e.target.value)}
          maxLength={100}
          placeholder="Legenda opcional para evidência (ex.: Cena do Crime — Foto 04)"
          className="w-full rounded-lg bg-[#0A0A0E] border border-stone-700 px-3 py-2 text-xs text-[#F2EFE9] placeholder-stone-500 focus:outline-none focus:border-amber-500"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            disabled={isUploading !== null || isLoadingDoc || isRenderingPage}
            onClick={() => handleCropAndUpload('cover')}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-red-700 hover:bg-red-600 disabled:opacity-50 text-white text-[11px] font-mono font-bold uppercase tracking-wider cursor-pointer"
          >
            {isUploading === 'cover' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Camera className="w-3.5 h-3.5" />
            )}
            <span>Usar como Capa</span>
          </button>

          <button
            type="button"
            disabled={isUploading !== null || isLoadingDoc || isRenderingPage}
            onClick={() => handleCropAndUpload('victim')}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#1C1D24] hover:bg-stone-800 border border-amber-700/70 disabled:opacity-50 text-amber-200 text-[11px] font-mono font-bold uppercase tracking-wider cursor-pointer"
          >
            {isUploading === 'victim' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <UserCircle2 className="w-3.5 h-3.5" />
            )}
            <span>Foto da Vítima</span>
          </button>

          <button
            type="button"
            disabled={isUploading !== null || isLoadingDoc || isRenderingPage}
            onClick={() => handleCropAndUpload('evidence')}
            className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#1C1D24] hover:bg-stone-800 border border-stone-600 disabled:opacity-50 text-stone-100 text-[11px] font-mono font-bold uppercase tracking-wider cursor-pointer"
          >
            {isUploading === 'evidence' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ImagePlus className="w-3.5 h-3.5" />
            )}
            <span>+ Evidência</span>
          </button>
        </div>
      </div>
    </div>
  );
};
