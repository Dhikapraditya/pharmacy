export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function formatIDR(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function toInputDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function generateIdempotencyKey(prefix = 'pos'): string {
  const ts = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${ts}-${rand}`;
}

export function drugClassLabel(drugClass: string): string {
  switch (drugClass) {
    case 'free':
      return 'OTC (Free)';
    case 'limited_free':
      return 'Limited OTC';
    case 'prescription':
      return 'Prescription (Rx)';
    case 'narcotic_psychotropic':
      return 'Narcotic / Psychotropic';
    case 'non_drug':
      return 'Non-Drug';
    default:
      return drugClass;
  }
}

export function drugClassBadgeColor(drugClass: string): string {
  switch (drugClass) {
    case 'free':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'limited_free':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'prescription':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'narcotic_psychotropic':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
}
