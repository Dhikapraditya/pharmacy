'use client';

import { cn } from '@/lib/format';
import type { StockStatus } from '@/types/api';

const STATUS_STYLES: Record<StockStatus, string> = {
  OK: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  LOW: 'bg-amber-50 text-amber-700 border-amber-200',
  OVER: 'bg-sky-50 text-sky-700 border-sky-200',
  EXPIRING: 'bg-orange-50 text-orange-700 border-orange-200',
  EXPIRED: 'bg-rose-50 text-rose-700 border-rose-200',
  OUT: 'bg-rose-50 text-rose-700 border-rose-200',
};

const DOT_STYLES: Record<StockStatus, string> = {
  OK: 'bg-emerald-500',
  LOW: 'bg-amber-500',
  OVER: 'bg-sky-500',
  EXPIRING: 'bg-orange-500',
  EXPIRED: 'bg-rose-500',
  OUT: 'bg-rose-500',
};

interface StockBadgeProps {
  status: StockStatus | string;
  label?: string;
  className?: string;
}

export function StockBadge({ status, label, className }: StockBadgeProps) {
  const normalized = (status?.toUpperCase() as StockStatus) || 'OK';
  const style = STATUS_STYLES[normalized] ?? 'bg-slate-50 text-slate-700 border-slate-200';
  const dot = DOT_STYLES[normalized] ?? 'bg-slate-400';

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide',
        style,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', dot)} />
      {label ?? normalized}
    </span>
  );
}
