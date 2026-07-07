import { PDFDocument, rgb, StandardFonts, type PDFFont, type RGB } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { TextItem } from '@/schemas/pdfDocument';
import { standardFontFor } from './fonts';

export interface ExportEdit {
  /** The original extracted item (gives us position + font). */
  item: TextItem;
  /** The replacement text the user typed. */
  newText: string;
  /** Bold override; defaults to the item's original weight. */
  bold?: boolean;
}

export interface ExportOptions {
  /** Fill used to mask the original glyphs. Defaults to white. */
  coverColor?: RGB;
  /** Colour of the replacement text. Defaults to black. */
  textColor?: RGB;
  /** Optional TTF/OTF bytes to embed and use for every edited item (Unicode-safe). */
  customFont?: Uint8Array | null;
  /**
   * Per-item background/text colours sampled from the rendered page. When an
   * item has an entry here it overrides `coverColor`/`textColor`, so edits on
   * coloured backgrounds (headers, bands) blend in instead of showing a white box.
   */
  colorMap?: Map<string, { bg: RGB; text: RGB }>;
}

export interface ExportResult {
  bytes: Uint8Array;
  warnings: string[];
  editsApplied: number;
}

/** Replace characters a WinAnsi standard font cannot encode. */
function sanitizeForStandardFont(text: string): { text: string; changed: boolean } {
  let changed = false;
  const out = text.replace(/[^\x00-\xFF]/g, () => {
    changed = true;
    return '?';
  });
  return { text: out, changed };
}

/**
 * Produce an edited copy of the PDF.
 *
 * The key idea: the original bytes are loaded untouched, so every glyph the user
 * did **not** edit keeps its exact vector outline and embedded font. For each
 * edited item we mask the original text with a filled rectangle and draw the new
 * string on top — using an embedded custom font when provided (preserves the
 * look and supports non-Latin scripts), otherwise the closest standard font.
 */
export async function exportEditedPdf(
  originalBytes: Uint8Array,
  edits: ExportEdit[],
  options: ExportOptions = {},
): Promise<ExportResult> {
  const coverColor = options.coverColor ?? rgb(1, 1, 1);
  const textColor = options.textColor ?? rgb(0, 0, 0);
  const warnings: string[] = [];

  const pdfDoc = await PDFDocument.load(originalBytes);

  // Embed the custom font once, if supplied.
  let customFont: PDFFont | null = null;
  if (options.customFont) {
    pdfDoc.registerFontkit(fontkit);
    try {
      customFont = await pdfDoc.embedFont(options.customFont, { subset: true });
    } catch (err) {
      warnings.push(
        `Could not embed the custom font (${(err as Error).message}); falling back to standard fonts.`,
      );
      customFont = null;
    }
  }

  const standardFontCache = new Map<StandardFonts, PDFFont>();
  const getStandardFont = async (font: StandardFonts): Promise<PDFFont> => {
    let f = standardFontCache.get(font);
    if (!f) {
      f = await pdfDoc.embedFont(font);
      standardFontCache.set(font, f);
    }
    return f;
  };

  const pages = pdfDoc.getPages();
  let editsApplied = 0;
  let warnedUnicode = false;

  for (const { item, newText, bold } of edits) {
    const page = pages[item.pageIndex];
    if (!page) continue;

    const size = item.fontSize || 12;
    const effectiveBold = bold ?? item.bold;
    const x = item.transform[4];
    const baseline = item.transform[5];
    const singleLine = newText.replace(/[\r\n]+/g, ' ');

    // Per-item sampled colours (blends into coloured backgrounds) or fallbacks.
    const sampled = options.colorMap?.get(item.id);
    const itemCover = sampled?.bg ?? coverColor;
    const itemText = sampled?.text ?? textColor;

    // Choose the font and (if needed) sanitize the text for it.
    let font: PDFFont;
    let drawText = singleLine;
    if (customFont) {
      font = customFont;
    } else {
      font = await getStandardFont(standardFontFor({ ...item, bold: effectiveBold }));
      const { text: safe, changed } = sanitizeForStandardFont(singleLine);
      drawText = safe;
      if (changed && !warnedUnicode) {
        warnings.push(
          'Some edited text contains characters the built-in fonts cannot render. ' +
            'Embed a custom font (Editor → Font) to keep them.',
        );
        warnedUnicode = true;
      }
    }

    let newWidth = item.width;
    try {
      newWidth = font.widthOfTextAtSize(drawText, size);
    } catch {
      // widthOfText can throw on unencodable glyphs; the mask below stays wide enough.
    }

    const coverWidth = Math.max(item.width, newWidth) + 3;
    const descent = size * 0.3;
    // Mask the original glyphs with the sampled background colour.
    page.drawRectangle({
      x: x - 1.5,
      y: baseline - descent,
      width: coverWidth,
      height: size * 1.4,
      color: itemCover,
    });
    // Draw the replacement on the baseline.
    try {
      page.drawText(drawText, { x, y: baseline, size, font, color: itemText });
      editsApplied += 1;
    } catch (err) {
      warnings.push(`Skipped an edit that could not be rendered: ${(err as Error).message}`);
    }
  }

  const bytes = await pdfDoc.save();
  return { bytes, warnings, editsApplied };
}
