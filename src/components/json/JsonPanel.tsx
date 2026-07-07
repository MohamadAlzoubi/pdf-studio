import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileJson } from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';
import { toContentDocument } from '@/lib/pdf/content';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Misc';
import { cn, downloadJson, replaceExtension } from '@/lib/utils';

type JsonMode = 'content' | 'raw';

export function JsonPanel() {
  const documentJson = usePdfStore((s) => s.documentJson);
  const fileName = usePdfStore((s) => s.fileName);
  const edits = usePdfStore((s) => s.edits);
  const [mode, setMode] = useState<JsonMode>('content');
  const [copied, setCopied] = useState(false);

  // Reflect any in-editor edits in the exported content.
  const overrides = useMemo(
    () => Object.fromEntries(Object.entries(edits).map(([id, patch]) => [id, patch.text])),
    [edits],
  );

  const contentDoc = useMemo(
    () => (documentJson ? toContentDocument(documentJson, overrides) : null),
    [documentJson, overrides],
  );

  const active = mode === 'content' ? contentDoc : documentJson;

  const jsonString = useMemo(
    () => (active ? JSON.stringify(active, null, 2) : ''),
    [active],
  );

  const stats = useMemo(() => {
    if (!contentDoc) return null;
    const text = contentDoc.pages.map((p) => p.text).join('\n');
    const lines = contentDoc.pages.reduce((n, p) => n + p.lines.length, 0);
    const words = text.trim().match(/\S+/g)?.length ?? 0;
    const chars = text.length;
    return { pages: contentDoc.numPages, lines, words, chars };
  }, [contentDoc]);

  if (!documentJson || !contentDoc || !stats) return null;

  const copy = async () => {
    await navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const download = () => {
    const base = replaceExtension(fileName ?? 'document.pdf', 'json');
    const name = mode === 'content' ? base : base.replace(/\.json$/i, '.raw.json');
    downloadJson(active, name);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <FileJson className="h-4 w-4 text-brand-600" />
          <span className="text-sm font-semibold text-slate-800">
            {mode === 'content' ? 'Content JSON' : 'Raw JSON'}
          </span>
          <Badge color="slate">{stats.pages} pages</Badge>
          {mode === 'content' && <Badge color="slate">{stats.lines.toLocaleString()} lines</Badge>}
          <Badge color="slate">{stats.words.toLocaleString()} words</Badge>
          <Badge color="slate">{stats.chars.toLocaleString()} chars</Badge>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg bg-slate-100 p-0.5">
            {(['content', 'raw'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors',
                  mode === m
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700',
                )}
              >
                {m}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={copy}>
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button size="sm" onClick={download}>
            <Download className="h-4 w-4" /> Download JSON
          </Button>
        </div>
      </div>

      {mode === 'raw' && (
        <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-700">
          Raw layout data (coordinates, fonts, transforms) — kept for the editor. Use “Content” for
          clean, meaningful JSON.
        </div>
      )}

      <div className="scrollbar-thin flex-1 overflow-auto bg-slate-900 p-4">
        <pre className="text-xs leading-relaxed text-slate-100">
          <code>{jsonString}</code>
        </pre>
      </div>
    </div>
  );
}
