import { useCallback, useRef, useState } from 'react';
import { FileUp, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  onFile: (file: File) => void;
  disabled?: boolean;
}

export function PdfDropzone({ onFile, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const pick = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        alert('Please choose a PDF file.');
        return;
      }
      onFile(file);
    },
    [onFile],
  );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (!disabled) pick(e.dataTransfer.files?.[0]);
      }}
      onClick={() => !disabled && inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !disabled) inputRef.current?.click();
      }}
      className={cn(
        'group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors',
        dragging
          ? 'border-brand-500 bg-brand-50'
          : 'border-slate-300 bg-white hover:border-brand-400 hover:bg-slate-50',
        disabled && 'pointer-events-none opacity-60',
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      <div
        className={cn(
          'mb-4 flex h-16 w-16 items-center justify-center rounded-2xl transition-colors',
          dragging ? 'bg-brand-500 text-white' : 'bg-brand-50 text-brand-600 group-hover:bg-brand-100',
        )}
      >
        {dragging ? <FileUp className="h-8 w-8" /> : <Upload className="h-8 w-8" />}
      </div>
      <p className="text-base font-semibold text-slate-800">
        Drop a PDF here, or <span className="text-brand-600">browse</span>
      </p>
      <p className="mt-1 text-sm text-slate-500">
        Everything runs locally in your browser — your file never leaves this device.
      </p>
    </div>
  );
}
