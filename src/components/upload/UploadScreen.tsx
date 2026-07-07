import { AlertCircle, Braces, FileJson, Heart, Pencil, Sparkles } from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';
import { PATREON_URL } from '@/lib/links';
import { PdfDropzone } from './PdfDropzone';
import { ProgressBar } from '@/components/ui/Misc';

const features = [
  {
    icon: FileJson,
    title: 'Extract to JSON',
    body: 'Parse text, positions, fonts and metadata into clean, validated JSON.',
  },
  {
    icon: Sparkles,
    title: 'AI structuring',
    body: 'Bring your own key to turn messy or scanned text into structured JSON.',
  },
  {
    icon: Pencil,
    title: 'Edit in place',
    body: 'Rewrite text directly on the page — untouched content keeps its exact fonts.',
  },
];

export function UploadScreen() {
  const { loadFile, status, progress, error } = usePdfStore();
  const parsing = status === 'parsing';

  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center gap-8 px-4 py-12">
      <div className="text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
          <Braces className="h-3.5 w-3.5" /> Local-first PDF toolkit
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          Extract, edit &amp; export your PDFs
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-slate-500">
          Upload a PDF to pull its content into JSON, restructure it with AI, or edit the text right
          on the page while preserving fonts.
        </p>
      </div>

      <PdfDropzone onFile={loadFile} disabled={parsing} />

      <div className="-mt-4 text-center">
        <button
          type="button"
          disabled={parsing}
          onClick={async () => {
            const res = await fetch('/sample.pdf');
            const blob = await res.blob();
            loadFile(new File([blob], 'sample-invoice.pdf', { type: 'application/pdf' }));
          }}
          className="text-xs font-medium text-brand-600 hover:text-brand-700 disabled:opacity-50"
        >
          or try it with a sample PDF →
        </button>
      </div>

      {parsing && (
        <div className="animate-fade-in rounded-xl border border-slate-200 bg-white p-4 shadow-soft">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">Reading your PDF…</span>
            <span className="text-slate-400">
              {progress ? `Page ${progress.page} / ${progress.total}` : 'Starting…'}
            </span>
          </div>
          <ProgressBar value={progress ? progress.page / progress.total : 0.05} />
        </div>
      )}

      {status === 'error' && error && (
        <div className="animate-fade-in flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Couldn’t read that file</p>
            <p className="mt-0.5 text-rose-600">{error}</p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="rounded-xl border border-slate-200 bg-white p-4 shadow-soft">
            <f.icon className="h-5 w-5 text-brand-600" />
            <p className="mt-2 text-sm font-semibold text-slate-800">{f.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">{f.body}</p>
          </div>
        ))}
      </div>

      <p className="text-center text-xs text-slate-400">
        Free &amp; open source (MIT). If PDF Studio is useful to you,{' '}
        <a
          href={PATREON_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-rose-500 transition-colors hover:text-rose-600"
        >
          <Heart className="h-3.5 w-3.5" /> support it on Patreon
        </a>
        .
      </p>
    </div>
  );
}
