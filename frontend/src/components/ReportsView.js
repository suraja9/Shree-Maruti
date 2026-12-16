'use client';

import { useMemo, useState } from 'react';
import { useWebApp } from '@/context/WebAppContext';
import { computeReportsData } from '@/lib/analytics';
import { fromInputDateValue, parseDDMMYYYY, toInputDateValue } from '@/lib/date';
import { formatINR } from '@/lib/money';
import { Icon } from './Icons';

export function ReportsView() {
  const { invoices, settings } = useWebApp();
  const [fromDateStr, setFromDateStr] = useState('');
  const [toDateStr, setToDateStr] = useState('');

  const report = useMemo(() => {
    const fromD = fromDateStr ? parseDDMMYYYY(fromDateStr) : null;
    const toD = toDateStr ? parseDDMMYYYY(toDateStr) : null;
    return computeReportsData(invoices, fromD, toD);
  }, [invoices, fromDateStr, toDateStr]);

  const handleExportCsv = () => {
    const header = [
      'Invoice No',
      'Date',
      'Customer',
      'Status',
      'Payment Status',
      'Taxable',
      'CGST',
      'SGST',
      'IGST',
      'Total',
    ];
    const rows = report.invoices.map((inv) => [
      inv.invoiceNumber,
      inv.invoiceDate,
      `"${String(inv.customerName || '').replace(/"/g, '""')}"`,
      inv.status,
      inv.paymentStatus === 'PAID' ? 'Paid' : 'Not Paid',
      inv.taxableValue,
      inv.cgstAmount,
      inv.sgstAmount,
      inv.igstAmount,
      inv.grandTotal,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `shree_maruti_report_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    const rowsHtml = report.invoices
      .map(
        (inv) => `
      <tr>
        <td>${inv.invoiceNumber}</td><td>${inv.invoiceDate}</td><td>${inv.customerName}</td><td>${inv.status}</td>
        <td>${inv.paymentStatus === 'PAID' ? 'Paid' : 'Not Paid'}</td>
        <td style="text-align:right">${formatINR(inv.taxableValue)}</td>
        <td style="text-align:right">${formatINR(inv.totalTaxAmount)}</td>
        <td style="text-align:right">${formatINR(inv.grandTotal)}</td>
      </tr>`
      )
      .join('');
    const win = window.open('', '_blank', 'width=900,height=1000');
    if (!win) return;
    win.document.write(`<html><body style="font-family:Arial;padding:24px;color:#1E293B">
      <h2 style="color:#173B78">${settings.company.businessName} — Invoiced Revenue &amp; GST Report</h2>
      <p style="font-size:12px;color:#64748B">Note: Figures represent invoiced revenue, not confirmed cash collected.</p>
      <p><strong>Invoices:</strong> ${report.taxSummary.invoiceCount} |
         <strong>Taxable:</strong> ${formatINR(report.taxSummary.taxableAmount)} |
         <strong>GST:</strong> ${formatINR(report.taxSummary.totalGstAmount)} |
         <strong>Total Invoiced:</strong> ${formatINR(report.taxSummary.totalInvoicedAmount)}</p>
      <table style="width:100%;border-collapse:collapse;font-size:12px">
        <thead><tr style="background:#173B78;color:#fff">
          <th style="padding:6px;text-align:left">Invoice</th><th style="padding:6px;text-align:left">Date</th>
          <th style="padding:6px;text-align:left">Customer</th><th style="padding:6px;text-align:left">Status</th>
          <th style="padding:6px;text-align:left">Payment</th>
          <th style="padding:6px;text-align:right">Taxable</th><th style="padding:6px;text-align:right">GST</th>
          <th style="padding:6px;text-align:right">Total</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table></body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 250);
  };

  const { taxSummary, yearlyRevenue, customerRevenue } = report;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-[#173B78]/15 bg-[#EBF0F8]/80 px-4 py-2.5 text-xs font-medium text-[#173B78]">
        Reports track <strong>invoiced billing totals</strong> and GST liability, not cash received or profit.
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              From Date
            </label>
            <input
              type="date"
              value={fromDateStr ? toInputDateValue(fromDateStr) : ''}
              onChange={(e) =>
                setFromDateStr(e.target.value ? fromInputDateValue(e.target.value) : '')
              }
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              To Date
            </label>
            <input
              type="date"
              value={toDateStr ? toInputDateValue(toDateStr) : ''}
              onChange={(e) =>
                setToDateStr(e.target.value ? fromInputDateValue(e.target.value) : '')
              }
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs"
            />
          </div>
          {fromDateStr || toDateStr ? (
            <button
              type="button"
              onClick={() => {
                setFromDateStr('');
                setToDateStr('');
              }}
              className="self-end pb-1.5 text-xs font-bold text-[#D7192D]"
            >
              Reset
            </button>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#173B78] px-4 py-2 text-xs font-bold text-white hover:bg-[#102A56]"
          >
            <Icon name="printer" className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#173B78] bg-white px-4 py-2 text-xs font-bold text-[#173B78] hover:bg-slate-50"
          >
            <Icon name="download" className="h-3.5 w-3.5" />
            <span>Export Excel (CSV)</span>
          </button>
        </div>
      </div>

      {/* KPI STRIP */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Total Invoiced (Range)</p>
          <p className="tabular-nums mt-2 text-2xl font-extrabold text-[#173B78]">
            {formatINR(taxSummary.totalInvoicedAmount)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {taxSummary.invoiceCount} active invoices
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Paid Invoices</p>
          <p className="tabular-nums mt-2 text-2xl font-extrabold text-[#16804A]">
            {formatINR(taxSummary.paidAmount || 0)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {taxSummary.paidCount || 0} bills paid
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Not Paid</p>
          <p className="tabular-nums mt-2 text-2xl font-extrabold text-[#D7192D]">
            {formatINR(taxSummary.unpaidAmount || 0)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {taxSummary.unpaidCount || 0} bills pending
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Taxable Value</p>
          <p className="tabular-nums mt-2 text-2xl font-extrabold text-slate-900">
            {formatINR(taxSummary.taxableAmount)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Pre-GST freight base</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Total GST Billed</p>
          <p className="tabular-nums mt-2 text-2xl font-extrabold text-[#D7192D]">
            {formatINR(taxSummary.totalGstAmount)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">CGST + SGST + IGST</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-[#173B78]">GST Summary</h3>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Taxable Value</span>
              <span className="tabular-nums font-bold">{formatINR(taxSummary.taxableAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">CGST</span>
              <span className="tabular-nums font-bold">{formatINR(taxSummary.cgstAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">SGST</span>
              <span className="tabular-nums font-bold">{formatINR(taxSummary.sgstAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">IGST</span>
              <span className="tabular-nums font-bold">{formatINR(taxSummary.igstAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2.5 text-sm">
              <span className="font-bold text-[#173B78]">Total Invoiced</span>
              <span className="tabular-nums font-extrabold text-[#173B78]">
                {formatINR(taxSummary.totalInvoicedAmount)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-[#173B78]">
            Yearly Invoiced Revenue
          </h3>
          <div className="space-y-2.5 text-xs">
            {yearlyRevenue.length === 0 ? (
              <p className="py-4 text-center text-slate-400">
                No yearly revenue data yet.
              </p>
            ) : (
              yearlyRevenue.map((yr) => (
                <div
                  key={yr.year}
                  className="flex justify-between border-b border-slate-100 pb-2"
                >
                  <span className="text-slate-600">
                    Year {yr.year} ({yr.invoiceCount} bills)
                  </span>
                  <span className="tabular-nums font-bold text-slate-900">
                    {formatINR(yr.revenue)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-[#173B78]">
            Customer Breakdown
          </h3>
          <div className="space-y-2.5 text-xs">
            {customerRevenue.length === 0 ? (
              <p className="py-4 text-center text-slate-400">
                No customer billing breakdown yet.
              </p>
            ) : (
              customerRevenue.map((c) => (
                <div
                  key={c.customerName}
                  className="flex justify-between border-b border-slate-100 pb-2"
                >
                  <span className="truncate pr-2 text-slate-600">
                    {c.customerName}
                  </span>
                  <span className="tabular-nums shrink-0 font-bold text-slate-900">
                    {formatINR(c.revenue)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
