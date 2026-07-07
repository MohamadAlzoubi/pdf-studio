import type { AiConfig } from '@/schemas/aiConfig';
import { providerDefaults } from '@/schemas/aiConfig';

export interface AiExtractInput {
  fileName: string;
  /** Raw text pulled from each page by the parser (may be empty for scans). */
  pagesText: { index: number; text: string }[];
}

export interface AiResult {
  /** Parsed JSON object the model returned. */
  json: unknown;
  /** The raw text response, for debugging. */
  raw: string;
}

const SYSTEM_PROMPT = `You are a meticulous document-structuring engine. You receive raw text
extracted from a PDF (which may be noisy, out of order, or missing whitespace) and must return a
single, clean, well-structured JSON object that faithfully represents the document's content.

Rules:
- Respond with ONLY valid JSON. No prose, no markdown code fences.
- Prefer a clear hierarchy: a top-level object with "title", "metadata", and "pages" (or
  "sections") arrays. Within pages, capture headings, paragraphs, lists, tables and key/value
  pairs where you can infer them.
- Never invent facts that are not present in the source text.
- Keep the output compact but complete.`;

function buildUserPrompt(input: AiExtractInput, instructions: string): string {
  const body = input.pagesText
    .map((p) => `--- PAGE ${p.index + 1} ---\n${p.text.trim() || '(no extractable text on this page)'}`)
    .join('\n\n');
  const extra = instructions.trim()
    ? `\n\nAdditional instructions from the user (follow these):\n${instructions.trim()}`
    : '';
  return `File name: ${input.fileName}${extra}\n\nExtracted text follows:\n\n${body}`;
}

/** Pull a JSON object out of a model response, tolerating stray fences/prose. */
function parseJsonLoosely(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    // Fall back to the outermost {...} span.
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error('The model did not return valid JSON.');
  }
}

async function callAnthropic(
  config: AiConfig,
  system: string,
  user: string,
  signal?: AbortSignal,
): Promise<string> {
  const url = config.baseUrl || providerDefaults.anthropic.baseUrl;
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
      // Required to call the Anthropic API directly from a browser.
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: config.maxTokens,
      temperature: config.temperature,
      system,
      messages: [{ role: 'user', content: user }],
    }),
  });
  if (!res.ok) throw new Error(await describeError(res));
  const data = await res.json();
  const text = (data.content ?? [])
    .filter((b: { type: string }) => b.type === 'text')
    .map((b: { text: string }) => b.text)
    .join('');
  if (!text) throw new Error('Empty response from Anthropic.');
  return text;
}

async function callOpenAiCompatible(
  config: AiConfig,
  system: string,
  user: string,
  signal?: AbortSignal,
): Promise<string> {
  const url = config.baseUrl || providerDefaults.openai.baseUrl;
  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: config.temperature,
      max_tokens: config.maxTokens,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(await describeError(res));
  const data = await res.json();
  const text: string | undefined = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('Empty response from the model.');
  return text;
}

/** Build the Gemini endpoint, substituting the model into the URL path. */
function resolveGeminiUrl(config: AiConfig): string {
  const base = config.baseUrl || providerDefaults.gemini.baseUrl;
  if (base.includes('{model}')) return base.replace('{model}', config.model);
  // Already a full generateContent endpoint — use as-is.
  if (/:generate[cC]ontent/.test(base)) return base;
  // Otherwise treat it as a base path and append the model + method.
  return `${base.replace(/\/$/, '')}/${config.model}:generateContent`;
}

async function callGemini(
  config: AiConfig,
  system: string,
  user: string,
  signal?: AbortSignal,
): Promise<string> {
  const res = await fetch(resolveGeminiUrl(config), {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': config.apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: {
        temperature: config.temperature,
        maxOutputTokens: config.maxTokens,
        // Force a JSON payload, mirroring the other providers' JSON modes.
        responseMimeType: 'application/json',
      },
    }),
  });
  if (!res.ok) throw new Error(await describeError(res));
  const data = await res.json();
  const text: string = (data.candidates?.[0]?.content?.parts ?? [])
    .map((p: { text?: string }) => p.text ?? '')
    .join('');
  if (!text) throw new Error('Empty response from Gemini.');
  return text;
}

async function describeError(res: Response): Promise<string> {
  let detail = '';
  try {
    const body = await res.json();
    detail = body?.error?.message || JSON.stringify(body?.error ?? body);
  } catch {
    detail = await res.text().catch(() => '');
  }
  return `Request failed (${res.status} ${res.statusText})${detail ? `: ${detail}` : ''}`;
}

/**
 * Send the extracted text to the configured model and return structured JSON.
 * Everything runs client-side; the API key never leaves the browser except in
 * the request to the endpoint the user configured.
 */
export async function generateJsonWithAi(
  config: AiConfig,
  input: AiExtractInput,
  signal?: AbortSignal,
): Promise<AiResult> {
  const system = SYSTEM_PROMPT;
  const user = buildUserPrompt(input, config.instructions);

  let raw: string;
  if (config.provider === 'anthropic') {
    raw = await callAnthropic(config, system, user, signal);
  } else if (config.provider === 'gemini') {
    raw = await callGemini(config, system, user, signal);
  } else {
    raw = await callOpenAiCompatible(config, system, user, signal);
  }

  return { json: parseJsonLoosely(raw), raw };
}
