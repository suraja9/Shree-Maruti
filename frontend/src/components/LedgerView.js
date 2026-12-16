'use client';

import { Fragment, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { useWebApp } from '@/context/WebAppContext';
import { computeClientLedgers } from '@/lib/analytics';
import {
  formatDateDDMMYYYY,
  fromInputDateValue,
  toInputDateValue,
} from '@/lib/date';
import {
  downloadSampleTallyExcel,
  parseTallyLedgerWorkbook,
} from '@/lib/excelImport';
import { formatINR } from '@/lib/money';
import { Icon } from './Icons';
import { LedgerTallyImportModal } from './LedgerTallyImportModal';

const PAYMENT_MODES = ['UPI', 'BANK TRANSFER', 'CASH', 'CHEQUE', 'NEFT / RTGS'];

export function LedgerView({ onOpenInvoice }) {
  const {
    customers,
    invoices,
    ledgerPayments,
    saveInvoice,
    addLedgerPayment,
    deleteLedgerPayment,
    settings,
  } = useWebApp();
  const tallyInputRef = useRef(null);

  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('ALL'); // 'ALL' | 'DUE' | 'SETTLED'
  const [expandedId, setExpandedId] = useState(null);
  const [entryFilterByParty, setEntryFilterByParty] = useState({});

  // Payment entry modal state
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payCustomerId, setPayCustomerId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => formatDateDDMMYYYY(new Date()));
  const [payMode, setPayMode] = useState('UPI');
  const [payReference, setPayReference] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payError, setPayError] = useState('');

  // Confirm delete payment modal state
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState(null);

  // Tally ledger Excel import state
  const [tallyImportState, setTallyImportState] = useState(null);
  const [tallyBanner, setTallyBanner] = useState(null); // { type: 'success'|'error', text }

  const ledger = useMemo(
    () => computeClientLedgers(customers, invoices, ledgerPayments),
    [customers, invoices, ledgerPayments]
  );

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ledger.accounts.filter((acc) => {
      if (filterMode === 'DUE' && acc.balancePaise <= 0) return false;
      if (filterMode === 'SETTLED' && acc.balancePaise > 0) return false;
      if (!q) return true;
      return (
        acc.customerName.toLowerCase().includes(q) ||
        (acc.gstin || '').toLowerCase().includes(q) ||
        (acc.placeOfSupply || '').toLowerCase().includes(q)
      );
    });
  }, [ledger.accounts, search, filterMode]);

  const toggleExpand = (customerId) => {
    setExpandedId((prev) => (prev === customerId ? null : customerId));
  };

  const openRecordPayment = (account) => {
    const target =
      account ||
      ledger.accounts.find((a) => a.customerId === expandedId) ||
      ledger.accounts[0];
    setPayCustomerId(target?.customerId || '');
    setPayAmount(
      target && target.balancePaise > 0 ? target.balance.toFixed(2) : ''
    );
    setPayDate(formatDateDDMMYYYY(new Date()));
    setPayMode('UPI');
    setPayReference('');
    setPayNote('');
    setPayError('');
    setPayModalOpen(true);
  };

  const handleSavePayment = (e) => {
    e.preventDefault();
    const targetAcc = ledger.accounts.find((a) => a.customerId === payCustomerId);
    if (!targetAcc) {
      setPayError('Please select a client party.');
      return;
    }
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError('Enter a valid amount greater than ₹0.');
      return;
    }
    if (!payDate.trim()) {
      setPayError('Please choose a payment date.');
      return;
    }
    try {
      addLedgerPayment({
        customerId: targetAcc.customerId,
        customerName: targetAcc.customerName,
        date: payDate.trim(),
        amount: amt,
        mode: payMode,
        reference: payReference,
        note: payNote,
      });
      setExpandedId(targetAcc.customerId);
      setPayModalOpen(false);
    } catch (err) {
      setPayError(err.message || 'Could not record payment.');
    }
  };

  const handleTallyFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setTallyBanner(null);
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
      const parsed = parseTallyLedgerWorkbook(workbook);
      setTallyImportState({ parsed, fileName: file.name });
    } catch (err) {
      setTallyBanner({
        type: 'error',
        text: err.message || 'Could not read the Tally Excel file.',
      });
    }
  };

  const handleApplyTallyToLedger = ({
    customerId: targetCustId,
    customerName: targetCustName,
    invoices: invList,
    receipts,
  }) => {
    try {
      for (const invPayload of invList) {
        saveInvoice(invPayload);
      }
      for (const recPayload of receipts) {
        addLedgerPayment(recPayload);
      }
      setExpandedId(targetCustId);
      setTallyImportState(null);
      setTallyBanner({
        type: 'success',
        text: `Updated ${targetCustName} ledger: added ${invList.length} bill(s) and ${receipts.length} payment receipt(s).`,
      });
    } catch (err) {
      setTallyBanner({
        type: 'error',
        text: err.message || 'Failed to import Tally entries into ledger.',
      });
      setTallyImportState(null);
    }
  };

  const handleExportCsv = (acc) => {
    if (!acc) return;
    const header = [
      'Date',
      'Type',
      'Reference / Invoice No',
      'Particulars',
      'Debit (Billed)',
      'Credit (Paid)',
      'Running Balance',
    ];
    const rows = acc.entries.map((e) => [
      e.date,
      e.entryType,
      `"${String(e.reference || '').replace(/"/g, '""')}"`,
      `"${String(e.particulars || '').replace(/"/g, '""')}"`,
      e.debit ? e.debit.toFixed(2) : '0.00',
      e.credit ? e.credit.toFixed(2) : '0.00',
      e.runningBalance.toFixed(2),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ledger_${acc.customerName.replace(/[^a-z0-9]/gi, '_')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintStatement = (acc) => {
    if (!acc) return;
    const rowsHtml = acc.entries
      .map(
        (e) => `
      <tr>
        <td style="padding:7px 8px;border-bottom:1px solid #e2e8f0">${e.date}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #e2e8f0">${e.entryType}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #e2e8f0"><strong>${e.reference}</strong></td>
        <td style="padding:7px 8px;border-bottom:1px solid #e2e8f0">${e.particulars}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:right">${e.debit ? formatINR(e.debit) : '—'}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:right">${e.credit ? formatINR(e.credit) : '—'}</td>
        <td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:right"><strong>${formatINR(Math.abs(e.runningBalance))} ${e.runningBalancePaise < 0 ? 'Cr' : 'Dr'}</strong></td>
      </tr>`
      )
      .join('');
    const win = window.open('', '_blank', 'width=960,height=1000');
    if (!win) return;
    win.document.write(`<html><body style="font-family:Arial;padding:28px;color:#1E293B">
      <h2 style="color:#173B78;margin:0 0 6px">${settings.company.businessName} — Party Ledger Statement</h2>
      <p style="font-size:13px;margin:0 0 14px"><strong>Party:</strong> ${acc.customerName} ${acc.gstin ? `(GSTIN: ${acc.gstin})` : ''}</p>
      <div style="font-size:12px;background:#f8fafc;padding:12px;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:16px">
        <strong>Total Billed (Dr):</strong> ${formatINR(acc.totalBilled)} &nbsp;&nbsp;|&nbsp;&nbsp;
        <strong>Total Received (Cr):</strong> ${formatINR(acc.totalPaid)} &nbsp;&nbsp;|&nbsp;&nbsp;
        <strong>Closing Balance:</strong> ${formatINR(Math.abs(acc.balance))} ${acc.balancePaise < 0 ? 'Cr' : 'Dr'}
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:12px">
        <thead><tr style="background:#173B78;color:#fff">
          <th style="padding:8px;text-align:left">Date</th>
          <th style="padding:8px;text-align:left">Type</th>
          <th style="padding:8px;text-align:left">Ref / Inv No</th>
          <th style="padding:8px;text-align:left">Particulars</th>
          <th style="padding:8px;text-align:right">Debit (Billed)</th>
          <th style="padding:8px;text-align:right">Credit (Paid)</th>
          <th style="padding:8px;text-align:right">Balance</th>
        </tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table></body></html>`);
    win.document.close();
    setTimeout(() => win.print(), 250);
  };

  const renderBalanceBadge = (acc) => (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${
        acc.balancePaise > 0
          ? 'bg-red-100 text-[#D7192D]'
          : acc.balancePaise < 0
            ? 'bg-[#EBF0F8] text-[#173B78]'
            : 'bg-emerald-100 text-[#16804A]'
      }`}
    >
      {acc.balancePaise > 0 ? 'DUE' : acc.balancePaise < 0 ? 'ADVANCE' : 'SETTLED'}
    </span>
  );

  return (
    <div className="space-y-6">
      {/* HERO BANNER */}
      <div className="relative overflow-hidden rounded-2xl bg-[#173B78] p-6 text-white shadow-md">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/5" />

        <div className="relative flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-slate-200">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D7192D]" />
              Party Accounts &amp; Payments
            </div>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight">
              Client Ledger
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Click any party row below to expand bills &amp; payments inline, or import a Tally ledger.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <input
              ref={tallyInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleTallyFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={downloadSampleTallyExcel}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/25 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
            >
              <span>Sample Tally</span>
            </button>
            <button
              type="button"
              onClick={() => tallyInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/30 bg-white/15 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/25"
            >
              <span>Import Tally Excel</span>
            </button>
            <button
              type="button"
              onClick={() => openRecordPayment(null)}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#173B78] shadow-sm transition hover:bg-slate-100"
            >
              <span className="text-sm font-extrabold text-[#16804A]">+</span>
              <span>Record Party Payment</span>
            </button>
          </div>
        </div>
      </div>

      {tallyBanner ? (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold ${
            tallyBanner.type === 'error'
              ? 'border-red-200 bg-red-50 text-[#D7192D]'
              : 'border-emerald-200 bg-emerald-50 text-[#16804A]'
          }`}
        >
          <span>{tallyBanner.text}</span>
          <button
            type="button"
            onClick={() => setTallyBanner(null)}
            className="text-xs font-bold opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      ) : null}

      {/* 4-CARD KPI GRID */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="h-1 bg-[#173B78]" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">Total Client Billing</p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF0F8] text-[#173B78]">
                <Icon name="rupee" className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-nums mt-3 text-2xl font-extrabold text-slate-900">
              {formatINR(ledger.summary.totalBilled)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Auto-added from all active bills
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="h-1 bg-[#16804A]" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">Total Received</p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-[#16804A]">
                <Icon name="check" className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-nums mt-3 text-2xl font-extrabold text-[#16804A]">
              {formatINR(ledger.summary.totalPaid)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Manual party payments recorded
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="h-1 bg-[#D7192D]" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">Net Balance Due</p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCEBEE] text-[#D7192D]">
                <Icon name="alert" className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-nums mt-3 text-2xl font-extrabold text-[#D7192D]">
              {formatINR(ledger.summary.totalOutstanding)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Pending receivable across parties
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="h-1 bg-[#173B78]" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">Parties with Dues</p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF0F8] text-[#173B78]">
                <Icon name="customers" className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-nums mt-3 text-2xl font-extrabold text-slate-900">
              {ledger.summary.partiesWithDue}{' '}
              <span className="text-sm font-semibold text-slate-400">
                / {ledger.summary.totalParties}
              </span>
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Click any party to expand dropdown
            </p>
          </div>
        </div>
      </div>

      {/* SEARCH & FILTER BAR */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
            <Icon name="search" className="h-4 w-4" />
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client name, GSTIN or city..."
            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-[#173B78] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'ALL', label: `All Parties (${ledger.accounts.length})` },
            { key: 'DUE', label: `Has Due (${ledger.summary.partiesWithDue})` },
            {
              key: 'SETTLED',
              label: `Settled (${Math.max(
                0,
                ledger.accounts.length - ledger.summary.partiesWithDue
              )})`,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterMode(tab.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filterMode === tab.key
                  ? 'bg-[#173B78] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* EXPANDABLE CLIENT LEDGER LIST */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <th className="w-10 px-4 py-3.5" />
                <th className="px-4 py-3.5 font-bold">Client / Party</th>
                <th className="px-4 py-3.5 font-bold">Activity</th>
                <th className="px-4 py-3.5 text-right font-bold">Total Billed (₹)</th>
                <th className="px-4 py-3.5 text-right font-bold">Total Paid (₹)</th>
                <th className="px-4 py-3.5 text-right font-bold">Balance (₹)</th>
                <th className="px-4 py-3.5 text-center font-bold">Status</th>
                <th className="px-4 py-3.5 text-right font-bold">Quick Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-500">
                    No matching client ledger accounts found.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
                  const isOpen = expandedId === acc.customerId;
                  const activeEntryType = entryFilterByParty[acc.customerId] || 'ALL';
                  const visibleEntries = acc.entries.filter((entry) =>
                    activeEntryType === 'ALL' ? true : entry.entryType === activeEntryType
                  );

                  return (
                    <Fragment key={acc.customerId}>
                      <tr
                        onClick={() => toggleExpand(acc.customerId)}
                        className={`cursor-pointer transition ${
                          isOpen
                            ? 'bg-[#EBF0F8]/70'
                            : 'hover:bg-slate-50/90'
                        }`}
                      >
                        <td className="px-4 py-4 text-center">
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold transition-transform ${
                              isOpen
                                ? 'rotate-180 bg-[#173B78] text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            ▾
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-bold text-slate-900">{acc.customerName}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {acc.gstin || 'Unregistered'}
                            {acc.placeOfSupply ? ` • ${acc.placeOfSupply}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-slate-600">
                          <p className="font-medium">
                            {acc.invoiceCount} bill{acc.invoiceCount === 1 ? '' : 's'} •{' '}
                            {acc.paymentCount} payment{acc.paymentCount === 1 ? '' : 's'}
                          </p>
                          {acc.lastActivityDate ? (
                            <p className="text-[10px] text-slate-400">
                              Last: {acc.lastActivityDate}
                            </p>
                          ) : null}
                        </td>
                        <td className="tabular-nums px-4 py-4 text-right font-semibold text-slate-800 whitespace-nowrap">
                          {formatINR(acc.totalBilled)}
                        </td>
                        <td className="tabular-nums px-4 py-4 text-right font-semibold text-[#16804A] whitespace-nowrap">
                          {formatINR(acc.totalPaid)}
                        </td>
                        <td
                          className={`tabular-nums px-4 py-4 text-right font-extrabold whitespace-nowrap ${
                            acc.balancePaise > 0 ? 'text-[#D7192D]' : 'text-[#16804A]'
                          }`}
                        >
                          {formatINR(Math.abs(acc.balance))}
                        </td>
                        <td className="px-4 py-4 text-center">
                          {renderBalanceBadge(acc)}
                        </td>
                        <td
                          className="px-4 py-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openRecordPayment(acc)}
                            className="rounded-lg bg-emerald-50 px-3 py-1.5 font-semibold text-[#16804A] transition hover:bg-emerald-100"
                          >
                            + Add Payment
                          </button>
                        </td>
                      </tr>

                      {/* INLINE DROPDOWN STATEMENT */}
                      {isOpen ? (
                        <tr className="bg-slate-50/75">
                          <td colSpan={8} className="p-0">
                            <div className="border-l-4 border-[#173B78] bg-slate-50/90 px-6 py-5">
                              {/* DROPDOWN TOOLBAR */}
                              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#173B78]">
                                    Ledger Statement
                                  </span>
                                  <div className="flex gap-1 rounded-full bg-white p-1 border border-slate-200">
                                    {[
                                      { key: 'ALL', label: `All (${acc.entries.length})` },
                                      { key: 'BILL', label: `Bills (${acc.invoiceCount})` },
                                      {
                                        key: 'PAYMENT',
                                        label: `Payments (${acc.paymentCount})`,
                                      },
                                    ].map((t) => (
                                      <button
                                        key={t.key}
                                        type="button"
                                        onClick={() =>
                                          setEntryFilterByParty((prev) => ({
                                            ...prev,
                                            [acc.customerId]: t.key,
                                          }))
                                        }
                                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                                          activeEntryType === t.key
                                            ? 'bg-[#173B78] text-white'
                                            : 'text-slate-600 hover:bg-slate-100'
                                        }`}
                                      >
                                        {t.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <div className="flex shrink-0 flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openRecordPayment(acc)}
                                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#16804A] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#11653a]"
                                  >
                                    <span>+ Record Payment</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handlePrintStatement(acc)}
                                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#173B78] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#102A56]"
                                  >
                                    <Icon name="printer" className="h-3 w-3" />
                                    <span>Print</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleExportCsv(acc)}
                                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                                  >
                                    <Icon name="download" className="h-3 w-3" />
                                    <span>CSV</span>
                                  </button>
                                </div>
                              </div>

                              {/* STATEMENT ENTRIES SUB-TABLE */}
                              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                                <table className="w-full text-left text-xs">
                                  <thead>
                                    <tr className="border-b border-slate-200 bg-slate-100/80 text-[11px] text-slate-500">
                                      <th className="px-4 py-2.5 font-bold">Date</th>
                                      <th className="px-4 py-2.5 font-bold">Type</th>
                                      <th className="px-4 py-2.5 font-bold">Ref / Invoice No</th>
                                      <th className="px-4 py-2.5 font-bold">Particulars</th>
                                      <th className="px-4 py-2.5 text-right font-bold">
                                        Debit (Billed ₹)
                                      </th>
                                      <th className="px-4 py-2.5 text-right font-bold">
                                        Credit (Paid ₹)
                                      </th>
                                      <th className="px-4 py-2.5 text-right font-bold">
                                        Balance (₹)
                                      </th>
                                      <th className="px-4 py-2.5 text-right font-bold">Action</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {visibleEntries.length === 0 ? (
                                      <tr>
                                        <td
                                          colSpan={8}
                                          className="px-4 py-6 text-center text-slate-500"
                                        >
                                          No ledger entries in this category yet. Bills
                                          created for this party auto-appear here.
                                        </td>
                                      </tr>
                                    ) : (
                                      visibleEntries.map((entry) => (
                                        <tr key={entry.id} className="hover:bg-slate-50">
                                          <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">
                                            {entry.date}
                                          </td>
                                          <td className="px-4 py-2.5 whitespace-nowrap">
                                            <span
                                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                                entry.entryType === 'BILL'
                                                  ? 'bg-[#EBF0F8] text-[#173B78]'
                                                  : 'bg-emerald-100 text-[#16804A]'
                                              }`}
                                            >
                                              {entry.entryType}
                                            </span>
                                          </td>
                                          <td className="px-4 py-2.5 font-mono font-bold text-[#173B78] whitespace-nowrap">
                                            {entry.entryType === 'BILL' && onOpenInvoice ? (
                                              <button
                                                type="button"
                                                onClick={() => onOpenInvoice(entry.invoiceId)}
                                                className="hover:underline"
                                              >
                                                {entry.reference}
                                              </button>
                                            ) : (
                                              entry.reference
                                            )}
                                          </td>
                                          <td className="px-4 py-2.5 text-slate-700">
                                            {entry.particulars}
                                          </td>
                                          <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-slate-900 whitespace-nowrap">
                                            {entry.debit > 0 ? formatINR(entry.debit) : '—'}
                                          </td>
                                          <td className="tabular-nums px-4 py-2.5 text-right font-semibold text-[#16804A] whitespace-nowrap">
                                            {entry.credit > 0 ? formatINR(entry.credit) : '—'}
                                          </td>
                                          <td
                                            className={`tabular-nums px-4 py-2.5 text-right font-bold whitespace-nowrap ${
                                              entry.runningBalancePaise > 0
                                                ? 'text-[#D7192D]'
                                                : 'text-[#16804A]'
                                            }`}
                                          >
                                            {formatINR(Math.abs(entry.runningBalance))}{' '}
                                            <span className="text-[10px] font-semibold">
                                              {entry.runningBalancePaise < 0 ? 'Cr' : 'Dr'}
                                            </span>
                                          </td>
                                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                                            {entry.entryType === 'BILL' && onOpenInvoice ? (
                                              <button
                                                type="button"
                                                onClick={() => onOpenInvoice(entry.invoiceId)}
                                                className="rounded-md bg-[#EBF0F8] px-2.5 py-1 text-[11px] font-semibold text-[#173B78] hover:bg-[#dce5f4]"
                                              >
                                                View Bill
                                              </button>
                                            ) : (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setConfirmDeleteEntry({
                                                    ...entry,
                                                    customerName: acc.customerName,
                                                  })
                                                }
                                                className="rounded-md bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-[#D7192D] hover:bg-red-100"
                                              >
                                                Remove
                                              </button>
                                            )}
                                          </td>
                                        </tr>
                                      ))
                                    )}
                                  </tbody>
                                  {acc.entries.length > 0 ? (
                                    <tfoot>
                                      <tr className="border-t border-slate-200 bg-slate-50 font-bold text-slate-900">
                                        <td
                                          colSpan={4}
                                          className="px-4 py-2.5 text-[11px] uppercase tracking-wide text-slate-600"
                                        >
                                          Closing Summary
                                        </td>
                                        <td className="tabular-nums px-4 py-2.5 text-right text-[#173B78] whitespace-nowrap">
                                          {formatINR(acc.totalBilled)}
                                        </td>
                                        <td className="tabular-nums px-4 py-2.5 text-right text-[#16804A] whitespace-nowrap">
                                          {formatINR(acc.totalPaid)}
                                        </td>
                                        <td
                                          className={`tabular-nums px-4 py-2.5 text-right whitespace-nowrap ${
                                            acc.balancePaise > 0
                                              ? 'text-[#D7192D]'
                                              : 'text-[#16804A]'
                                          }`}
                                        >
                                          {formatINR(Math.abs(acc.balance))}{' '}
                                          {acc.balancePaise < 0 ? 'Cr' : 'Dr'}
                                        </td>
                                        <td />
                                      </tr>
                                    </tfoot>
                                  ) : null}
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* RECORD PAYMENT MODAL */}
      {payModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setPayModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#173B78]">
                  Record Party Payment
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Manually credit a payment received from a client.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {payError ? (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#D7192D]">
                {payError}
              </div>
            ) : null}

            <form onSubmit={handleSavePayment} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Client / Party *
                </label>
                <select
                  value={payCustomerId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setPayCustomerId(nextId);
                    const acc = ledger.accounts.find((a) => a.customerId === nextId);
                    if (acc && acc.balancePaise > 0) {
                      setPayAmount(acc.balance.toFixed(2));
                    }
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-[#173B78] focus:bg-white"
                >
                  {ledger.accounts.map((acc) => (
                    <option key={acc.customerId} value={acc.customerId}>
                      {acc.customerName} (Due: {formatINR(acc.balance)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Amount Received (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="e.g. 4897.00"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-[#173B78] focus:bg-white"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    value={payDate ? toInputDateValue(payDate) : ''}
                    onChange={(e) =>
                      setPayDate(
                        e.target.value ? fromInputDateValue(e.target.value) : ''
                      )
                    }
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-[#173B78] focus:bg-white"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Payment Mode
                  </label>
                  <select
                    value={payMode}
                    onChange={(e) => setPayMode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-[#173B78] focus:bg-white"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Ref / UTR / Cheque No
                  </label>
                  <input
                    type="text"
                    value={payReference}
                    onChange={(e) => setPayReference(e.target.value)}
                    placeholder="e.g. UPI/884120"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#173B78] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Notes / Remarks
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="e.g. Part payment / Against CR/BEL/0047"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-[#173B78] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPayModalOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#16804A] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#11653a]"
                >
                  Save Payment Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* CONFIRM DELETE PAYMENT MODAL */}
      {confirmDeleteEntry ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmDeleteEntry(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900">
              Remove Payment Entry?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Remove payment of{' '}
              <strong>{formatINR(confirmDeleteEntry.credit)}</strong> dated{' '}
              <strong>{confirmDeleteEntry.date}</strong> from{' '}
              <strong>{confirmDeleteEntry.customerName}</strong>?
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteEntry(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteLedgerPayment(confirmDeleteEntry.paymentId);
                  setConfirmDeleteEntry(null);
                }}
                className="rounded-xl bg-[#D7192D] px-4 py-2 text-xs font-bold text-white hover:bg-[#b51424]"
              >
                Yes, Remove
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {tallyImportState ? (
        <LedgerTallyImportModal
          parsed={tallyImportState.parsed}
          fileName={tallyImportState.fileName}
          customers={customers}
          invoices={invoices}
          ledgerPayments={ledgerPayments}
          initialCustomerId={expandedId || ''}
          defaultTaxConfig={{
            taxMode: settings.invoice.defaultTaxMode || 'CGST_SGST',
            cgstRate: Number(settings.invoice.defaultCgstRate ?? 9),
            sgstRate: Number(settings.invoice.defaultSgstRate ?? 9),
            igstRate: Number(settings.invoice.defaultIgstRate ?? 18),
            defaultHsnSac: settings.invoice.defaultHsnSac || '996812',
          }}
          onClose={() => setTallyImportState(null)}
          onImportToLedger={handleApplyTallyToLedger}
        />
      ) : null}
    </div>
  );
}
