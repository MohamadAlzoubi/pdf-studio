import type { TextItem } from '@/schemas/pdfDocument';
import type { EditPatch } from '@/store/pdfStore';
import type { PageViewport } from '@/lib/pdf/render';
import { rgbToCss, type RegionColors } from '@/lib/pdf/sample';
import { EditableTextItem } from './EditableTextItem';

interface Props {
  items: TextItem[];
  viewport: PageViewport;
  edits: Record<string, EditPatch>;
  /** Per-item sampled page colours so edits blend into headers/bands. */
  colors: Map<string, RegionColors>;
  onPatch: (item: TextItem, patch: Partial<EditPatch>) => void;
  onSelect: (id: string) => void;
  /** Bumping this remounts all fields (used to discard edits). */
  resetNonce: number;
}

export function TextLayer({ items, viewport, edits, colors, onPatch, onSelect, resetNonce }: Props) {
  return (
    <div
      className="absolute left-0 top-0"
      style={{ width: viewport.width, height: viewport.height }}
    >
      {items.map((item) => {
        const patch = edits[item.id];
        const edited = patch !== undefined;
        const bold = patch?.bold ?? item.bold;
        const c = colors.get(item.id);
        return (
          <EditableTextItem
            key={`${item.id}:${resetNonce}`}
            item={item}
            viewport={viewport}
            edited={edited}
            value={patch ? patch.text : item.text}
            bold={bold}
            bg={c ? rgbToCss(c.bg) : undefined}
            fg={c ? rgbToCss(c.text) : undefined}
            onCommit={(text) => onPatch(item, { text })}
            onSelect={() => onSelect(item.id)}
            onToggleBold={() => onPatch(item, { bold: !bold })}
          />
        );
      })}
    </div>
  );
}
