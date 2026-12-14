'use client';

const MAP = {
  DRAFT: { cls: 'bg-amber-100 text-amber-800', label: 'DRAFT' },
  FINALIZED: { cls: 'bg-[#EBF0F8] text-[#173B78]', label: 'FINALIZED' },
  SENT: { cls: 'bg-emerald-100 text-emerald-800', label: 'SENT' },
  CANCELLED: { cls: 'bg-red-100 text-[#D7192D]', label: 'CANCELLED' },
  PAID: { cls: 'bg-emerald-100 text-emerald-800', label: 'PAID' },
  UNPAID: { cls: 'bg-red-100 text-[#D7192D]', label: 'NOT PAID' },
  ACTIVE: { cls: 'bg-emerald-100 text-emerald-800', label: 'ACTIVE' },
  INACTIVE: { cls: 'bg-slate-100 text-slate-600', label: 'INACTIVE' },
};

export function StatusBadge({ status }) {
  const key = String(status || 'DRAFT').toUpperCase();
  const cfg = MAP[key] || MAP.DRAFT;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide whitespace-nowrap ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}
