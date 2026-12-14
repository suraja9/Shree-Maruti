'use client';

import { formatINR } from '@/lib/money';
import { Icon } from './Icons';

export function PaymentConfirmModal({ invoice, onCancel, onConfirm }) {
  if (!invoice) return null;

  const markingPaid = invoice.paymentStatus !== 'PAID';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-confirm-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full ${
            markingPaid
              ? 'bg-emerald-50 text-[#16804A]'
              : 'bg-red-50 text-[#D7192D]'
          }`}
        >
          <Icon name={markingPaid ? 'check' : 'alert'} className="h-6 w-6" />
        </div>

        <h3
          id="payment-confirm-title"
          className="text-center text-lg font-bold text-slate-900"
        >
          {markingPaid ? 'Mark Invoice as Paid?' : 'Mark Invoice as Not Paid?'}
        </h3>
        <p className="mt-1.5 text-center text-xs leading-relaxed text-slate-500">
          {markingPaid
            ? 'Please confirm that full payment has been received for this invoice.'
            : 'This invoice will be moved back to Not Paid (pending) status.'}
        </p>

        <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">Invoice No</span>
            <span className="font-mono font-bold text-[#173B78]">
              {invoice.invoiceNumber}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">Customer</span>
            <span className="text-right font-semibold text-slate-800">
              {invoice.customerName}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-slate-500">Invoice Date</span>
            <span className="font-medium text-slate-700">{invoice.invoiceDate}</span>
          </div>
          <div className="flex justify-between gap-3 border-t border-slate-200 pt-2 text-sm">
            <span className="font-bold text-[#173B78]">Invoice Total</span>
            <span className="tabular-nums font-extrabold text-[#173B78]">
              {formatINR(invoice.grandTotal)}
            </span>
          </div>
        </div>

        {invoice.status === 'DRAFT' ? (
          <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            Note: This invoice is currently saved as a <strong>Draft</strong>.
          </div>
        ) : null}

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2.5 text-xs font-bold text-white transition ${
              markingPaid
                ? 'bg-[#16804A] hover:bg-[#11653a]'
                : 'bg-[#D7192D] hover:bg-[#b51424]'
            }`}
          >
            {markingPaid ? 'Yes, Mark Paid' : 'Yes, Mark Not Paid'}
          </button>
        </div>
      </div>
    </div>
  );
}
