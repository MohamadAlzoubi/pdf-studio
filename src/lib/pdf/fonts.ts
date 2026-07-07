import { StandardFonts } from 'pdf-lib';
import type { TextItem } from '@/schemas/pdfDocument';

/** Heuristics for weight/style, since embedded font names vary wildly. */
export function detectBold(...names: string[]): boolean {
  const s = names.join(' ');
  return /bold|black|heavy|semibold|demibold|\bbd\b/i.test(s);
}

export function detectItalic(...names: string[]): boolean {
  const s = names.join(' ');
  return /italic|oblique|\bit\b/i.test(s);
}

type FontFamilyKind = 'serif' | 'mono' | 'sans';

function classifyFamily(...names: string[]): FontFamilyKind {
  const s = names.join(' ').toLowerCase();
  if (/times|georgia|serif|roman|garamond|minion|book antiqua/.test(s)) {
    // "sans-serif" contains "serif" but should map to sans.
    if (!/sans/.test(s)) return 'serif';
  }
  if (/courier|mono|consol|menlo|monaco/.test(s)) return 'mono';
  return 'sans';
}

/**
 * Map an extracted item's font to the closest PDF standard font. Standard fonts
 * are always available (no embedding) and cover the common Latin cases; when the
 * user needs an exact or non-Latin font they can embed a custom TTF/OTF instead.
 */
export function standardFontFor(item: Pick<TextItem, 'fontName' | 'fontFamily' | 'bold' | 'italic'>): StandardFonts {
  const bold = item.bold || detectBold(item.fontName, item.fontFamily);
  const italic = item.italic || detectItalic(item.fontName, item.fontFamily);
  const kind = classifyFamily(item.fontName, item.fontFamily);

  if (kind === 'serif') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold) return StandardFonts.TimesRomanBold;
    if (italic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (kind === 'mono') {
    if (bold && italic) return StandardFonts.CourierBoldOblique;
    if (bold) return StandardFonts.CourierBold;
    if (italic) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold) return StandardFonts.HelveticaBold;
  if (italic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

/** A CSS font-family stack for rendering the on-screen editor overlay. */
export function cssFontStack(item: Pick<TextItem, 'fontFamily' | 'fontName'>): string {
  const kind = classifyFamily(item.fontName, item.fontFamily);
  if (kind === 'serif') return 'Georgia, "Times New Roman", Times, serif';
  if (kind === 'mono') return 'ui-monospace, Menlo, Consolas, monospace';
  return 'Inter, Helvetica, Arial, sans-serif';
}
