import { useMemo, useRef, useState } from 'react';
import { rgb } from 'pdf-lib';
import { AlertTriangle, Download, RotateCcw, Type } from 'lucide-react';
import { usePdfStore } from '@/store/pdfStore';
import { exportEditedPdf, type ExportEdit } from '@/lib/pdf/export';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Misc';
import { Label } from '@/components/ui/Field';
import { downloadBlob, replaceExtension } from '@/lib/utils';

function hexToRgb(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

interface Props {
  onResetEdits: () => void;
}

export function ExportPanel({ onResetEdits }: Props) {
  const originalBytes = usePdfStore((s) => s.originalBytes);
  const fileName = usePdfStore((s) => s.fileName);
  const edits = usePdfStore((s) => s.edits);
  const documentJson = usePdfStore((s) => s.documentJson);
  const sampledColors = usePdfStore((s) => s.sampledColors);
  const items = useMemo(
    () => documentJson?.pages.flatMap((p) => p.items) ?? [],
    [documentJson],
  );

  const [font, setFont] = useState<{ bytes: Uint8Array; name: string } | null>(null);
  const [autoColor, setAutoColor] = useState(true);
  const [textColor, setTextColor] = useState('#111111');
  const [coverColor, setCoverColor] = useState('#ffffff');
  const [exporting, setExporting] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const fontInputRef = useRef<HTMLInputElement>(null);

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const editCount = Object.keys(edits).length;

  const loadFont = async (file?: File) => {
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    setFont({ bytes, name: file.name });
  };

  const handleExport = async () => {
    if (!originalBytes) return;
    setExporting(true);
    setWarnings([]);
    try {
      const editList: ExportEdit[] = Object.entries(edits)
        .map(([id, patch]): ExportEdit | null => {
          const item = itemMap.get(id);
          return item ? { item, newText: patch.text, bold: patch.bold } : null;
        })
        .filter((e): e is ExportEdit => e !== null);

      // Reuse the colours already sampled from the rendered editor pages so
      // masks blend into coloured backgrounds instead of a flat white box.
      // Synchronous — no off-screen re-rendering (which can hang some browsers).
      let colorMap:
        | Map<string, { bg: ReturnType<typeof rgb>; text: ReturnType<typeof rgb> }>
        | undefined;
      if (autoColor) {
        colorMap = new Map();
        for (const { item } of editList) {
          const c = sampledColors[item.id];
          if (c) {
            colorMap.set(item.id, {
              bg: rgb(c.bg[0] / 255, c.bg[1] / 255, c.bg[2] / 255),
              text: rgb(c.text[0] / 255, c.text[1] / 255, c.text[2] / 255),
            });
          }
        }
      }

      const result = await exportEditedPdf(originalBytes, editList, {
        customFont: font?.bytes ?? null,
        textColor: hexToRgb(textColor),
        coverColor: hexToRgb(coverColor),
        colorMap,
      });

      const outName = replaceExtension(fileName ?? 'document.pdf', 'pdf').replace(
        /\.pdf$/i,
        '-edited.pdf',
      );
      // Copy into an ArrayBuffer-backed view so it satisfies BlobPart typing.
      downloadBlob(new Uint8Array(result.bytes), outName, 'application/pdf');
      setWarnings(result.warnings);
    } catch (err) {
      setWarnings([err instanceof Error ? err.message : 'Export failed.']);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex w-72 shrink-0 flex-col gap-5 border-l border-slate-200 bg-white p-5">
      <div>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-800">Export</h3>
          <Badge color={editCount ? 'green' : 'slate'}>
            {editCount} {editCount === 1 ? 'edit' : 'edits'}
          </Badge>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          Unedited content keeps its original fonts. Only text you change is redrawn.
        </p>
      </div>

      <div>
        <Label>Replacement font (optional)</Label>
        <input
          ref={fontInputRef}
          type="file"
          accept=".ttf,.otf"
          className="hidden"
          onChange={(e) => loadFont(e.target.files?.[0])}
        />
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => fontInputRef.current?.click()}
        >
          <Type className="h-4 w-4" />
          {font ? 'Change font' : 'Embed TTF/OTF'}
        </Button>
        {font ? (
          <p className="mt-1 truncate text-xs text-emerald-600" title={font.name}>
            ✓ {font.name}
          </p>
        ) : (
          <p className="mt-1 text-xs text-slate-400">
            Embed a font for exact matching or non-Latin scripts.
          </p>
        )}
      </div>

      <div>
        <label className="flex cursor-pointer items-start gap-2">
          <input
            type="checkbox"
            checked={autoColor}
            onChange={(e) => setAutoColor(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-brand-600"
          />
          <span className="text-xs text-slate-600">
            <span className="font-medium text-slate-700">Auto-match colors</span>
            <span className="mt-0.5 block text-slate-400">
              Samples each edit’s background &amp; text color so it blends into headers and
              colored bands. Recommended.
            </span>
          </span>
        </label>

        {!autoColor && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <Label>Text color</Label>
              <input
                type="color"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                className="h-9 w-full cursor-pointer rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <Label>Mask color</Label>
              <input
                type="color"
                value={coverColor}
                onChange={(e) => setCoverColor(e.target.value)}
                className="h-9 w-full cursor-pointer rounded-lg border border-slate-300"
              />
            </div>
          </div>
        )}
      </div>

      <div className="mt-auto space-y-2">
        {warnings.length > 0 && (
          <div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-700">
            {warnings.map((w, i) => (
              <p key={i} className="flex items-start gap-1.5">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{w}</span>
              </p>
            ))}
          </div>
        )}
        <Button className="w-full" onClick={handleExport} loading={exporting} disabled={editCount === 0}>
          <Download className="h-4 w-4" /> Export edited PDF
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="w-full"
          onClick={onResetEdits}
          disabled={editCount === 0}
        >
          <RotateCcw className="h-4 w-4" /> Discard {editCount || ''} edits
        </Button>
      </div>
    </div>
  );
}
