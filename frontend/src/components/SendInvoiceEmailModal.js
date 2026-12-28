'use client';

import { useState } from 'react';
import { useWebApp } from '@/context/WebAppContext';
import { formatINR } from '@/lib/money';
import { Icon } from './Icons';

function buildDefaultSubject(invoice) {
  const num = invoice?.invoiceNumber || 'Tax Invoice';
  const period =
    invoice?.billingPeriodFrom || invoice?.billingPeriodTo
      ? ` (${invoice.billingPeriodFrom || ''}${invoice.billingPeriodTo ? ` - ${invoice.billingPeriodTo}` : ''})`
      : '';
  return `Tax Invoice ${num}${period} - Urbee Associates (Shree Maruti)`;
}

function buildDefaultMessage(invoice) {
  const lines = [
    `Dear ${invoice?.customerName || 'Customer'},`,
    '',
    `Please find attached Tax Invoice ${invoice?.invoiceNumber || ''} dated ${invoice?.invoiceDate || ''} for ${formatINR(invoice?.totalAmount || 0)}.`,
  ];
  if (invoice?.billingPeriodFrom || invoice?.billingPeriodTo) {
    lines.push(
      `Billing Period: ${invoice.billingPeriodFrom || '-'} to ${invoice.billingPeriodTo || '-'}`
    );
  }
  lines.push(
    '',
    'Thank you for your business.',
    'Urbee Associates (Channel Partner: Shree Maruti Integrated Logistics Limited)'
  );
  return lines.join('\n');
}

export function SendInvoiceEmailModal({
  isOpen,
  invoice,
  defaultRecipient = '',
  confirmLabel = 'Send Invoice PDF',
  onClose,
  onSend,
}) {
  const { customers } = useWebApp();
  const matchedCustomerEmail =
    defaultRecipient ||
    customers.find(
      (c) =>
        (invoice?.customerId && c.id === invoice.customerId) ||
        (invoice?.customerName &&
          c.companyName?.toLowerCase() === invoice.customerName.toLowerCase())
    )?.email ||
    '';

  const [to, setTo] = useState(matchedCustomerEmail);
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState(() => buildDefaultSubject(invoice));
  const [message, setMessage] = useState(() => buildDefaultMessage(invoice));
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !invoice) return null;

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
      setErrorMsg(err?.message || 'Unable to send invoice email right now.');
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
                Email Tax Invoice PDF
              </h3>
              <p className="text-xs text-slate-500">
                {invoice.invoiceNumber} • {invoice.customerName} •{' '}
                <span className="font-semibold text-[#173B78]">
                  {formatINR(invoice.totalAmount || 0)}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Close modal"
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
              placeholder="client@company.com (comma-separated for multiple)"
              disabled={sending}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#173B78] focus:ring-2 focus:ring-[#173B78]/15"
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
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#173B78] focus:ring-2 focus:ring-[#173B78]/15"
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
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#173B78] focus:ring-2 focus:ring-[#173B78]/15"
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
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#173B78] focus:ring-2 focus:ring-[#173B78]/15"
            />
          </div>

          <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600">
            Attachment:{' '}
            <span className="font-semibold text-slate-800">
              {`Tax-Invoice-${String(invoice.invoiceNumber || 'Invoice').replace(/[/\\:*?"<>|]/g, '-')}.pdf`}
            </span>{' '}
            will be generated on the server and sent via{' '}
            <span className="font-semibold text-[#173B78]">urbee.associate@gmail.com</span>.
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={sending}
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#16804A] px-4 py-2 text-xs font-bold text-white hover:bg-[#11653A] disabled:opacity-60"
            >
              <Icon name="mail" className="h-3.5 w-3.5" />
              <span>{sending ? 'Sending Email...' : confirmLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function EmailInvoiceButton({ invoice }) {
  const { sendInvoiceEmail } = useWebApp();
  const [open, setOpen] = useState(false);

  if (!invoice) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#16804A] px-4 py-2 text-xs font-bold text-white hover:bg-[#11653A]"
      >
        <Icon name="mail" className="h-3.5 w-3.5" />
        <span>Email PDF</span>
      </button>

      {open ? (
        <SendInvoiceEmailModal
          key={`detail-email-${invoice.id}-${invoice.lastEmailedAt || 'new'}`}
          isOpen={open}
          invoice={invoice}
          confirmLabel="Send Invoice PDF"
          onClose={() => setOpen(false)}
          onSend={async (emailPayload) => {
            await sendInvoiceEmail(invoice, emailPayload);
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}
