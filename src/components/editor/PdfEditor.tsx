import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Minus,
  MousePointerClick,
  Plus,
} from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';
import { useRenderedPage } from '@/hooks/useRenderedPage';
import { overlayBoxFor } from '@/lib/pdf/render';
import { sampleFromCanvas, type RegionColors } from '@/lib/pdf/sample';
import { clamp } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { TextLayer } from './TextLayer';
import { SelectionToolbar } from './SelectionToolbar';
import { ExportPanel } from './ExportPanel';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;

export function PdfEditor() {
  const doc = usePdfStore((s) => s.doc);
  const documentJson = usePdfStore((s) => s.documentJson);
  const zoom = usePdfStore((s) => s.zoom);
  const setZoom = usePdfStore((s) => s.setZoom);
  const currentPage = usePdfStore((s) => s.currentPage);
  const setCurrentPage = usePdfStore((s) => s.setCurrentPage);
  const edits = usePdfStore((s) => s.edits);
  const patchEdit = usePdfStore((s) => s.patchEdit);
  const resetEdits = usePdfStore((s) => s.resetEdits);
  const selectedItemId = usePdfStore((s) => s.selectedItemId);
  const setSelectedItem = usePdfStore((s) => s.setSelectedItem);
  const mergeSampledColors = usePdfStore((s) => s.mergeSampledColors);

  const [resetNonce, setResetNonce] = useState(0);
  const [pageColors, setPageColors] = useState<Map<string, RegionColors>>(new Map());
  const { canvasRef, viewport, rendering, error } = useRenderedPage(doc, currentPage, zoom);

  const page = documentJson?.pages[currentPage];

  // Once the page is painted, sample the real page colours under each run so the
  // on-screen edit overlay blends into coloured headers instead of a white box.
  useEffect(() => {
    if (rendering || !viewport || !canvasRef.current || !page) return;
    try {
      const colors = sampleFromCanvas(canvasRef.current, viewport, page.items);
      setPageColors(colors);
      // Accumulate for export so it never needs to re-render pages off-screen.
      mergeSampledColors(Object.fromEntries(colors));
    } catch {
      setPageColors(new Map());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rendering, viewport, currentPage, page]);

  if (!documentJson || !doc || !page) return null;
  const numPages = documentJson.numPages;

  const handleReset = () => {
    resetEdits();
    setResetNonce((n) => n + 1);
  };

  // Formatting toolbar for the currently selected run on this page.
  const selectedItem = selectedItemId ? page.items.find((i) => i.id === selectedItemId) : undefined;
  const selectedBold = selectedItem ? (edits[selectedItem.id]?.bold ?? selectedItem.bold) : false;
  let toolbarPos: { left: number; top: number } | null = null;
  if (selectedItem && viewport) {
    const box = overlayBoxFor(selectedItem, viewport);
    const above = box.top - 40;
    toolbarPos = {
      left: Math.max(0, box.left),
      top: above < 4 ? box.top + box.fontHeight + 8 : above,
    };
  }

  return (
    <div className="flex h-full min-h-0">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2">
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCurrentPage(clamp(currentPage - 1, 0, numPages - 1))}
              disabled={currentPage === 0}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="min-w-[92px] text-center text-sm text-slate-600">
              Page <span className="font-semibold text-slate-800">{currentPage + 1}</span> / {numPages}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCurrentPage(clamp(currentPage + 1, 0, numPages - 1))}
              disabled={currentPage >= numPages - 1}
              aria-label="Next page"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="hidden items-center gap-1.5 text-xs text-slate-500 sm:flex">
            <MousePointerClick className="h-3.5 w-3.5" />
            Click text to edit · ⌘/Ctrl+B for bold
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setZoom(clamp(Math.round((zoom - 0.25) * 100) / 100, MIN_ZOOM, MAX_ZOOM))}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Zoom out"
            >
              <Minus className="h-4 w-4" />
            </Button>
            <span className="w-12 text-center text-sm tabular-nums text-slate-600">
              {Math.round(zoom * 100)}%
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setZoom(clamp(Math.round((zoom + 0.25) * 100) / 100, MIN_ZOOM, MAX_ZOOM))}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Zoom in"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Page canvas + editable overlay */}
        <div className="scrollbar-thin relative flex-1 overflow-auto bg-slate-200/70 p-6">
          <div className="mx-auto w-fit">
            <div className="relative shadow-xl ring-1 ring-black/5">
              <canvas ref={canvasRef} className="block bg-white" />
              {viewport && (
                <TextLayer
                  items={page.items}
                  viewport={viewport}
                  edits={edits}
                  colors={pageColors}
                  onPatch={patchEdit}
                  onSelect={setSelectedItem}
                  resetNonce={resetNonce}
                />
              )}
              {selectedItem && toolbarPos && (
                <SelectionToolbar
                  left={toolbarPos.left}
                  top={toolbarPos.top}
                  bold={selectedBold}
                  onToggleBold={() => patchEdit(selectedItem, { bold: !selectedBold })}
                />
              )}
              {rendering && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
                </div>
              )}
            </div>
            {error && (
              <p className="mx-auto mt-4 w-fit rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">
                {error}
              </p>
            )}
          </div>
        </div>
      </div>

      <ExportPanel onResetEdits={handleReset} />
    </div>
  );
}
