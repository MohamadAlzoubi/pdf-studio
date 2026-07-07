import type { TextItem } from '@/schemas/pdfDocument';
import { overlayBoxFor, type PageViewport } from './render';

export type Rgb = [number, number, number];

export interface RegionColors {
  /** Dominant colour of the region (the background behind the text). */
  bg: Rgb;
  /** Frequent colour furthest from the background (the text colour). */
  text: Rgb;
}

// Colours are bucketed to this granularity so anti-aliasing noise collapses
// into a single dominant colour.
const QUANT = 12;

interface Bucket {
  count: number;
  r: number;
  g: number;
  b: number;
}

function avg(b: Bucket): Rgb {
  return [b.r / b.count, b.g / b.count, b.b / b.count];
}

/**
 * Given the pixels of a text run's bounding box, infer the background colour
 * (the dominant colour — text is always a minority of the area) and the text
 * colour (the frequent colour furthest from the background).
 */
export function analyzeRegion(data: Uint8ClampedArray): RegionColors {
  const buckets = new Map<string, Bucket>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue; // skip transparent
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = `${Math.round(r / QUANT)}_${Math.round(g / QUANT)}_${Math.round(b / QUANT)}`;
    let e = buckets.get(key);
    if (!e) {
      e = { count: 0, r: 0, g: 0, b: 0 };
      buckets.set(key, e);
    }
    e.count++;
    e.r += r;
    e.g += g;
    e.b += b;
  }

  if (buckets.size === 0) return { bg: [255, 255, 255], text: [17, 17, 17] };

  // Background = most common bucket.
  let bgBucket: Bucket | null = null;
  for (const e of buckets.values()) {
    if (!bgBucket || e.count > bgBucket.count) bgBucket = e;
  }
  const bg = avg(bgBucket!);

  // Text = frequent-enough bucket that is furthest from the background.
  const minCount = bgBucket!.count * 0.02;
  let bestDist = 0;
  let textBucket: Bucket | null = null;
  for (const e of buckets.values()) {
    if (e.count < minCount) continue;
    const c = avg(e);
    const d = (c[0] - bg[0]) ** 2 + (c[1] - bg[1]) ** 2 + (c[2] - bg[2]) ** 2;
    if (d > bestDist) {
      bestDist = d;
      textBucket = e;
    }
  }

  let text: Rgb;
  if (textBucket && bestDist > 40 * 40) {
    text = avg(textBucket);
  } else {
    // No distinct text colour found — contrast against the background instead.
    const lum = 0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2];
    text = lum > 140 ? [17, 17, 17] : [245, 245, 245];
  }

  return { bg: [Math.round(bg[0]), Math.round(bg[1]), Math.round(bg[2])], text: text.map(Math.round) as Rgb };
}

export function rgbToCss([r, g, b]: Rgb): string {
  return `rgb(${r}, ${g}, ${b})`;
}

/** Compute the padded canvas rectangle (in device pixels) for an item's box. */
function regionRect(item: TextItem, viewport: PageViewport, deviceScale: number, w: number, h: number) {
  const box = overlayBoxFor(item, viewport);
  const pad = Math.max(2, box.fontHeight * 0.18);
  const x0 = Math.max(0, Math.floor((box.left - pad) * deviceScale));
  const y0 = Math.max(0, Math.floor((box.top - pad) * deviceScale));
  const x1 = Math.min(w, Math.ceil((box.left + box.minWidth + pad) * deviceScale));
  const y1 = Math.min(h, Math.ceil((box.top + box.fontHeight + pad) * deviceScale));
  return { x0, y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

/**
 * Sample colours for items straight from an already-rendered canvas (the editor
 * page). No re-rendering — just reads pixels. `viewport` must match the canvas.
 */
export function sampleFromCanvas(
  canvas: HTMLCanvasElement,
  viewport: PageViewport,
  items: TextItem[],
): Map<string, RegionColors> {
  const result = new Map<string, RegionColors>();
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return result;
  // Canvas may be rendered at devicePixelRatio; overlay boxes are in CSS px.
  const deviceScale = canvas.width / viewport.width;
  for (const item of items) {
    const r = regionRect(item, viewport, deviceScale, canvas.width, canvas.height);
    result.set(item.id, analyzeRegion(ctx.getImageData(r.x0, r.y0, r.w, r.h).data));
  }
  return result;
}
