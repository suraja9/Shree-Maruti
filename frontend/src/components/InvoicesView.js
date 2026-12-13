'use client';

import { useMemo, useState } from 'react';
import { useWebApp } from '@/context/WebAppContext';
import { getMonthKey, getMonthLabel, parseDDMMYYYY } from '@/lib/date';
import { formatINR } from '@/lib/money';
import { Icon } from './Icons';
import { InvoiceDocument, openPrintableInvoice } from './InvoiceDocument';
import { StatusBadge } from './StatusBadge';

const STATUS_TABS = ['ALL', 'FINALIZED', 'SENT', 'DRAFT', 'CANCELLED'];

export function InvoicesView({
  selectedInvoiceId,
  onSelectInvoice,
  onEditDraft,
  onDuplicate,
  onCreateNew,
}) {
  const { invoices, settings, saveInvoice } = useWebApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [monthFilter, setMonthFilter] = useState('ALL');

  const selectedInvoice = useMemo(
    () => invoices.find((inv) => inv.id === selectedInvoiceId) || null,
    [invoices, selectedInvoiceId]
  );

  const monthOptions = useMemo(() => {
    const keys = Array.from(new Set(invoices.map((i) => getMonthKey(i.invoiceDate))))
      .sort()
      .reverse();
    return keys.map((k) => ({ key: k, label: getMonthLabel(k) }));
  }, [invoices]);

  const countsByStatus = useMemo(() => {
    const map = { ALL: invoices.length, FINALIZED: 0, SENT: 0, DRAFT: 0, CANCELLED: 0 };
    for (const inv of invoices) {
      if (map[inv.status] !== undefined) map[inv.status] += 1;
    }
    return map;
  }, [invoices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...invoices]
      .filter((inv) => {
        if (statusFilter !== 'ALL' && inv.status !== statusFilter) return false;
        if (monthFilter !== 'ALL' && getMonthKey(inv.invoiceDate) !== monthFilter) {
          return false;
        }
        if (q) {
          return (
            inv.invoiceNumber.toLowerCase().includes(q) ||
            (inv.customerName || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => parseDDMMYYYY(b.invoiceDate) - parseDDMMYYYY(a.invoiceDate));
  }, [invoices, search, statusFilter, monthFilter]);

  if (selectedInvoice) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <button
            type="button"
            onClick={() => onSelectInvoice(null)}
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← Back to Invoices
          </button>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openPrintableInvoice(selectedInvoice, settings)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#173B78] px-4 py-2 text-xs font-bold text-white hover:bg-[#102A56]"
            >
              <Icon name="printer" className="h-3.5 w-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={() => onDuplicate(selectedInvoice)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EBF0F8] px-4 py-2 text-xs font-bold text-[#173B78] hover:bg-slate-200"
            >
              <Icon name="copy" className="h-3.5 w-3.5" />
              <span>Duplicate</span>
            </button>
            {selectedInvoice.status === 'DRAFT' ? (
              <>
                <button
                  type="button"
                  onClick={() => onEditDraft(selectedInvoice)}
                  className="rounded-xl bg-amber-100 px-4 py-2 text-xs font-bold text-amber-900"
                >
                  Edit Draft
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveInvoice(
                      { status: 'FINALIZED', allowStatusTransitionOnly: true },
                      selectedInvoice.id
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-[#16804A] px-4 py-2 text-xs font-bold text-white"
                >
                  <Icon name="check" className="h-3.5 w-3.5" />
                  <span>Finalize</span>
                </button>
              </>
            ) : selectedInvoice.status === 'FINALIZED' ? (
              <button
                type="button"
                onClick={() =>
                  saveInvoice(
                    { status: 'SENT', allowStatusTransitionOnly: true },
                    selectedInvoice.id
                  )
                }
                className="rounded-xl border border-[#173B78] px-4 py-2 text-xs font-bold text-[#173B78]"
              >
                Mark as Sent
              </button>
            ) : null}
          </div>
        </div>

        {selectedInvoice.status !== 'DRAFT' ? (
          <div className="rounded-xl border border-[#173B78]/15 bg-[#EBF0F8] px-4 py-2.5 text-xs font-medium text-[#173B78]">
            This invoice is <strong>{selectedInvoice.status}</strong> and locked from silent edits. Use <strong>Duplicate</strong> to issue a corrected version.
          </div>
        ) : null}

        <InvoiceDocument invoice={selectedInvoice} settings={settings} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <Icon name="search" className="h-4 w-4" />
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by invoice number or customer name..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-[#173B78] focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <option value="ALL">All Months</option>
              {monthOptions.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onCreateNew}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#173B78] px-4 py-2 text-xs font-bold text-white hover:bg-[#102A56]"
            >
              <Icon name="plus-file" className="h-3.5 w-3.5" />
              <span>New Invoice</span>
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#173B78] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab} ({countsByStatus[tab] ?? 0})
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="px-4 py-3 font-bold">Invoice No</th>
                <th className="px-4 py-3 font-bold">Customer</th>
                <th className="px-4 py-3 font-bold">Date</th>
                <th className="px-4 py-3 text-right font-bold">Taxable</th>
                <th className="px-4 py-3 text-right font-bold">Total</th>
                <th className="px-4 py-3 text-center font-bold">Status</th>
                <th className="px-4 py-3 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No matching invoices found.
                  </td>
                </tr>
              ) : (
                filtered.map((inv) => (
                  <tr key={inv.id} className="transition hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-mono font-bold text-[#173B78]">
                      <button
                        type="button"
                        onClick={() => onSelectInvoice(inv.id)}
                        className="hover:underline"
                      >
                        {inv.invoiceNumber}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{inv.customerName}</p>
                      <p className="text-[10px] text-slate-400">
                        {inv.placeOfSupply} • {inv.shipmentCount || inv.shipments?.length || 0} shipments
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {inv.invoiceDate}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                      {formatINR(inv.taxableValue)}
                    </td>
                    <td className="tabular-nums px-4 py-3 text-right font-bold text-slate-900 whitespace-nowrap">
                      {formatINR(inv.grandTotal)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectInvoice(inv.id)}
                          className="rounded-lg bg-[#EBF0F8] px-2.5 py-1.5 font-semibold text-[#173B78] hover:bg-[#dce5f4]"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => openPrintableInvoice(inv, settings)}
                          className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-200"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicate(inv)}
                          className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-200"
                        >
                          Duplicate
                        </button>
                        {inv.status === 'DRAFT' ? (
                          <button
                            type="button"
                            onClick={() => onEditDraft(inv)}
                            className="rounded-lg bg-amber-100 px-2.5 py-1.5 font-semibold text-amber-900 hover:bg-amber-200"
                          >
                            Edit
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
