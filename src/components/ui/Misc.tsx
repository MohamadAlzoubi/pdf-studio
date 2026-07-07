import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Small status/label pill. */
export function Badge({
  children,
  color = 'slate',
  className,
}: {
  children: ReactNode;
  color?: 'slate' | 'brand' | 'green' | 'amber' | 'rose';
  className?: string;
}) {
  const colors: Record<string, string> = {
    slate: 'bg-slate-100 text-slate-600',
    brand: 'bg-brand-50 text-brand-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        colors[color],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Determinate progress bar (0..1). */
export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-slate-200', className)}>
      <div
        className="h-full rounded-full bg-brand-500 transition-[width] duration-300"
        style={{ width: `${Math.round(Math.min(Math.max(value, 0), 1) * 100)}%` }}
      />
    </div>
  );
}

export function Divider({ className }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('h-px w-full bg-slate-100', className)} />;
}
