'use client';

import { useMemo, useState } from 'react';
import { useWebApp } from '@/context/WebAppContext';
import { getV1ReceiptPdfUrl } from '@/lib/api';
import { formatDateDDMMYYYY, fromInputDateValue, toInputDateValue } from '@/lib/date';
import { formatINR, numberToIndianWords } from '@/lib/money';
import { openPrintableReceipt } from '@/lib/receiptHtml';
import { Icon } from './Icons';
import { MoneyReceiptDocument } from './MoneyReceiptDocument';
import {
  SendMoneyReceiptEmailModal,
  SendMoneyReceiptWhatsAppModal,
} from './SendMoneyReceiptEmailModal';

const PAYMENT_MODES = [
  { value: 'UPI', label: 'UPI' },
  { value: 'CASH', label: 'Cash' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'OTHER', label: 'Other' },
];

const MODE_LABELS = {
  UPI: 'UPI',
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
};

export function MoneyReceiptsView() {
  const {
    receipts,
    customers,
    settings,
    backendStatus,
    saveReceipt,
    deleteReceipt,
    sendReceiptEmail,
    getNextReceiptNumber,
  } = useWebApp();

  const [mode, setMode] = useState('LIST'); // 'LIST' | 'FORM' | 'DETAIL'
  const [selectedId, setSelectedId] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('ALL');

  const todayStr = formatDateDDMMYYYY(new Date());
  const [receiptNumber, setReceiptNumber] = useState('');
  const [receiptDate, setReceiptDate] = useState(todayStr);
  const [customerId, setCustomerId] = useState('');
  const [receivedFrom, setReceivedFrom] = useState('');
  const [amount, setAmount] = useState('');
  const [amountInWords, setAmountInWords] = useState('');
  const [wordsManual, setWordsManual] = useState(false);
  const [towards, setTowards] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [referenceNo, setReferenceNo] = useState('');
  const [copyLabel, setCopyLabel] = useState(
    settings.receipt?.copyLabel || 'CUSTOMER COPY'
  );
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [formError, setFormError] = useState('');

  const [emailModalReceipt, setEmailModalReceipt] = useState(null);
  const [whatsAppReceipt, setWhatsAppReceipt] = useState(null);
  const [pendingSaveForEmail, setPendingSaveForEmail] = useState(null);
  const [savedBanner, setSavedBanner] = useState('');

  const selectedReceipt = useMemo(
    () => receipts.find((r) => r.id === selectedId) || null,
    [receipts, selectedId]
  );

  const filteredReceipts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return receipts.filter((r) => {
      if (modeFilter !== 'ALL' && r.paymentMode !== modeFilter) return false;
      if (!q) return true;
      return (
        String(r.receiptNumber || '').toLowerCase().includes(q) ||
        String(r.receivedFrom || '').toLowerCase().includes(q) ||
        String(r.towards || '').toLowerCase().includes(q) ||
        String(r.referenceNo || '').toLowerCase().includes(q)
      );
    });
  }, [receipts, search, modeFilter]);

  const totalCollected = useMemo(
    () => receipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
    [receipts]
  );

  const openCreateForm = () => {
    setEditingId(null);
    setReceiptNumber(getNextReceiptNumber());
    setReceiptDate(formatDateDDMMYYYY(new Date()));
    setCustomerId('');
    setReceivedFrom('');
    setAmount('');
    setAmountInWords('');
    setWordsManual(false);
    setTowards('');
    setPaymentMode('UPI');
    setReferenceNo('');
    setCopyLabel(settings.receipt?.copyLabel || 'CUSTOMER COPY');
    setCustomerEmail('');
    setCustomerPhone('');
    setFormError('');
    setPendingSaveForEmail(null);
    setMode('FORM');
  };

  const openEditForm = (rcpt) => {
    setEditingId(rcpt.id);
    setReceiptNumber(rcpt.receiptNumber || '');
    setReceiptDate(rcpt.receiptDate || todayStr);
    setCustomerId(rcpt.customerId || '');
    setReceivedFrom(rcpt.receivedFrom || '');
    setAmount(String(rcpt.amount ?? ''));
    setAmountInWords(rcpt.amountInWords || numberToIndianWords(rcpt.amount || 0));
    setWordsManual(false);
    setTowards(rcpt.towards || '');
    setPaymentMode(rcpt.paymentMode || 'UPI');
    setReferenceNo(rcpt.referenceNo || '');
    setCopyLabel(rcpt.copyLabel || settings.receipt?.copyLabel || 'CUSTOMER COPY');
    setCustomerEmail(rcpt.customerEmail || '');
    setCustomerPhone(rcpt.customerPhone || '');
    setFormError('');
    setPendingSaveForEmail(null);
    setMode('FORM');
  };

  const handleSelectCustomer = (cid) => {
    setCustomerId(cid);
    const cust = customers.find((c) => c.id === cid);
    if (!cust) return;
    setReceivedFrom(cust.companyName || '');
    if (cust.email) setCustomerEmail(cust.email);
    if (cust.phone) setCustomerPhone(cust.phone);
  };

  const handleAmountChange = (val) => {
    setAmount(val);
    if (!wordsManual) {
      const num = Number(val);
      setAmountInWords(Number.isFinite(num) && num > 0 ? numberToIndianWords(num) : '');
    }
  };

  const buildPayload = () => ({
    receiptNumber: receiptNumber.trim() || getNextReceiptNumber(),
    receiptDate: receiptDate.trim() || todayStr,
    customerId: customerId || null,
    receivedFrom: receivedFrom.trim(),
    amount: Number(amount) || 0,
    amountInWords:
      amountInWords.trim() ||
      (Number(amount) > 0 ? numberToIndianWords(Number(amount)) : ''),
    towards: towards.trim(),
    paymentMode,
    referenceNo: referenceNo.trim(),
    copyLabel: copyLabel.trim() || 'CUSTOMER COPY',
    customerEmail: customerEmail.trim(),
    customerPhone: customerPhone.trim(),
  });

  const handleSaveReceipt = (afterAction = null) => {
    setFormError('');
    try {
      const payload = buildPayload();
      const saved =
        pendingSaveForEmail || saveReceipt(payload, editingId || null);

      if (afterAction === 'EMAIL') {
        setPendingSaveForEmail(saved);
        setEmailModalReceipt(saved);
        return;
      }

      setSelectedId(saved.id);
      setMode('DETAIL');
      setSavedBanner(`Money Receipt #${saved.receiptNumber} saved to database.`);
      setTimeout(() => setSavedBanner(''), 3500);

      if (afterAction === 'WHATSAPP') {
        setWhatsAppReceipt(saved);
      }
    } catch (err) {
      setFormError(err?.message || 'Unable to save money receipt.');
    }
  };

  const handleDownloadServerPdf = async (rcpt) => {
    if (backendStatus.state === 'connected' && rcpt?.id) {
      try {
        const res = await fetch(
          getV1ReceiptPdfUrl(settings.apiConfig?.baseUrl, rcpt.id)
        );
        if (res.ok) {
          const blob = await res.blob();
          const objUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = objUrl;
          a.download = `Money_Receipt_${String(rcpt.receiptNumber || 'Receipt').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(objUrl);
          return;
        }
      } catch {
        // Fallback to print dialog
      }
    }
    openPrintableReceipt(rcpt, settings);
  };

  if (mode === 'FORM') {
    const previewData = buildPayload();
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
          <div>
            <h2 className="text-base font-extrabold text-[#173B78]">
              {editingId ? `Edit Money Receipt #${receiptNumber}` : 'New Money Receipt'}
            </h2>
            <p className="text-xs text-slate-500">
              Fill payment details below — the template preview updates live and saves directly to your database.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMode(selectedId ? 'DETAIL' : 'LIST')}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← Back
          </button>
        </div>

        {formError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-[#D7192D]">
            {formError}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Entry Form */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-5">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Receipt No. (Seq)
                </label>
                <input
                  type="text"
                  value={receiptNumber}
                  onChange={(e) => setReceiptNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-bold text-[#173B78]"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Date
                </label>
                <input
                  type="date"
                  value={toInputDateValue(receiptDate)}
                  onChange={(e) => setReceiptDate(fromInputDateValue(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="mb-1 block font-bold text-slate-700">
                Select Saved Customer (Optional)
              </label>
              <select
                value={customerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              >
                <option value="">-- Type party name manually or select saved --</option>
                {customers
                  .filter((c) => c.isActive !== false)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.companyName}
                    </option>
                  ))}
              </select>
            </div>

            <div className="text-xs">
              <label className="mb-1 block font-bold text-slate-700">
                Received With Thanks From <span className="text-[#D7192D]">*</span>
              </label>
              <input
                type="text"
                value={receivedFrom}
                onChange={(e) => setReceivedFrom(e.target.value)}
                placeholder="e.g. SMEC (INDIA) PVT. LTD."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Amount (₹) <span className="text-[#D7192D]">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={amount}
                  onChange={(e) => handleAmountChange(e.target.value)}
                  placeholder="3065.00"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Copy Label
                </label>
                <input
                  type="text"
                  value={copyLabel}
                  onChange={(e) => setCopyLabel(e.target.value)}
                  placeholder="CUSTOMER COPY"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </div>
            </div>

            <div className="text-xs">
              <div className="mb-1 flex items-center justify-between">
                <label className="font-bold text-slate-700">
                  Sum of Rupees (in Words)
                </label>
                {wordsManual ? (
                  <button
                    type="button"
                    onClick={() => {
                      setWordsManual(false);
                      const num = Number(amount);
                      setAmountInWords(
                        Number.isFinite(num) && num > 0 ? numberToIndianWords(num) : ''
                      );
                    }}
                    className="text-[11px] font-semibold text-[#173B78] hover:underline"
                  >
                    Auto-fill words
                  </button>
                ) : null}
              </div>
              <input
                type="text"
                value={amountInWords}
                onChange={(e) => {
                  setWordsManual(true);
                  setAmountInWords(e.target.value);
                }}
                placeholder="Auto-filled from amount"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>

            <div className="text-xs">
              <label className="mb-1 block font-bold text-slate-700">
                Towards / Particulars
              </label>
              <input
                type="text"
                value={towards}
                onChange={(e) => setTowards(e.target.value)}
                placeholder="e.g. Courier Bill for the month of Nov'26"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Payment Mode
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Transaction / Reference No.
                </label>
                <input
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="UTR / Cheque / Ref No."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Party Email (for Mail)
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="party@company.com"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  Party Phone (for WhatsApp)
                </label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="98640XXXXX"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => handleSaveReceipt(null)}
                className="flex-1 whitespace-nowrap rounded-xl bg-[#173B78] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#102A56]"
              >
                {editingId ? 'Update Receipt' : 'Save Receipt'}
              </button>
              <button
                type="button"
                onClick={() => handleSaveReceipt('EMAIL')}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-900"
              >
                <Icon name="mail" className="h-3.5 w-3.5" />
                <span>Save &amp; Email PDF</span>
              </button>
              <button
                type="button"
                onClick={() => handleSaveReceipt('WHATSAPP')}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#16804A] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#11653A]"
              >
                <Icon name="whatsapp" className="h-3.5 w-3.5" />
                <span>Save &amp; WhatsApp</span>
              </button>
            </div>
          </div>

          {/* Live Receipt Template Preview */}
          <div className="xl:col-span-7">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Live Money Receipt Template Preview
              </span>
              <span className="text-xs font-semibold text-[#173B78]">
                Seq #{previewData.receiptNumber}
              </span>
            </div>
            <MoneyReceiptDocument receipt={previewData} settings={settings} />
          </div>
        </div>

        {emailModalReceipt ? (
          <SendMoneyReceiptEmailModal
            key={`form-email-${emailModalReceipt.id}`}
            isOpen={Boolean(emailModalReceipt)}
            receipt={emailModalReceipt}
            defaultRecipient={customerEmail}
            confirmLabel="Send Receipt PDF"
            onClose={() => {
              setEmailModalReceipt(null);
              if (pendingSaveForEmail) {
                setSelectedId(pendingSaveForEmail.id);
                setMode('DETAIL');
              }
            }}
            onSend={async (emailPayload) => {
              const res = await sendReceiptEmail(emailModalReceipt, emailPayload);
              const updated = res?.receipt || emailModalReceipt;
              setEmailModalReceipt(null);
              setSelectedId(updated.id);
              setMode('DETAIL');
              setSavedBanner(
                `Money Receipt #${updated.receiptNumber} emailed to ${emailPayload.to}.`
              );
              setTimeout(() => setSavedBanner(''), 4000);
            }}
          />
        ) : null}
      </div>
    );
  }

  if (mode === 'DETAIL' && selectedReceipt) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMode('LIST')}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              ← All Receipts
            </button>
            <div>
              <h2 className="text-base font-extrabold text-[#173B78]">
                Money Receipt #{selectedReceipt.receiptNumber}
              </h2>
              <p className="text-xs text-slate-500">
                {selectedReceipt.receivedFrom} • {selectedReceipt.receiptDate}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openEditForm(selectedReceipt)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => openPrintableReceipt(selectedReceipt, settings)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#173B78] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#102A56]"
            >
              <Icon name="printer" className="h-3.5 w-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadServerPdf(selectedReceipt)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#173B78] bg-white px-3.5 py-2 text-xs font-bold text-[#173B78] hover:bg-slate-50"
            >
              <Icon name="download" className="h-3.5 w-3.5" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setEmailModalReceipt(selectedReceipt)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-900"
            >
              <Icon name="mail" className="h-3.5 w-3.5" />
              <span>Email PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setWhatsAppReceipt(selectedReceipt)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#16804A] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#11653A]"
            >
              <Icon name="whatsapp" className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </button>
          </div>
        </div>

        {savedBanner ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#16804A]">
            {savedBanner}
          </div>
        ) : null}

        {selectedReceipt.lastEmailedTo ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
            <Icon name="mail" className="h-4 w-4 text-[#16804A]" />
            <span>
              Last emailed Money Receipt PDF to{' '}
              <strong>{selectedReceipt.lastEmailedTo}</strong>
              {selectedReceipt.lastEmailedAt
                ? ` on ${new Date(selectedReceipt.lastEmailedAt).toLocaleString()}`
                : ''}
            </span>
          </div>
        ) : null}

        <MoneyReceiptDocument receipt={selectedReceipt} settings={settings} />

        {emailModalReceipt ? (
          <SendMoneyReceiptEmailModal
            key={`detail-email-${emailModalReceipt.id}-${emailModalReceipt.lastEmailedAt || 'new'}`}
            isOpen={Boolean(emailModalReceipt)}
            receipt={emailModalReceipt}
            onClose={() => setEmailModalReceipt(null)}
            onSend={async (emailPayload) => {
              await sendReceiptEmail(emailModalReceipt, emailPayload);
              setEmailModalReceipt(null);
              setSavedBanner(
                `Money Receipt #${emailModalReceipt.receiptNumber} emailed to ${emailPayload.to}.`
              );
              setTimeout(() => setSavedBanner(''), 4000);
            }}
          />
        ) : null}

        {whatsAppReceipt ? (
          <SendMoneyReceiptWhatsAppModal
            key={`detail-wa-${whatsAppReceipt.id}`}
            isOpen={Boolean(whatsAppReceipt)}
            receipt={whatsAppReceipt}
            onClose={() => setWhatsAppReceipt(null)}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl bg-[#173B78] p-6 text-white shadow-md sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-slate-200">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D7192D]" />
            Money Receipt Register
          </span>
          <h2 className="mt-2 text-2xl font-bold tracking-tight">
            Money Receipts
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Auto-sequenced Urbee Associates Money Receipts — save in database, email PDF &amp; share via WhatsApp.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-[#173B78] shadow-sm hover:bg-slate-100 sm:self-auto"
        >
          <Icon name="receipt" className="h-4 w-4 text-[#D7192D]" />
          <span>New Money Receipt (#{getNextReceiptNumber()})</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Total Receipts Issued</p>
          <p className="mt-1 text-2xl font-extrabold text-[#173B78]">{receipts.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Total Receipted Amount</p>
          <p className="mt-1 text-2xl font-extrabold text-[#16804A]">
            {formatINR(totalCollected)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Next Sequence Number</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            #{getNextReceiptNumber()}
          </p>
        </div>
      </div>

      {/* Search & Mode Filter */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search receipt #, party name, towards, or transaction ref..."
          className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-[#173B78]"
        />
        <select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">All Payment Modes</option>
          {PAYMENT_MODES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      {/* Records List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {filteredReceipts.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-bold text-slate-700">No Money Receipts Found</p>
            <p className="mt-1 text-xs text-slate-500">
              Click &quot;New Money Receipt&quot; to create Receipt #{getNextReceiptNumber()} and send it via Mail or WhatsApp.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Receipt #</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Received From</th>
                  <th className="px-4 py-3">Towards</th>
                  <th className="px-4 py-3">Mode / Ref</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReceipts.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-extrabold text-[#173B78]">
                      #{r.receiptNumber}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                      {r.receiptDate}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <div>{r.receivedFrom}</div>
                      {r.lastEmailedTo ? (
                        <span className="mt-0.5 inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#16804A]">
                          Emailed: {r.lastEmailedTo}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{r.towards || '-'}</td>
                    <td className="px-4 py-3 text-slate-600">
                      <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        {MODE_LABELS[r.paymentMode] || r.paymentMode}
                      </span>
                      {r.referenceNo ? (
                        <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                          {r.referenceNo}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold text-slate-900 whitespace-nowrap">
                      {formatINR(r.amount)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(r.id);
                            setMode('DETAIL');
                          }}
                          className="rounded-lg bg-[#173B78] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#102A56]"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => setEmailModalReceipt(r)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                          title="Email PDF"
                        >
                          Mail
                        </button>
                        <button
                          type="button"
                          onClick={() => setWhatsAppReceipt(r)}
                          className="rounded-lg bg-[#16804A] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#11653A]"
                          title="Share on WhatsApp"
                        >
                          WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Delete Money Receipt #${r.receiptNumber}?`
                              )
                            ) {
                              deleteReceipt(r.id);
                            }
                          }}
                          className="rounded-lg border border-red-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-[#D7192D] hover:bg-red-50"
                        >
                          Del
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {emailModalReceipt ? (
        <SendMoneyReceiptEmailModal
          key={`list-email-${emailModalReceipt.id}-${emailModalReceipt.lastEmailedAt || 'new'}`}
          isOpen={Boolean(emailModalReceipt)}
          receipt={emailModalReceipt}
          onClose={() => setEmailModalReceipt(null)}
          onSend={async (emailPayload) => {
            await sendReceiptEmail(emailModalReceipt, emailPayload);
            setEmailModalReceipt(null);
          }}
        />
      ) : null}

      {whatsAppReceipt ? (
        <SendMoneyReceiptWhatsAppModal
          key={`list-wa-${whatsAppReceipt.id}`}
          isOpen={Boolean(whatsAppReceipt)}
          receipt={whatsAppReceipt}
          onClose={() => setWhatsAppReceipt(null)}
        />
      ) : null}
    </div>
  );
}
