import { z } from 'zod';

/**
 * Configuration the user supplies to enable AI-assisted extraction. Nothing here
 * is ever sent anywhere except the model endpoint the user points us at; the key
 * lives only in the browser (optionally persisted to localStorage by the store).
 */
export const aiProviderSchema = z.enum(['anthropic', 'openai', 'gemini']);
export type AiProvider = z.infer<typeof aiProviderSchema>;

export const aiConfigSchema = z.object({
  provider: aiProviderSchema.default('anthropic'),
  apiKey: z.string().trim().min(1, 'An API key is required'),
  model: z.string().trim().min(1, 'A model id is required'),
  /**
   * Optional custom endpoint. Leave blank to use the provider default. Useful for
   * proxies, Azure/OpenAI-compatible gateways, or a self-hosted relay.
   */
  baseUrl: z.string().trim().url('Must be a valid URL').or(z.literal('')).default(''),
  temperature: z.number().min(0).max(1).default(0),
  maxTokens: z.number().int().positive().max(64000).default(8000),
  /** Extra guidance appended to the extraction prompt. */
  instructions: z.string().default(''),
  /** Persist the key to localStorage (convenience vs. security trade-off). */
  rememberKey: z.boolean().default(false),
});
export type AiConfig = z.infer<typeof aiConfigSchema>;

export const providerDefaults: Record<
  AiProvider,
  { model: string; baseUrl: string; label: string; keyHint: string }
> = {
  anthropic: {
    model: 'claude-sonnet-5',
    baseUrl: 'https://api.anthropic.com/v1/messages',
    label: 'Anthropic (Claude)',
    keyHint: 'sk-ant-…',
  },
  openai: {
    model: 'gpt-4o-mini',
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    label: 'OpenAI-compatible',
    keyHint: 'sk-…',
  },
  gemini: {
    model: 'gemini-2.5-flash',
    // `{model}` is substituted with the chosen model at request time.
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
    label: 'Google (Gemini)',
    keyHint: 'AIza…',
  },
};

/** A partial config that always parses, for seeding the form before validation. */
export const draftAiConfigSchema = aiConfigSchema.partial().extend({
  provider: aiProviderSchema.default('anthropic'),
});
export type DraftAiConfig = z.infer<typeof draftAiConfigSchema>;
