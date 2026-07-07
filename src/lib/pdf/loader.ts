import * as pdfjsLib from 'pdfjs-dist';
// Vite resolves this to a hashed URL for the pdf.js worker (ESM build).
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
export { pdfjsLib };

/**
 * Parse PDF bytes into a pdf.js document proxy.
 *
 * pdf.js detaches (neuters) the ArrayBuffer it is handed, so we always pass a
 * copy — the caller keeps the pristine original bytes for pdf-lib to edit later.
 */
export async function loadPdfDocument(bytes: Uint8Array): Promise<pdfjsLib.PDFDocumentProxy> {
  const task = pdfjsLib.getDocument({
    data: bytes.slice(),
    // Bundled by pdf.js; avoids a network fetch for the CMap/standard fonts.
    isEvalSupported: false,
  });
  return task.promise;
}
