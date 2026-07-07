import { useEffect, useRef, type CSSProperties } from 'react';
import type { TextItem } from '@/schemas/pdfDocument';
import { overlayBoxFor, type PageViewport } from '@/lib/pdf/render';
import { cssFontStack } from '@/lib/pdf/fonts';

interface Props {
  item: TextItem;
  viewport: PageViewport;
  edited: boolean;
  /** Text to seed the field with (edited value or original). */
  value: string;
  /** Effective weight (original or overridden), reflected live in the overlay. */
  bold: boolean;
  /** Sampled page background/text colour (CSS) so edits blend into the page. */
  bg?: string;
  fg?: string;
  onCommit: (text: string) => void;
  onSelect: () => void;
  onToggleBold: () => void;
}

/**
 * An uncontrolled contentEditable span positioned exactly over the original
 * glyphs. It sits transparently on top of the rendered page until focused or
 * edited, at which point CSS reveals a white patch + dark text so the change is
 * visible. Being uncontrolled keeps the caret stable while typing.
 */
export function EditableTextItem({
  item,
  viewport,
  edited,
  value,
  bold,
  bg,
  fg,
  onCommit,
  onSelect,
  onToggleBold,
}: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const box = overlayBoxFor(item, viewport);

  // Seed content once on mount (and whenever we're remounted via `key`).
  useEffect(() => {
    if (ref.current) ref.current.textContent = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style: CSSProperties & Record<'--bg' | '--fg', string> = {
    left: box.left,
    top: box.top,
    height: box.fontHeight,
    minWidth: box.minWidth,
    fontSize: box.fontHeight,
    lineHeight: `${box.fontHeight}px`,
    fontFamily: cssFontStack(item),
    fontWeight: bold ? 700 : 400,
    fontStyle: item.italic ? 'italic' : 'normal',
    transform: box.angle ? `rotate(${box.angle}rad)` : undefined,
    transformOrigin: '0 0',
    direction: item.dir === 'rtl' ? 'rtl' : 'ltr',
    // Consumed by the .editable-text focus/edited rules in index.css.
    '--bg': bg ?? '#ffffff',
    '--fg': fg ?? '#0f172a',
  };

  return (
    <span
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      role="textbox"
      aria-label={`Edit text: ${item.text}`}
      data-edited={edited || undefined}
      className="editable-text absolute px-px"
      style={style}
      onFocus={onSelect}
      onKeyDown={(e) => {
        // Cmd/Ctrl+B toggles bold, like a word processor.
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
          e.preventDefault();
          onToggleBold();
        }
      }}
      onBlur={(e) => onCommit(e.currentTarget.textContent ?? '')}
    />
  );
}
