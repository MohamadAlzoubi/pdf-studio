import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  KeyRound,
  Play,
  Sparkles,
  StopCircle,
} from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';
import { useAiStore } from '@/store/aiStore';
import { providerDefaults, type AiProvider } from '@/schemas/aiConfig';
import { generateJsonWithAi, type AiExtractInput } from '@/lib/ai/client';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Badge } from '@/components/ui/Misc';
import { downloadJson, replaceExtension } from '@/lib/utils';

export function AiPanel() {
  const documentJson = usePdfStore((s) => s.documentJson);
  const fileName = usePdfStore((s) => s.fileName);
  const {
    config,
    status,
    error,
    result,
    setConfig,
    setProvider,
    setStatus,
    setError,
    setResult,
    validate,
  } = useAiStore();

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const running = status === 'running';
  const defaults = providerDefaults[(config.provider ?? 'anthropic') as AiProvider];

  const input: AiExtractInput | null = useMemo(() => {
    if (!documentJson) return null;
    return {
      fileName: documentJson.fileName,
      pagesText: documentJson.pages.map((p) => ({
        index: p.index,
        text: p.items.map((i) => i.text).join(' '),
      })),
    };
  }, [documentJson]);

  const resultString = useMemo(
    () => (result != null ? JSON.stringify(result, null, 2) : ''),
    [result],
  );

  const run = async () => {
    const parsed = validate();
    if (!parsed.success) {
      const fe = parsed.error.flatten().fieldErrors as Record<string, string[]>;
      setFieldErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0]])));
      return;
    }
    setFieldErrors({});
    if (!input) return;

    abortRef.current = new AbortController();
    setStatus('running');
    setError(null);
    try {
      const res = await generateJsonWithAi(parsed.data, input, abortRef.current.signal);
      setResult(res.json, res.raw);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setStatus('idle');
        return;
      }
      setError(err instanceof Error ? err.message : 'The AI request failed.');
    }
  };

  const stop = () => abortRef.current?.abort();

  const copy = async () => {
    await navigator.clipboard.writeText(resultString);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="scrollbar-thin h-full overflow-auto bg-slate-50">
      <div className="mx-auto grid max-w-6xl gap-6 p-6 lg:grid-cols-[380px_1fr]">
        {/* Config form */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-soft">
            <div className="mb-4 flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-800">AI JSON generation</h3>
                <p className="text-xs text-slate-500">
                  Restructure this PDF’s text into JSON — bring your own key.
                </p>
              </div>
            </div>

            <div className="mb-4 rounded-lg border border-brand-100 bg-brand-50 px-3 py-2 text-xs leading-relaxed text-brand-700">
              Structures the text extracted from{' '}
              <b className="font-semibold">{fileName ?? 'this PDF'}</b>
              {documentJson
                ? ` (${documentJson.numPages} ${documentJson.numPages === 1 ? 'page' : 'pages'})`
                : ''}{' '}
              into clean JSON. The model only sees this document’s content — it doesn’t generate
              anything unrelated to your file.
            </div>

            <div className="space-y-4">
              <Field label="Provider">
                <Select
                  value={config.provider}
                  onChange={(e) => setProvider(e.target.value as AiProvider)}
                >
                  <option value="anthropic">{providerDefaults.anthropic.label}</option>
                  <option value="openai">{providerDefaults.openai.label}</option>
                  <option value="gemini">{providerDefaults.gemini.label}</option>
                </Select>
              </Field>

              <Field label="API key" error={fieldErrors.apiKey}>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    type="password"
                    className="pl-9"
                    autoComplete="off"
                    placeholder={defaults.keyHint}
                    value={config.apiKey ?? ''}
                    onChange={(e) => setConfig({ apiKey: e.target.value })}
                  />
                </div>
              </Field>

              <Field label="Model" error={fieldErrors.model}>
                <Input
                  value={config.model ?? ''}
                  placeholder={defaults.model}
                  onChange={(e) => setConfig({ model: e.target.value })}
                />
              </Field>

              <Field
                label="Custom endpoint (optional)"
                error={fieldErrors.baseUrl}
                hint={`Default: ${defaults.baseUrl}`}
              >
                <Input
                  value={config.baseUrl ?? ''}
                  placeholder={defaults.baseUrl}
                  onChange={(e) => setConfig({ baseUrl: e.target.value })}
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label={`Temperature · ${config.temperature ?? 0}`}>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.1}
                    value={config.temperature ?? 0}
                    onChange={(e) => setConfig({ temperature: Number(e.target.value) })}
                    className="mt-2 w-full accent-brand-600"
                  />
                </Field>
                <Field label="Max tokens">
                  <Input
                    type="number"
                    min={256}
                    value={config.maxTokens ?? 8000}
                    onChange={(e) => setConfig({ maxTokens: Number(e.target.value) })}
                  />
                </Field>
              </div>

              <Field
                label="Extra instructions (optional)"
                hint="e.g. “Return an array of invoice line items with totals.”"
              >
                <Textarea
                  value={config.instructions ?? ''}
                  placeholder="Describe the JSON shape you want…"
                  onChange={(e) => setConfig({ instructions: e.target.value })}
                />
              </Field>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={config.rememberKey ?? false}
                  onChange={(e) => setConfig({ rememberKey: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 accent-brand-600"
                />
                Remember my API key on this device (localStorage)
              </label>

              {running ? (
                <Button variant="danger" className="w-full" onClick={stop}>
                  <StopCircle className="h-4 w-4" /> Stop
                </Button>
              ) : (
                <Button className="w-full" onClick={run} disabled={!input}>
                  <Play className="h-4 w-4" /> Generate JSON from this PDF
                </Button>
              )}
            </div>
          </div>

          <p className="px-1 text-xs leading-relaxed text-slate-400">
            The text extracted from this PDF is sent to the endpoint you configure. Nothing else is
            sent. Use a key scoped for client-side use.
          </p>
        </div>

        {/* Result */}
        <div className="flex min-h-[400px] flex-col rounded-xl border border-slate-200 bg-white shadow-soft">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-800">AI result</span>
              {status === 'done' && <Badge color="green">ready</Badge>}
              {running && <Badge color="brand">generating…</Badge>}
            </div>
            {result != null && (
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={copy}>
                  {copied ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    downloadJson(result, replaceExtension(fileName ?? 'document.pdf', 'ai.json'))
                  }
                >
                  <Download className="h-4 w-4" /> Download
                </Button>
              </div>
            )}
          </div>

          <div className="scrollbar-thin flex-1 overflow-auto p-0">
            {error && (
              <div className="m-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {result != null ? (
              <pre className="bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">
                <code>{resultString}</code>
              </pre>
            ) : (
              !error && (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-10 text-center text-slate-400">
                  <Sparkles className="h-8 w-8" />
                  <p className="text-sm">
                    Configure your model and click <b>Generate</b> to structure the text from{' '}
                    <b>{fileName ?? 'your PDF'}</b> into JSON.
                  </p>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
