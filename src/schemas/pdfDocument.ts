import { z } from 'zod';

/**
 * Zod is the single source of truth for the shape of the JSON we extract from a
 * PDF. Types are inferred from these schemas so the parser, the editor, the
 * exporter and the AI response validator can never drift apart.
 *
 * Coordinates follow the PDF convention: origin at the bottom-left of the page,
 * measured in points (1/72"). `y` is the text baseline. `transform` is the raw
 * pdf.js text matrix `[a, b, c, d, e, f]`, kept so the editor can position the
 * on-screen overlay for any zoom level without re-parsing.
 */
export const textItemSchema = z.object({
  id: z.string(),
  pageIndex: z.number().int().nonnegative(),
  text: z.string(),
  x: z.number(),
  y: z.number(),
  width: z.number().nonnegative(),
  height: z.number().nonnegative(),
  fontSize: z.number().nonnegative(),
  fontName: z.string(),
  fontFamily: z.string(),
  bold: z.boolean(),
  italic: z.boolean(),
  /** Text direction reported by pdf.js ("ltr" | "rtl" | "ttb"). */
  dir: z.string().default('ltr'),
  /** Raw pdf.js transform matrix in unscaled PDF space. */
  transform: z.array(z.number()).length(6),
  /** Font ascent as a fraction of font size (0..1), used for overlay placement. */
  ascent: z.number().default(0.8),
});
export type TextItem = z.infer<typeof textItemSchema>;

export const pageSchema = z.object({
  index: z.number().int().nonnegative(),
  /** Page size in PDF points. */
  width: z.number().positive(),
  height: z.number().positive(),
  rotation: z.number().default(0),
  items: z.array(textItemSchema),
});
export type Page = z.infer<typeof pageSchema>;

export const pdfMetadataSchema = z.object({
  title: z.string().optional(),
  author: z.string().optional(),
  subject: z.string().optional(),
  keywords: z.string().optional(),
  creator: z.string().optional(),
  producer: z.string().optional(),
});
export type PdfMetadata = z.infer<typeof pdfMetadataSchema>;

export const pdfDocumentSchema = z.object({
  fileName: z.string(),
  numPages: z.number().int().positive(),
  createdAt: z.string(),
  /** How the JSON was produced, for traceability. */
  source: z.enum(['parser', 'ai']).default('parser'),
  metadata: pdfMetadataSchema.default({}),
  pages: z.array(pageSchema),
});
export type PdfDocumentJson = z.infer<typeof pdfDocumentSchema>;

/**
 * Looser schema used to validate JSON coming back from an AI model. Models are
 * unreliable about exact numeric types and optional fields, so we coerce and
 * fill defaults, then re-validate against the strict schema downstream.
 */
export const aiTextItemSchema = z.object({
  text: z.string(),
  x: z.coerce.number().default(0),
  y: z.coerce.number().default(0),
  width: z.coerce.number().default(0),
  height: z.coerce.number().default(0),
  fontSize: z.coerce.number().default(12),
  fontName: z.string().default('AI'),
  fontFamily: z.string().default('sans-serif'),
  bold: z.coerce.boolean().default(false),
  italic: z.coerce.boolean().default(false),
});

export const aiPageSchema = z.object({
  index: z.coerce.number().default(0),
  width: z.coerce.number().default(612),
  height: z.coerce.number().default(792),
  items: z.array(aiTextItemSchema).default([]),
});

export const aiDocumentSchema = z.object({
  pages: z.array(aiPageSchema).default([]),
  metadata: pdfMetadataSchema.default({}),
});
export type AiDocument = z.infer<typeof aiDocumentSchema>;
