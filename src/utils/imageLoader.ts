/**
 * Helper to safely load local public assets as base64 DataURLs for jsPDF embedding
 */
export async function loadImageAsDataUrl(src: string, timeoutMs = 2500): Promise<string | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve(null);
    }, timeoutMs);

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      } catch (err) {
        console.warn('Canvas export failed for image:', src, err);
        resolve(null);
      }
    };

    img.onerror = () => {
      clearTimeout(timer);
      console.warn('Could not load image for PDF:', src);
      resolve(null);
    };

    img.src = src;
  });
}
