import type { PDFDocumentProxy } from './loader';
import type { PdfDocumentJson, Page, TextItem } from '@/schemas/pdfDocument';
import { pdfDocumentSchema } from '@/schemas/pdfDocument';
import { detectBold, detectItalic } from './fonts';
import { makeId } from '@/lib/utils';

/** pdf.js text item — typed loosely to avoid the deep type-only import path. */
interface RawTextItem {
  str: string;
  dir?: string;
  width: number;
  height: number;
  transform: number[];
  fontName: string;
  hasEOL?: boolean;
}

interface RawStyle {
  fontFamily?: string;
  ascent?: number;
  descent?: number;
}

async function extractPage(doc: PDFDocumentProxy, pageIndex: number): Promise<Page> {
  const page = await doc.getPage(pageIndex + 1); // pdf.js is 1-indexed.
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const styles = content.styles as Record<string, RawStyle>;

  const items: TextItem[] = [];
  for (const raw of content.items as RawTextItem[]) {
    // Marked-content items have no `str`/`transform`; skip them.
    if (typeof raw.str !== 'string' || !raw.transform) continue;
    if (raw.str.length === 0) continue;

    const transform = raw.transform;
    const fontSize = Math.hypot(transform[0], transform[1]) || Math.hypot(transform[2], transform[3]);
    const style = styles[raw.fontName] ?? {};
    const fontFamily = style.fontFamily ?? 'sans-serif';

    items.push({
      id: makeId('t'),
      pageIndex,
      text: raw.str,
      x: transform[4],
      y: transform[5],
      width: raw.width,
      height: raw.height || fontSize,
      fontSize,
      fontName: raw.fontName,
      fontFamily,
      bold: detectBold(raw.fontName, fontFamily),
      italic: detectItalic(raw.fontName, fontFamily),
      dir: raw.dir ?? 'ltr',
      transform: [...transform],
      ascent: typeof style.ascent === 'number' && style.ascent > 0 ? style.ascent : 0.8,
    });
  }

  page.cleanup();

  return {
    index: pageIndex,
    width: viewport.width,
    height: viewport.height,
    rotation: viewport.rotation,
    items,
  };
}

export interface ExtractProgress {
  page: number;
  total: number;
}

/**
 * Walk every page of the document and build the strict JSON representation.
 * `onProgress` lets the UI show a page-by-page progress bar for large files.
 */
export async function extractDocument(
  doc: PDFDocumentProxy,
  fileName: string,
  onProgress?: (p: ExtractProgress) => void,
): Promise<PdfDocumentJson> {
  const total = doc.numPages;
  const pages: Page[] = [];
  for (let i = 0; i < total; i++) {
    pages.push(await extractPage(doc, i));
    onProgress?.({ page: i + 1, total });
  }

  let metadata: PdfDocumentJson['metadata'] = {};
  try {
    const meta = await doc.getMetadata();
    const info = (meta.info ?? {}) as Record<string, string>;
    metadata = {
      title: info.Title || undefined,
      author: info.Author || undefined,
      subject: info.Subject || undefined,
      keywords: info.Keywords || undefined,
      creator: info.Creator || undefined,
      producer: info.Producer || undefined,
    };
  } catch {
    // Metadata is best-effort; some PDFs omit it.
  }

  const json: PdfDocumentJson = {
    fileName,
    numPages: total,
    createdAt: new Date().toISOString(),
    source: 'parser',
    metadata,
    pages,
  };

  // Validate before handing back so downstream consumers get a guaranteed shape.
  return pdfDocumentSchema.parse(json);
}
