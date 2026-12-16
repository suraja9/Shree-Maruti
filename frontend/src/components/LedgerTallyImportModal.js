'use client';

import { useMemo, useState } from 'react';
import { formatDateDDMMYYYY } from '@/lib/date';
import { computeTaxableFromGross } from '@/lib/excelImport';
import { calculateInvoiceTotals, formatINR } from '@/lib/money';

export function LedgerTallyImportModal({
  parsed,
  fileName,
  customers = [],
  invoices = [],
  ledgerPayments = [],
  initialCustomerId = '',
  defaultTaxConfig = {},
  onClose,
  onImportToLedger,
}) {
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    initialCustomerId || customers[0]?.id || ''
  );
  const [debitIncludesGst, setDebitIncludesGst] = useState(true);
  const [importReceipts, setImportReceipts] = useState(true);
  const [importMissingDebits, setImportMissingDebits] = useState(true);
  const [importError, setImportError] = useState('');

  const selectedCustomer =
    customers.find((c) => c.id === selectedCustomerId) || null;

  const effectiveTaxConfig = useMemo(() => {
    if (!selectedCustomer) return defaultTaxConfig;
    const stateCode =
      selectedCustomer.stateCode ||
      (selectedCustomer.gstin ? selectedCustomer.gstin.slice(0, 2) : '18');
    return {
      ...defaultTaxConfig,
      taxMode: stateCode && stateCode !== '18' ? 'IGST' : 'CGST_SGST',
    };
  }, [selectedCustomer, defaultTaxConfig]);

  const existingVoucherSet = useMemo(() => {
    const set = new Set();
    if (!selectedCustomer) return set;
    const custNorm = selectedCustomer.companyName.trim().toUpperCase();
    for (const inv of invoices) {
      if (inv.status === 'CANCELLED') continue;
      if (
        inv.customerId === selectedCustomer.id ||
        String(inv.customerName || '').trim().toUpperCase() === custNorm
      ) {
        if (inv.invoiceNumber) {
          set.add(String(inv.invoiceNumber).trim().toUpperCase());
        }
      }
    }
    return set;
  }, [invoices, selectedCustomer]);

  const existingReceiptSet = useMemo(() => {
    const set = new Set();
    if (!selectedCustomer) return set;
    const custNorm = selectedCustomer.companyName.trim().toUpperCase();
    for (const pay of ledgerPayments) {
      if (
        pay.customerId === selectedCustomer.id ||
        String(pay.customerName || '').trim().toUpperCase() === custNorm
      ) {
        const key = `${String(pay.reference || '').trim().toUpperCase()}|${pay.date}|${Number(pay.amount || 0).toFixed(2)}`;
        set.add(key);
      }
    }
    return set;
  }, [ledgerPayments, selectedCustomer]);

  if (!parsed) return null;

  const salesRows = parsed.salesInvoices || [];
  const receiptRows = parsed.receipts || [];

  const annotatedSales = salesRows.map((r) => {
    const vch = String(r.voucherNo || '').trim().toUpperCase();
    const alreadyExists = Boolean(vch && existingVoucherSet.has(vch));
    return { ...r, alreadyExists };
  });

  const annotatedReceipts = receiptRows.map((r) => {
    const key = `${String(r.reference || '').trim().toUpperCase()}|${r.date}|${Number(r.amount || 0).toFixed(2)}`;
    const alreadyExists = existingReceiptSet.has(key);
    return { ...r, alreadyExists };
  });

  const newSalesCount = annotatedSales.filter((r) => !r.alreadyExists).length;
  const newReceiptCount = annotatedReceipts.filter((r) => !r.alreadyExists).length;

  const computeRowAmounts = (rawAmount) => {
    const preTaxStr = debitIncludesGst
      ? computeTaxableFromGross(rawAmount, effectiveTaxConfig)
      : Number(rawAmount).toFixed(2);
    const totals = calculateInvoiceTotals(
      [{ amount: preTaxStr }],
      effectiveTaxConfig
    );
    return { preTaxStr, totals };
  };

  const handleConfirm = () => {
    setImportError('');
    if (!selectedCustomer) {
      setImportError('Please select a Client / Party first.');
      return;
    }

    const salesToCreate = importMissingDebits
      ? annotatedSales.filter((r) => !r.alreadyExists)
      : [];
    const receiptsToCreate = importReceipts
      ? annotatedReceipts.filter((r) => !r.alreadyExists)
      : [];

    if (salesToCreate.length === 0 && receiptsToCreate.length === 0) {
      setImportError(
        'Nothing new to import (all rows are either unchecked or already in this party’s ledger).'
      );
      return;
    }

    const invoicesPayload = salesToCreate.map((row, idx) => {
      const { preTaxStr, totals } = computeRowAmounts(row.amount);
      const rowDate = row.date || formatDateDDMMYYYY(new Date());
      return {
        invoiceNumber:
          row.voucherNo || `LDG/${Date.now().toString().slice(-4)}-${idx + 1}`,
        invoiceDate: rowDate,
        billingPeriodFrom: rowDate,
        billingPeriodTo: rowDate,
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.companyName,
        customerGstin: selectedCustomer.gstin || '',
        customerAddress: selectedCustomer.billingAddress || '',
        placeOfSupply: selectedCustomer.placeOfSupply || '',
        hsnSac: defaultTaxConfig.defaultHsnSac || '996812',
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
            id: `shp-ldg-${Date.now()}-${idx}`,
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

    const paymentsPayload = receiptsToCreate.map((r) => ({
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.companyName,
      date: r.date || formatDateDDMMYYYY(new Date()),
      amount: r.amount,
      mode: r.modeHint || 'BANK TRANSFER',
      reference: r.reference || '',
      note: r.particulars || 'Imported from Tally Excel',
    }));

    onImportToLedger({
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.companyName,
      invoices: invoicesPayload,
      receipts: paymentsPayload,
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
              Client Ledger • Tally Import
            </p>
            <h3 className="mt-0.5 text-base font-bold">
              {fileName || 'Tally Ledger Statement'}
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

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Target Client / Party Ledger *
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
              >
                <option value="">-- Select Client --</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Debit Column GST Treatment
              </label>
              <select
                value={debitIncludesGst ? 'GROSS' : 'TAXABLE'}
                onChange={(e) => setDebitIncludesGst(e.target.value === 'GROSS')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
              >
                <option value="GROSS">
                  Debit includes GST (Back-calculate Taxable + GST)
                </option>
                <option value="TAXABLE">
                  Debit is Pre-GST Taxable (+ Add GST on top)
                </option>
              </select>
            </div>
          </div>

          {annotatedReceipts.length > 0 ? (
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#16804A]">
                  Payment Receipts — Credit ({annotatedReceipts.length} found, {newReceiptCount} new)
                </h4>
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={importReceipts}
                    onChange={(e) => setImportReceipts(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#16804A]"
                  />
                  <span>Post new receipts to Ledger</span>
                </label>
              </div>
              <div className="max-h-48 overflow-auto rounded-xl border border-emerald-200 bg-emerald-50/20">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-emerald-50 text-emerald-800">
                    <tr className="border-b border-emerald-200">
                      <th className="px-3 py-2 font-bold">Date</th>
                      <th className="px-3 py-2 font-bold">Reference</th>
                      <th className="px-3 py-2 font-bold">Particulars</th>
                      <th className="px-3 py-2 text-right font-bold">Credit (₹)</th>
                      <th className="px-3 py-2 text-center font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-100">
                    {annotatedReceipts.map((r, idx) => (
                      <tr key={`${r.reference}-${idx}`}>
                        <td className="px-3 py-2 whitespace-nowrap">{r.date}</td>
                        <td className="px-3 py-2 font-mono">{r.reference || '—'}</td>
                        <td className="px-3 py-2">{r.particulars}</td>
                        <td className="tabular-nums px-3 py-2 text-right font-bold text-[#16804A]">
                          {formatINR(r.amount)}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              r.alreadyExists
                                ? 'bg-slate-200 text-slate-600'
                                : 'bg-emerald-100 text-[#16804A]'
                            }`}
                          >
                            {r.alreadyExists ? 'EXISTS' : 'NEW'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {annotatedSales.length > 0 ? (
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#173B78]">
                  Sales / Billed Rows — Debit ({annotatedSales.length} found, {newSalesCount} not yet in app)
                </h4>
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={importMissingDebits}
                    onChange={(e) => setImportMissingDebits(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#173B78]"
                  />
                  <span>Add missing Sales entries as Bills</span>
                </label>
              </div>
              <div className="max-h-48 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-500">
                    <tr className="border-b border-slate-200">
                      <th className="px-3 py-2 font-bold">Date</th>
                      <th className="px-3 py-2 font-bold">Vch No.</th>
                      <th className="px-3 py-2 font-bold">Particulars</th>
                      <th className="px-3 py-2 text-right font-bold">Debit (₹)</th>
                      <th className="px-3 py-2 text-center font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {annotatedSales.map((r, idx) => {
                      const { totals } = computeRowAmounts(r.amount);
                      return (
                        <tr key={`${r.voucherNo}-${idx}`}>
                          <td className="px-3 py-2 whitespace-nowrap">{r.date}</td>
                          <td className="px-3 py-2 font-mono font-bold text-[#173B78]">
                            {r.voucherNo || '—'}
                          </td>
                          <td className="px-3 py-2 text-slate-700">{r.particulars}</td>
                          <td className="tabular-nums px-3 py-2 text-right font-bold">
                            {formatINR(totals.grandTotal)}
                          </td>
                          <td className="px-3 py-2 text-center">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                r.alreadyExists
                                  ? 'bg-slate-200 text-slate-600'
                                  : 'bg-[#EBF0F8] text-[#173B78]'
                              }`}
                            >
                              {r.alreadyExists ? 'IN LEDGER' : 'NEW BILL'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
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
            onClick={handleConfirm}
            className="rounded-xl bg-[#16804A] px-5 py-2 text-xs font-bold text-white hover:bg-[#11653a]"
          >
            Post to Client Ledger
          </button>
        </div>
      </div>
    </div>
  );
}
