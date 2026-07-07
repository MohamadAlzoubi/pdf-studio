import { create } from 'zustand';
import type { PdfDocumentJson, TextItem } from '@/schemas/pdfDocument';
import { loadPdfDocument, type PDFDocumentProxy } from '@/lib/pdf/loader';
import { extractDocument, type ExtractProgress } from '@/lib/pdf/extract';
import type { RegionColors } from '@/lib/pdf/sample';

export type ViewTab = 'json' | 'editor' | 'ai';
export type Status = 'idle' | 'parsing' | 'ready' | 'error';

/** A run's overrides. `bold` defaults to the item's original weight. */
export interface EditPatch {
  text: string;
  bold: boolean;
}

interface PdfState {
  fileName: string | null;
  fileSize: number;
  originalBytes: Uint8Array | null;
  doc: PDFDocumentProxy | null;
  documentJson: PdfDocumentJson | null;
  status: Status;
  progress: ExtractProgress | null;
  error: string | null;

  activeView: ViewTab;
  zoom: number;
  currentPage: number;
  /** itemId -> overrides (only entries that differ from the original run). */
  edits: Record<string, EditPatch>;
  /** The run whose formatting toolbar is shown, if any. */
  selectedItemId: string | null;
  /** itemId -> page colours sampled from the rendered editor canvas. */
  sampledColors: Record<string, RegionColors>;

  loadFile: (file: File) => Promise<void>;
  reset: () => void;
  setActiveView: (view: ViewTab) => void;
  setZoom: (zoom: number) => void;
  setCurrentPage: (page: number) => void;
  /** Apply a partial override to a run; auto-clears when back to the original. */
  patchEdit: (item: TextItem, patch: Partial<EditPatch>) => void;
  setSelectedItem: (id: string | null) => void;
  resetEdits: () => void;
  mergeSampledColors: (entries: Record<string, RegionColors>) => void;
}

export const usePdfStore = create<PdfState>((set, get) => ({
  fileName: null,
  fileSize: 0,
  originalBytes: null,
  doc: null,
  documentJson: null,
  status: 'idle',
  progress: null,
  error: null,

  activeView: 'editor',
  zoom: 1.25,
  currentPage: 0,
  edits: {},
  selectedItemId: null,
  sampledColors: {},

  loadFile: async (file: File) => {
    // Tear down any previous document.
    get().doc?.destroy().catch(() => {});
    set({
      status: 'parsing',
      error: null,
      progress: null,
      documentJson: null,
      doc: null,
      edits: {},
      selectedItemId: null,
      sampledColors: {},
      currentPage: 0,
      fileName: file.name,
      fileSize: file.size,
    });

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const doc = await loadPdfDocument(bytes);
      const documentJson = await extractDocument(doc, file.name, (progress) => set({ progress }));
      set({
        originalBytes: bytes,
        doc,
        documentJson,
        status: 'ready',
        progress: null,
        // Land the user in the editor; the JSON tab is there when they want it.
        activeView: 'editor',
      });
    } catch (err) {
      set({
        status: 'error',
        error: err instanceof Error ? err.message : 'Failed to read the PDF.',
        progress: null,
      });
    }
  },

  reset: () => {
    get().doc?.destroy().catch(() => {});
    set({
      fileName: null,
      fileSize: 0,
      originalBytes: null,
      doc: null,
      documentJson: null,
      status: 'idle',
      progress: null,
      error: null,
      activeView: 'editor',
      zoom: 1.25,
      currentPage: 0,
      edits: {},
      selectedItemId: null,
      sampledColors: {},
    });
  },

  setActiveView: (activeView) => set({ activeView }),
  setZoom: (zoom) => set({ zoom }),
  // Changing pages dismisses the formatting toolbar.
  setCurrentPage: (currentPage) => set({ currentPage, selectedItemId: null }),

  patchEdit: (item, patch) =>
    set((state) => {
      const current: EditPatch = state.edits[item.id] ?? { text: item.text, bold: item.bold };
      const next: EditPatch = { ...current, ...patch };
      const edits = { ...state.edits };
      // Keep the entry only while it actually differs from the original run.
      if (next.text === item.text && next.bold === item.bold) {
        delete edits[item.id];
      } else {
        edits[item.id] = next;
      }
      return { edits };
    }),

  setSelectedItem: (selectedItemId) => set({ selectedItemId }),

  resetEdits: () => set({ edits: {}, selectedItemId: null }),

  mergeSampledColors: (entries) =>
    set((state) => ({ sampledColors: { ...state.sampledColors, ...entries } })),
}));

/** Flatten every item across pages — handy for lookups and export. */
export function selectAllItems(state: PdfState): TextItem[] {
  return state.documentJson?.pages.flatMap((p) => p.items) ?? [];
}
