import { pdfjsLib, type PDFPageProxy } from './loader';
import type { TextItem } from '@/schemas/pdfDocument';

export type PageViewport = ReturnType<PDFPageProxy['getViewport']>;
export type RenderTask = ReturnType<PDFPageProxy['render']>;

/**
 * Set up a page render into a canvas at the given CSS scale, accounting for the
 * device pixel ratio so text stays crisp on HiDPI displays.
 *
 * Returns the viewport (needed synchronously by the text-overlay layer) and the
 * pdf.js render task so the caller can `await task.promise` and, crucially,
 * `task.cancel()` it when the zoom or page changes mid-render.
 */
export function renderPageToCanvas(
  page: PDFPageProxy,
  canvas: HTMLCanvasElement,
  scale: number,
): { viewport: PageViewport; task: RenderTask } {
  const viewport = page.getViewport({ scale });
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D canvas context');

  const outputScale = window.devicePixelRatio || 1;
  canvas.width = Math.floor(viewport.width * outputScale);
  canvas.height = Math.floor(viewport.height * outputScale);
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;

  const task = page.render({
    canvasContext: ctx,
    viewport,
    transform: outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined,
  });

  return { viewport, task };
}

export interface OverlayBox {
  left: number;
  top: number;
  /** On-screen glyph height in px (== css font-size to use). */
  fontHeight: number;
  /** Rotation in radians (0 for horizontal text). */
  angle: number;
  /** Minimum width in px so an edit patch always covers the original glyphs. */
  minWidth: number;
}

/**
 * Convert an extracted item's unscaled PDF transform into a positioned CSS box
 * for the current viewport. Mirrors pdf.js's own text-layer math.
 */
export function overlayBoxFor(item: TextItem, viewport: PageViewport): OverlayBox {
  const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
  const fontHeight = Math.hypot(tx[2], tx[3]);
  const angle = Math.atan2(tx[1], tx[0]);
  const ascent = item.ascent || 0.8;
  return {
    left: tx[4],
    top: tx[5] - fontHeight * ascent,
    fontHeight,
    angle,
    minWidth: item.width * viewport.scale,
  };
}
