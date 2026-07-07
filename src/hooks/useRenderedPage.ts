import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from '@/lib/pdf/loader';
import { renderPageToCanvas, type PageViewport, type RenderTask } from '@/lib/pdf/render';

interface RenderedPage {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  viewport: PageViewport | null;
  rendering: boolean;
  error: string | null;
}

/**
 * Render `pageIndex` of `doc` at `scale` into a canvas. Re-renders when any input
 * changes and cancels the in-flight render so overlapping renders never collide.
 */
export function useRenderedPage(
  doc: PDFDocumentProxy | null,
  pageIndex: number,
  scale: number,
): RenderedPage {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [viewport, setViewport] = useState<PageViewport | null>(null);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!doc || !canvasRef.current) return;
    let cancelled = false;
    let task: RenderTask | null = null;

    setRendering(true);
    setError(null);

    (async () => {
      try {
        const page = await doc.getPage(pageIndex + 1);
        if (cancelled || !canvasRef.current) return;
        const rendered = renderPageToCanvas(page, canvasRef.current, scale);
        task = rendered.task;
        setViewport(rendered.viewport);
        await task.promise;
        if (!cancelled) setRendering(false);
      } catch (err) {
        // Cancellations are expected while scrubbing zoom/pages — ignore them.
        const name = (err as { name?: string })?.name;
        if (name === 'RenderingCancelledException' || cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to render page');
        setRendering(false);
      }
    })();

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, pageIndex, scale]);

  return { canvasRef, viewport, rendering, error };
}
