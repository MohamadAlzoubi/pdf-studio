import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  aiConfigSchema,
  providerDefaults,
  type AiProvider,
  type DraftAiConfig,
} from '@/schemas/aiConfig';

export type AiStatus = 'idle' | 'running' | 'done' | 'error';

interface AiState {
  config: DraftAiConfig;
  status: AiStatus;
  error: string | null;
  result: unknown | null;
  rawResult: string | null;

  setConfig: (patch: Partial<DraftAiConfig>) => void;
  setProvider: (provider: AiProvider) => void;
  setStatus: (status: AiStatus) => void;
  setError: (error: string | null) => void;
  setResult: (result: unknown, raw: string) => void;
  clearResult: () => void;
  /** Validate the current draft; returns parsed config or a field-error map. */
  validate: () => ReturnType<typeof aiConfigSchema.safeParse>;
}

const initialConfig: DraftAiConfig = {
  provider: 'anthropic',
  apiKey: '',
  model: providerDefaults.anthropic.model,
  baseUrl: '',
  temperature: 0,
  maxTokens: 8000,
  instructions: '',
  rememberKey: false,
};

export const useAiStore = create<AiState>()(
  persist(
    (set, get) => ({
      config: initialConfig,
      status: 'idle',
      error: null,
      result: null,
      rawResult: null,

      setConfig: (patch) => set((s) => ({ config: { ...s.config, ...patch } })),

      setProvider: (provider) =>
        set((s) => ({
          config: {
            ...s.config,
            provider,
            // Swap in the new provider's default model unless the user has typed
            // a custom one (i.e. the current value isn't any provider's default).
            model: isDefaultModel(s.config.model)
              ? providerDefaults[provider].model
              : s.config.model,
          },
        })),

      setStatus: (status) => set({ status }),
      setError: (error) => set({ error, status: error ? 'error' : get().status }),
      setResult: (result, rawResult) => set({ result, rawResult, status: 'done', error: null }),
      clearResult: () => set({ result: null, rawResult: null, status: 'idle', error: null }),

      validate: () => aiConfigSchema.safeParse(get().config),
    }),
    {
      name: 'pdf-studio-ai-config',
      // Never write the API key to disk unless the user opts in.
      partialize: (state) => {
        const { apiKey, rememberKey, ...rest } = state.config;
        return { config: rememberKey ? { ...rest, apiKey, rememberKey } : { ...rest, rememberKey } };
      },
    },
  ),
);

/** True when the model is empty or still one of the provider defaults. */
function isDefaultModel(model?: string): boolean {
  return !model || Object.values(providerDefaults).some((d) => d.model === model);
}
