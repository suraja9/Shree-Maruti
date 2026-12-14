'use client';

import { useState } from 'react';
import { computeTaxableFromGross } from '@/lib/excelImport';
import { formatDateDDMMYYYY, parseDDMMYYYY } from '@/lib/date';
import { calculateInvoiceTotals, formatINR } from '@/lib/money';

export function BulkExcelImportModal({
  parsed,
  fileName,
  customers = [],
  initialCustomerId = '',
  taxConfig,
  onClose,
  onFillCurrentInvoice,
  onBulkCreateInvoices,
}) {
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    initialCustomerId || customers[0]?.id || ''
  );
  const [debitIncludesGst, setDebitIncludesGst] = useState(true);
  const [includeReceipts, setIncludeReceipts] = useState(true);
  const [importError, setImportError] = useState('');

  if (!parsed) return null;

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId) || null;
  const effectiveTaxConfig = selectedCustomer
    ? {
        ...taxConfig,
        taxMode:
          (selectedCustomer.stateCode ||
            (selectedCustomer.gstin ? selectedCustomer.gstin.slice(0, 2) : '18')) !==
          '18'
            ? 'IGST'
            : 'CGST_SGST',
      }
    : taxConfig;

  const salesRows = parsed.salesInvoices || [];
  const receiptRows = parsed.receipts || [];
  const shipmentRows = parsed.shipments || [];

  const computeRowAmounts = (rawAmount) => {
    const preTaxStr = debitIncludesGst
      ? computeTaxableFromGross(rawAmount, effectiveTaxConfig)
      : Number(rawAmount).toFixed(2);
    const totals = calculateInvoiceTotals([{ amount: preTaxStr }], effectiveTaxConfig);
    return { preTaxStr, totals };
  };

  const handleFillForm = () => {
    setImportError('');
    if (parsed.format === 'SHIPMENTS') {
      const dates = shipmentRows
        .map((s) => s.date)
        .filter(Boolean)
        .sort((a, b) => parseDDMMYYYY(a) - parseDDMMYYYY(b));
      onFillCurrentInvoice({
        customerId: selectedCustomerId || null,
        shipments: shipmentRows,
        billingPeriodFrom: dates[0] || '',
        billingPeriodTo: dates[dates.length - 1] || '',
      });
      return;
    }

    if (salesRows.length === 0) {
      setImportError('No Sales / Debit rows found to fill into invoice.');
      return;
    }

    const mappedShipments = salesRows.map((row, idx) => {
      const { preTaxStr } = computeRowAmounts(row.amount);
      return {
        id: `shp-xls-${Date.now()}-${idx}`,
        serialNumber: idx + 1,
        date: row.date || formatDateDDMMYYYY(new Date()),
        docketNumber: row.voucherNo || `VCH-${idx + 1}`,
        weight: '1.00',
        destination: String(row.subLabel || row.particulars || 'CONSOLIDATED')
          .trim()
          .toUpperCase(),
        mode: 'SURFACE',
        remarks: 'NON DOX',
        amount: preTaxStr,
      };
    });

    const dates = salesRows
      .map((s) => s.date)
      .filter(Boolean)
      .sort((a, b) => parseDDMMYYYY(a) - parseDDMMYYYY(b));

    onFillCurrentInvoice({
      customerId: selectedCustomerId || null,
      invoiceNumber: salesRows.length === 1 && salesRows[0].voucherNo ? salesRows[0].voucherNo : '',
      invoiceDate: salesRows.length === 1 && salesRows[0].date ? salesRows[0].date : '',
      billingPeriodFrom: dates[0] || '',
      billingPeriodTo: dates[dates.length - 1] || '',
      shipments: mappedShipments,
    });
  };

  const handleBulkCreate = () => {
    setImportError('');
    if (!selectedCustomer) {
      setImportError('Please select a Customer / Party before bulk importing.');
      return;
    }
    if (salesRows.length === 0 && (!includeReceipts || receiptRows.length === 0)) {
      setImportError('Nothing to import from this sheet.');
      return;
    }

    const invoicesToCreate = salesRows.map((row, idx) => {
      const { preTaxStr, totals } = computeRowAmounts(row.amount);
      const rowDate = row.date || formatDateDDMMYYYY(new Date());
      return {
        invoiceNumber: row.voucherNo || `IMP/${Date.now().toString().slice(-4)}-${idx + 1}`,
        invoiceDate: rowDate,
        billingPeriodFrom: rowDate,
        billingPeriodTo: rowDate,
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.companyName,
        customerGstin: selectedCustomer.gstin || '',
        customerAddress: selectedCustomer.billingAddress || '',
        placeOfSupply: selectedCustomer.placeOfSupply || '',
        hsnSac: '996812',
        status: 'FINALIZED',
        paymentStatus: 'UNPAID',
        paidAt: null,
        taxConfig: {
          taxMode: effectiveTaxConfig.taxMode || 'CGST_SGST',
          cgstRate: Number(effectiveTaxConfig.cgstRate ?? 9),
          sgstRate: Number(effectiveTaxConfig.sgstRate ?? 9),
          igstRate: Number(effectiveTaxConfig.igstRate ?? 18),
        },
        shipments: [
          {
            id: `shp-bulk-${Date.now()}-${idx}`,
            serialNumber: 1,
            date: rowDate,
            docketNumber: row.voucherNo || `VCH-${idx + 1}`,
            weight: '1.00',
            destination: String(row.subLabel || row.particulars || 'CONSOLIDATED')
              .trim()
              .toUpperCase(),
            mode: 'SURFACE',
            remarks: 'NON DOX',
            amount: preTaxStr,
          },
        ],
        ...totals,
      };
    });

    const receiptsToCreate =
      includeReceipts && receiptRows.length > 0
        ? receiptRows.map((r) => ({
            customerId: selectedCustomer.id,
            customerName: selectedCustomer.companyName,
            date: r.date || formatDateDDMMYYYY(new Date()),
            amount: r.amount,
            mode: r.modeHint || 'BANK TRANSFER',
            reference: r.reference || '',
            note: r.particulars || 'Imported from Excel',
          }))
        : [];

    onBulkCreateInvoices({
      invoices: invoicesToCreate,
      receipts: receiptsToCreate,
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
              Excel Import Preview
            </p>
            <h3 className="mt-0.5 text-base font-bold">
              {fileName || 'Uploaded Spreadsheet'}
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
          {importError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 font-semibold text-[#D7192D]">
              {importError}
            </div>
          ) : null}

          {parsed.format === 'TALLY_VOUCHER' ? (
            <>
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Assign to Customer / Party *
                  </label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value="">-- Select Customer --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.companyName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-semibold text-slate-700">
                    Debit Column Amount Treatment
                  </label>
                  <select
                    value={debitIncludesGst ? 'GROSS' : 'TAXABLE'}
                    onChange={(e) => setDebitIncludesGst(e.target.value === 'GROSS')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value="GROSS">
                      Debit is Grand Total (Auto back-calculate Taxable + GST)
                    </option>
                    <option value="TAXABLE">
                      Debit is Pre-GST Taxable Value (+ Add GST on top)
                    </option>
                  </select>
                </div>
              </div>

              {salesRows.length > 0 ? (
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#173B78]">
                    Sales / Invoice Rows ({salesRows.length})
                  </h4>
                  <div className="overflow-hidden rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <th className="px-3 py-2 font-bold">Date</th>
                          <th className="px-3 py-2 font-bold">Vch No.</th>
                          <th className="px-3 py-2 font-bold">Particulars</th>
                          <th className="px-3 py-2 text-right font-bold">Taxable</th>
                          <th className="px-3 py-2 text-right font-bold">Invoice Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {salesRows.map((r, idx) => {
                          const { totals } = computeRowAmounts(r.amount);
                          return (
                            <tr key={`${r.voucherNo}-${idx}`}>
                              <td className="px-3 py-2 whitespace-nowrap">{r.date}</td>
                              <td className="px-3 py-2 font-mono font-bold text-[#173B78]">
                                {r.voucherNo || '—'}
                              </td>
                              <td className="px-3 py-2 text-slate-700">{r.particulars}</td>
                              <td className="tabular-nums px-3 py-2 text-right">
                                {formatINR(totals.taxableValue)}
                              </td>
                              <td className="tabular-nums px-3 py-2 text-right font-bold text-slate-900">
                                {formatINR(totals.grandTotal)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {receiptRows.length > 0 ? (
                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#16804A]">
                      Payment Receipts Found ({receiptRows.length})
                    </h4>
                    <label className="flex items-center gap-2 font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={includeReceipts}
                        onChange={(e) => setIncludeReceipts(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#16804A]"
                      />
                      <span>Also post receipts to Client Ledger when bulk creating</span>
                    </label>
                  </div>
                  <div className="overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/30">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-emerald-200 bg-emerald-50 text-emerald-800">
                          <th className="px-3 py-2 font-bold">Date</th>
                          <th className="px-3 py-2 font-bold">Reference</th>
                          <th className="px-3 py-2 font-bold">Particulars</th>
                          <th className="px-3 py-2 text-right font-bold">Credit (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-emerald-100">
                        {receiptRows.map((r, idx) => (
                          <tr key={`${r.reference}-${idx}`}>
                            <td className="px-3 py-2 whitespace-nowrap">{r.date}</td>
                            <td className="px-3 py-2 font-mono">{r.reference || '—'}</td>
                            <td className="px-3 py-2">{r.particulars}</td>
                            <td className="tabular-nums px-3 py-2 text-right font-bold text-[#16804A]">
                              {formatINR(r.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#173B78]">
                Shipment Rows Detected ({shipmentRows.length})
              </h4>
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <th className="px-3 py-2 font-bold">Date</th>
                      <th className="px-3 py-2 font-bold">Docket No</th>
                      <th className="px-3 py-2 font-bold">Dest</th>
                      <th className="px-3 py-2 font-bold">Mode</th>
                      <th className="px-3 py-2 text-right font-bold">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shipmentRows.map((s) => (
                      <tr key={s.id}>
                        <td className="px-3 py-2">{s.date}</td>
                        <td className="px-3 py-2 font-mono font-bold text-[#173B78]">
                          {s.docketNumber}
                        </td>
                        <td className="px-3 py-2">{s.destination}</td>
                        <td className="px-3 py-2">{s.mode}</td>
                        <td className="tabular-nums px-3 py-2 text-right font-bold">
                          {formatINR(s.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>

          {salesRows.length > 0 || shipmentRows.length > 0 ? (
            <button
              type="button"
              onClick={handleFillForm}
              className="rounded-xl border border-[#173B78] bg-white px-4 py-2 text-xs font-bold text-[#173B78] hover:bg-[#EBF0F8]"
            >
              Fill into Current Invoice
            </button>
          ) : null}

          {parsed.format === 'TALLY_VOUCHER' ? (
            <button
              type="button"
              onClick={handleBulkCreate}
              className="rounded-xl bg-[#16804A] px-5 py-2 text-xs font-bold text-white hover:bg-[#11653a]"
            >
              Bulk Import ({salesRows.length} Invoice{salesRows.length === 1 ? '' : 's'})
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
