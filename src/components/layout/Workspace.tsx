import { FileJson, FileText, Heart, Pencil, Sparkles } from 'lucide-react';
import { usePdfStore, type ViewTab } from '@/store/pdfStore';
import { cn, formatBytes } from '@/lib/utils';
import { PATREON_URL } from '@/lib/links';
import { Button } from '@/components/ui/Button';
import { JsonPanel } from '@/components/json/JsonPanel';
import { PdfEditor } from '@/components/editor/PdfEditor';
import { AiPanel } from '@/components/ai/AiPanel';

const tabs: { id: ViewTab; label: string; icon: typeof FileJson }[] = [
  { id: 'json', label: 'JSON', icon: FileJson },
  { id: 'editor', label: 'Editor', icon: Pencil },
  { id: 'ai', label: 'AI', icon: Sparkles },
];

export function Workspace() {
  const { fileName, fileSize, documentJson, activeView, setActiveView, reset } = usePdfStore();

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white">
            <FileText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-800" title={fileName ?? ''}>
              {fileName}
            </p>
            <p className="text-xs text-slate-400">
              {documentJson?.numPages} pages · {formatBytes(fileSize)}
            </p>
          </div>
        </div>

        <nav className="flex items-center rounded-lg bg-slate-100 p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveView(t.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                activeView === t.id
                  ? 'bg-white text-brand-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700',
              )}
            >
              <t.icon className="h-4 w-4" />
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <a
            href={PATREON_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="PDF Studio is free & open source — support it on Patreon"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
          >
            <Heart className="h-4 w-4" />
            <span className="hidden sm:inline">Support</span>
          </a>
          <Button variant="outline" size="sm" onClick={reset}>
            New file
          </Button>
        </div>
      </header>

      <main className="min-h-0 flex-1">
        {activeView === 'json' && <JsonPanel />}
        {activeView === 'editor' && <PdfEditor />}
        {activeView === 'ai' && <AiPanel />}
      </main>
    </div>
  );
}
