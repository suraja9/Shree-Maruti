'use client';

import { useState } from 'react';
import { formatINR } from '@/lib/money';

const PREVIEW_ROW_LIMIT = 60;

export function BulkExcelImportModal({
  parsed,
  fileName,
  customers = [],
  initialCustomerId = '',
  hasExistingShipments = false,
  onClose,
  onFillCurrentInvoice,
}) {
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    initialCustomerId || ''
  );
  const [insertMode, setInsertMode] = useState(
    hasExistingShipments ? 'REPLACE' : 'REPLACE'
  );

  if (!parsed) return null;

  const shipmentRows = parsed.shipments || [];
  const visibleRows = shipmentRows.slice(0, PREVIEW_ROW_LIMIT);
  const remainingCount = Math.max(0, shipmentRows.length - PREVIEW_ROW_LIMIT);

  const handleApply = () => {
    onFillCurrentInvoice({
      customerId: selectedCustomerId || null,
      shipments: shipmentRows,
      billingPeriodFrom: parsed.periodFrom || '',
      billingPeriodTo: parsed.periodTo || '',
      insertMode,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-[#173B78] px-6 py-4 text-white">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
              Client Consignment Excel Preview
            </p>
            <h3 className="mt-0.5 text-base font-bold">
              {fileName || 'Consignment Sheet'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/20"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-[#EBF0F8]/60 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Consignments Found
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#173B78]">
                {shipmentRows.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-emerald-50/70 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Total Freight Value
              </p>
              <p className="tabular-nums mt-1 text-xl font-extrabold text-[#16804A]">
                {formatINR(parsed.totalFreight || 0)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Detected Billing Period
              </p>
              <p className="mt-1 text-xs font-bold text-slate-800">
                {parsed.periodFrom && parsed.periodTo
                  ? `${parsed.periodFrom} to ${parsed.periodTo}`
                  : '—'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Client / Party for This Invoice
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
              >
                <option value="">Keep Current Customer Selection</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName} ({c.placeOfSupply})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                How to Load Consignments
              </label>
              <select
                value={insertMode}
                onChange={(e) => setInsertMode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
              >
                <option value="REPLACE">Replace existing shipment rows</option>
                <option value="APPEND">Append after existing shipment rows</option>
              </select>
            </div>
          </div>

          <div>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#173B78]">
              Consignment Rows Preview ({shipmentRows.length})
            </h4>
            <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500">
                  <tr className="border-b border-slate-200">
                    <th className="px-3 py-2 font-bold">#</th>
                    <th className="px-3 py-2 font-bold">Date</th>
                    <th className="px-3 py-2 font-bold">Docket No</th>
                    <th className="px-3 py-2 font-bold">Wt</th>
                    <th className="px-3 py-2 font-bold">Dest</th>
                    <th className="px-3 py-2 font-bold">Mode</th>
                    <th className="px-3 py-2 font-bold">Remarks</th>
                    <th className="px-3 py-2 text-right font-bold">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleRows.map((s) => (
                    <tr key={s.id}>
                      <td className="px-3 py-2 text-slate-500">{s.serialNumber}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{s.date}</td>
                      <td className="px-3 py-2 font-mono font-bold text-[#173B78]">
                        {s.docketNumber}
                      </td>
                      <td className="px-3 py-2">{s.weight}</td>
                      <td className="px-3 py-2">{s.destination}</td>
                      <td className="px-3 py-2">{s.mode}</td>
                      <td className="px-3 py-2">{s.remarks}</td>
                      <td className="tabular-nums px-3 py-2 text-right font-bold">
                        {formatINR(s.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {remainingCount > 0 ? (
              <p className="mt-2 text-[11px] font-semibold text-slate-500">
                Showing first {PREVIEW_ROW_LIMIT} rows for quick preview. All{' '}
                {shipmentRows.length} consignments will be loaded into the invoice.
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="rounded-xl bg-[#173B78] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#102A56]"
          >
            Load {shipmentRows.length} Consignment{shipmentRows.length === 1 ? '' : 's'} into Invoice
          </button>
        </div>
      </div>
    </div>
  );
}
