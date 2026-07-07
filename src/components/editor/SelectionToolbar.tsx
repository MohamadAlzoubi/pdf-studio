import { Bold } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  left: number;
  top: number;
  bold: boolean;
  onToggleBold: () => void;
}

/** Small formatting bar anchored above the selected text run. */
export function SelectionToolbar({ left, top, bold, onToggleBold }: Props) {
  return (
    <div
      className="absolute z-10 flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg animate-fade-in"
      style={{ left, top }}
      // Prevent the click from blurring the edited field.
      onMouseDown={(e) => e.preventDefault()}
    >
      <button
        type="button"
        onClick={onToggleBold}
        aria-pressed={bold}
        title="Bold (⌘/Ctrl+B)"
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
          bold ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100',
        )}
      >
        <Bold className="h-4 w-4" />
      </button>
    </div>
  );
}
