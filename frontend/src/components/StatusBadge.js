'use client';

const MAP = {
  DRAFT: 'bg-amber-100 text-amber-800',
  FINALIZED: 'bg-[#EBF0F8] text-[#173B78]',
  SENT: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-red-100 text-[#D7192D]',
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  INACTIVE: 'bg-slate-100 text-slate-600',
};

export function StatusBadge({ status }) {
  const key = String(status || 'DRAFT').toUpperCase();
  const cls = MAP[key] || MAP.DRAFT;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${cls}`}
    >
      {key}
    </span>
  );
}
