'use client';

import { useState } from 'react';
import { useWebApp } from '@/context/WebAppContext';
import { getV1ReceiptPdfUrl } from '@/lib/api';
import { formatINR, numberToIndianWords } from '@/lib/money';
import { openPrintableReceipt } from '@/lib/receiptHtml';
import { Icon } from './Icons';

const MODE_LABELS = {
  UPI: 'UPI',
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
};

function buildDefaultEmailSubject(receipt) {
  return `Money Receipt No. ${receipt?.receiptNumber || ''} - Urbee Associates`;
}

function buildDefaultEmailMessage(receipt) {
  const modeLabel = MODE_LABELS[receipt?.paymentMode] || receipt?.paymentMode || 'UPI';
  const lines = [
    `Dear ${receipt?.receivedFrom || 'Customer'},`,
    '',
    `Thank you for your payment. Please find attached Money Receipt No. ${receipt?.receiptNumber || ''} dated ${receipt?.receiptDate || ''} for ${formatINR(receipt?.amount || 0)}.`,
    receipt?.towards ? `Towards: ${receipt.towards}` : null,
    `Payment Mode: ${modeLabel}${receipt?.referenceNo ? ` (Ref: ${receipt.referenceNo})` : ''}`,
    '',
    'Regards,',
    'Urbee Associates (Authorized Channel Partner of Shree Maruti Courier)',
  ].filter((x) => x !== null);
  return lines.join('\n');
}

function buildDefaultWhatsAppText(receipt) {
  const modeLabel = MODE_LABELS[receipt?.paymentMode] || receipt?.paymentMode || 'UPI';
  const words =
    String(receipt?.amountInWords || '').trim() ||
    numberToIndianWords(receipt?.amount || 0);
  const lines = [
    '*URBEE ASSOCIATES* (Shree Maruti Courier)',
    `*MONEY RECEIPT No.: ${receipt?.receiptNumber || ''}*`,
    `Date: ${receipt?.receiptDate || ''}`,
    `Received From: ${receipt?.receivedFrom || ''}`,
    `Amount: ${formatINR(receipt?.amount || 0)} (${words})`,
    receipt?.towards ? `Towards: ${receipt.towards}` : null,
    `Payment Mode: ${modeLabel}`,
    receipt?.referenceNo ? `Ref No.: ${receipt.referenceNo}` : null,
    '',
    '_Subject to realization of payment. Thank you for your business._',
  ].filter((x) => x !== null);
  return lines.join('\n');
}

function normalizeWhatsAppDigits(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function SendMoneyReceiptEmailModal({
  isOpen,
  receipt,
  defaultRecipient = '',
  confirmLabel = 'Send Receipt PDF',
  onClose,
  onSend,
}) {
  const { customers } = useWebApp();
  const matchedCustomerEmail =
    defaultRecipient ||
    receipt?.customerEmail ||
    customers.find(
      (c) =>
        (receipt?.customerId && c.id === receipt.customerId) ||
        (receipt?.receivedFrom &&
          c.companyName?.toLowerCase() === receipt.receivedFrom.toLowerCase())
    )?.email ||
    '';

  const [to, setTo] = useState(matchedCustomerEmail);
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState(() => buildDefaultEmailSubject(receipt));
  const [message, setMessage] = useState(() => buildDefaultEmailMessage(receipt));
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !receipt) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedTo = to.trim();
    if (!trimmedTo) {
      setErrorMsg('Please enter at least one recipient email address.');
      return;
    }
    setErrorMsg('');
    setSending(true);
    try {
      await onSend({
        to: trimmedTo,
        cc: cc.trim(),
        subject: subject.trim(),
        message: message.trim(),
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to send money receipt email.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF0F8] text-[#173B78]">
              <Icon name="mail" className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Email Money Receipt PDF
              </h3>
              <p className="text-xs text-slate-500">
                Receipt #{receipt.receiptNumber} • {receipt.receivedFrom} •{' '}
                <span className="font-semibold text-[#173B78]">
                  {formatINR(receipt.amount || 0)}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <span className="text-lg font-bold leading-none">×</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 px-5 py-4">
          {errorMsg ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#D7192D]">
              {errorMsg}
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Recipient Email (To) <span className="text-[#D7192D]">*</span>
            </label>
            <input
              type="text"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="party@company.com"
              disabled={sending}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#173B78]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              CC (Optional)
            </label>
            <input
              type="text"
              value={cc}
              onChange={(e) => setCc(e.target.value)}
              placeholder="accounts@company.com"
              disabled={sending}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#173B78]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              disabled={sending}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#173B78]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Message
            </label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={sending}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#173B78]"
            />
          </div>

          <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600">
            Attachment:{' '}
            <span className="font-semibold text-slate-800">
              {`Money_Receipt_${String(receipt.receiptNumber || 'Receipt').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`}
            </span>{' '}
            will be sent via{' '}
            <span className="font-semibold text-[#173B78]">urbee.associate@gmail.com</span>.
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={sending}
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#173B78] px-4 py-2 text-xs font-bold text-white hover:bg-[#102A56] disabled:opacity-60"
            >
              <Icon name="mail" className="h-3.5 w-3.5" />
              <span>{sending ? 'Sending...' : confirmLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function SendMoneyReceiptWhatsAppModal({
  isOpen,
  receipt,
  defaultPhone = '',
  onClose,
}) {
  const { customers, settings, backendStatus } = useWebApp();
  const matchedPhone =
    defaultPhone ||
    receipt?.customerPhone ||
    customers.find(
      (c) =>
        (receipt?.customerId && c.id === receipt.customerId) ||
        (receipt?.receivedFrom &&
          c.companyName?.toLowerCase() === receipt.receivedFrom.toLowerCase())
    )?.phone ||
    '';

  const [phone, setPhone] = useState(matchedPhone);
  const [message, setMessage] = useState(() => buildDefaultWhatsAppText(receipt));
  const [downloading, setDownloading] = useState(false);

  if (!isOpen || !receipt) return null;

  const handleDownloadPdf = async () => {
    if (backendStatus.state === 'connected' && receipt.id) {
      setDownloading(true);
      try {
        const url = getV1ReceiptPdfUrl(settings.apiConfig?.baseUrl, receipt.id);
        const res = await fetch(url);
        if (res.ok) {
          const blob = await res.blob();
          const objUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = objUrl;
          a.download = `Money_Receipt_${String(receipt.receiptNumber || 'Receipt').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(objUrl);
          return;
        }
      } catch {
        // Fallback to print dialog
      } finally {
        setDownloading(false);
      }
    }
    openPrintableReceipt(receipt, settings);
  };

  const handleOpenWhatsApp = () => {
    const digits = normalizeWhatsAppDigits(phone);
    const encoded = encodeURIComponent(message.trim());
    const waUrl = digits
      ? `https://wa.me/${digits}?text=${encoded}`
      : `https://api.whatsapp.com/send?text=${encoded}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#16804A]">
              <Icon name="whatsapp" className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Share Money Receipt on WhatsApp
              </h3>
              <p className="text-xs text-slate-500">
                Receipt #{receipt.receiptNumber} • {receipt.receivedFrom}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <span className="text-lg font-bold leading-none">×</span>
          </button>
        </div>

        <div className="space-y-3.5 px-5 py-4">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Party WhatsApp Number (leave blank to choose chat in WhatsApp)
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit mobile or with country code e.g. 98640XXXXX"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#16804A]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              WhatsApp Message
            </label>
            <textarea
              rows={6}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-[#16804A]"
            />
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-[11px] text-emerald-900">
            Tip: Click <strong>Download PDF</strong> first if you also want to attach the
            PDF document inside the WhatsApp chat.
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#173B78] bg-white px-4 py-2 text-xs font-bold text-[#173B78] hover:bg-slate-50"
            >
              <Icon name="download" className="h-3.5 w-3.5" />
              <span>{downloading ? 'Downloading...' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handleOpenWhatsApp}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#16804A] px-4 py-2 text-xs font-bold text-white hover:bg-[#11653A]"
            >
              <Icon name="whatsapp" className="h-3.5 w-3.5" />
              <span>Open WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
