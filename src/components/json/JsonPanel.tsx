import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileJson } from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Misc';
import { downloadJson, replaceExtension } from '@/lib/utils';

export function JsonPanel() {
  const { documentJson, fileName } = usePdfStore();
  const [copied, setCopied] = useState(false);

  const jsonString = useMemo(
    () => (documentJson ? JSON.stringify(documentJson, null, 2) : ''),
    [documentJson],
  );

  const stats = useMemo(() => {
    if (!documentJson) return null;
    const items = documentJson.pages.flatMap((p) => p.items);
    const chars = items.reduce((n, it) => n + it.text.length, 0);
    const words = items.reduce((n, it) => n + (it.text.trim().match(/\S+/g)?.length ?? 0), 0);
    return { pages: documentJson.numPages, items: items.length, words, chars };
  }, [documentJson]);

  if (!documentJson || !stats) return null;

  const copy = async () => {
    await navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <FileJson className="h-4 w-4 text-brand-600" />
          <span className="text-sm font-semibold text-slate-800">Extracted JSON</span>
          <Badge color="slate">{stats.pages} pages</Badge>
          <Badge color="slate">{stats.items.toLocaleString()} text runs</Badge>
          <Badge color="slate">{stats.words.toLocaleString()} words</Badge>
          <Badge color="slate">{stats.chars.toLocaleString()} chars</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={copy}>
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button
            size="sm"
            onClick={() =>
              downloadJson(documentJson, replaceExtension(fileName ?? 'document.pdf', 'json'))
            }
          >
            <Download className="h-4 w-4" /> Download JSON
          </Button>
        </div>
      </div>

      <div className="scrollbar-thin flex-1 overflow-auto bg-slate-900 p-4">
        <pre className="text-xs leading-relaxed text-slate-100">
          <code>{jsonString}</code>
        </pre>
      </div>
    </div>
  );
}
