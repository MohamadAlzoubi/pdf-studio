import type { Page, PdfDocumentJson, TextItem } from '@/schemas/pdfDocument';

/**
 * A "meaningful" content view of a PDF: just the readable text, organised into
 * pages and lines. This is deliberately free of coordinates, transforms, font
 * metrics and ids — everything the raw extraction keeps for the editor but that
 * is noise if you only want the document's content as JSON.
 */
export interface ContentPage {
  /** 1-based page number, as a human would refer to it. */
  page: number;
  /** Lines in natural reading order (top-to-bottom, left-to-right). */
  lines: string[];
  /** The whole page as one string, lines joined by newlines. */
  text: string;
}

export interface ContentDocument {
  fileName: string;
  numPages: number;
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  pages: ContentPage[];
}

/** Two runs belong to the same line if their baselines are this close. */
function lineTolerance(item: TextItem): number {
  return Math.max(item.fontSize * 0.5, 3);
}

/** Join the runs of a single line, inserting spaces only across real gaps. */
function joinRuns(runs: TextItem[]): string {
  let out = '';
  let prevEnd: number | null = null;
  for (const run of runs) {
    if (prevEnd !== null) {
      const gap = run.x - prevEnd;
      // A quarter-em gap is about a word space; anything less is kerning.
      const spaceWidth = run.fontSize * 0.25;
      if (gap > spaceWidth && !out.endsWith(' ') && !run.text.startsWith(' ')) {
        out += ' ';
      }
    }
    out += run.text;
    prevEnd = run.x + run.width;
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** Group a page's runs into readable lines, applying any text overrides. */
function buildLines(page: Page, overrides: Record<string, string>): string[] {
  const items = page.items
    .map((item) => ({ ...item, text: overrides[item.id] ?? item.text }))
    .filter((item) => item.text.trim().length > 0);

  // PDF y grows upward, so higher y is nearer the top of the page.
  items.sort((a, b) =>
    Math.abs(a.y - b.y) > lineTolerance(a) ? b.y - a.y : a.x - b.x,
  );

  const lines: { y: number; runs: TextItem[] }[] = [];
  for (const item of items) {
    const line = lines.find((l) => Math.abs(l.y - item.y) <= lineTolerance(item));
    if (line) line.runs.push(item);
    else lines.push({ y: item.y, runs: [item] });
  }

  return lines
    .map((l) => joinRuns([...l.runs].sort((a, b) => a.x - b.x)))
    .filter((s) => s.length > 0);
}

/**
 * Turn the raw extracted JSON into a clean, content-only document.
 * `textOverrides` maps a run id to replacement text (e.g. the editor's edits),
 * so the exported content reflects what the user actually sees.
 */
export function toContentDocument(
  doc: PdfDocumentJson,
  textOverrides: Record<string, string> = {},
): ContentDocument {
  const pages: ContentPage[] = doc.pages.map((page) => {
    const lines = buildLines(page, textOverrides);
    return { page: page.index + 1, lines, text: lines.join('\n') };
  });

  const { title, author, subject, keywords } = doc.metadata;
  return {
    fileName: doc.fileName,
    numPages: doc.numPages,
    ...(title ? { title } : {}),
    ...(author ? { author } : {}),
    ...(subject ? { subject } : {}),
    ...(keywords ? { keywords } : {}),
    pages,
  };
}
