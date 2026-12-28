'use client';

import { formatIndianNumber, numberToIndianWords } from '@/lib/money';

const MODE_OPTIONS = [
  { key: 'UPI', label: 'UPI' },
  { key: 'CASH', label: 'Cash' },
  { key: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { key: 'CHEQUE', label: 'Cheque' },
  { key: 'OTHER', label: 'Other' },
];

export function MoneyReceiptDocument({ receipt, settings }) {
  if (!receipt) return null;

  const receiptCfg = settings?.receipt || {};
  const issuerName = receiptCfg.issuerName || 'URBEE ASSOCIATES';
  const partnerLine =
    receiptCfg.channelPartnerLine ||
    'Authorized Channel Partner of Shree Maruti Courier';
  const addressLine =
    receiptCfg.address ||
    'MM Market, Beltola Tiniali, Below Bank of India, Guwahati, Pin - 781028';
  const copyLabel = receipt.copyLabel || receiptCfg.copyLabel || 'CUSTOMER COPY';
  const footerNote =
    receiptCfg.footerNote ||
    '* Subject to realization of payment. Thank you for your business.';

  const words =
    String(receipt.amountInWords || '').trim() ||
    numberToIndianWords(receipt.amount || 0);
  const amountFormatted = `${formatIndianNumber(Number(receipt.amount) || 0, 2)}/-`;
  const selectedMode = String(receipt.paymentMode || 'UPI').toUpperCase();

  return (
    <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="border-2 border-[#173B78] bg-white p-5 sm:p-7">
        {/* Header */}
        <div className="flex flex-col justify-between gap-3 border-b border-slate-300 pb-4 sm:flex-row sm:items-start">
          <div>
            <h2 className="text-xl font-extrabold tracking-wide text-[#173B78] sm:text-2xl">
              {issuerName.toUpperCase()}
            </h2>
            <p className="mt-1 text-xs font-bold text-slate-700">
              {partnerLine}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">{addressLine}</p>
          </div>
          <div className="self-start border border-[#173B78] px-3 py-1.5 text-[11px] font-bold tracking-wider text-[#173B78] uppercase">
            {copyLabel}
          </div>
        </div>

        {/* Sub-header */}
        <div className="flex flex-wrap items-center justify-between gap-2 py-4 text-xs sm:text-sm">
          <div>
            <span className="font-bold text-[#173B78]">Receipt No.:</span>{' '}
            <span className="font-semibold text-slate-900">
              {receipt.receiptNumber || '-'}
            </span>
          </div>
          <div className="text-base font-extrabold tracking-wider text-[#173B78] sm:text-lg">
            MONEY RECEIPT
          </div>
          <div>
            <span className="font-bold text-[#173B78]">Date:</span>{' '}
            <span className="font-semibold text-slate-900">
              {receipt.receiptDate || '-'}
            </span>
          </div>
        </div>

        {/* Particulars / Details Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="w-[36%] border border-slate-300 px-3.5 py-2.5 text-left font-bold">
                  Particulars
                </th>
                <th className="border border-slate-300 px-3.5 py-2.5 text-left font-bold">
                  Details
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-300 px-3.5 py-2.5 font-bold text-slate-700">
                  Received With Thanks From
                </td>
                <td className="border border-slate-300 px-3.5 py-2.5 font-medium text-slate-900">
                  {receipt.receivedFrom || '-'}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3.5 py-2.5 font-bold text-slate-700">
                  The Sum of Rupees (in Words)
                </td>
                <td className="border border-slate-300 px-3.5 py-2.5 text-slate-900">
                  {words}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3.5 py-2.5 font-bold text-slate-700">
                  Towards / Particulars
                </td>
                <td className="border border-slate-300 px-3.5 py-2.5 text-slate-900">
                  {receipt.towards || '-'}
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3.5 py-2.5 font-bold text-slate-700">
                  Payment Mode
                </td>
                <td className="border border-slate-300 px-3.5 py-2.5 text-slate-900">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                    {MODE_OPTIONS.map((opt) => {
                      const checked = selectedMode === opt.key;
                      return (
                        <span
                          key={opt.key}
                          className="inline-flex items-center gap-1.5 text-xs sm:text-sm"
                        >
                          <span
                            className={`inline-flex h-3.5 w-3.5 items-center justify-center border text-[10px] font-bold leading-none ${
                              checked
                                ? 'border-[#173B78] text-[#173B78]'
                                : 'border-slate-500 text-transparent'
                            }`}
                          >
                            ✓
                          </span>
                          <span className={checked ? 'font-semibold text-[#173B78]' : ''}>
                            {opt.label}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </td>
              </tr>
              <tr>
                <td className="border border-slate-300 px-3.5 py-2.5 font-bold text-slate-700">
                  Transaction / Reference No.
                </td>
                <td className="border border-slate-300 px-3.5 py-2.5 font-mono text-xs text-slate-900 sm:text-sm">
                  {receipt.referenceNo || '-'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Bottom Amount & Signatory */}
        <div className="mt-6 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <div className="inline-flex items-stretch border-2 border-[#173B78]">
              <div className="flex items-center bg-[#173B78] px-4 py-2 text-xs font-extrabold tracking-wide text-white sm:text-sm">
                AMOUNT (₹)
              </div>
              <div className="flex min-w-[150px] items-center bg-white px-4 py-2 text-base font-extrabold text-slate-900 sm:text-lg">
                {amountFormatted}
              </div>
            </div>
            <p className="mt-2.5 text-[11px] italic text-slate-500">
              {footerNote}
            </p>
          </div>

          <div className="text-center sm:min-w-[180px]">
            <p className="text-xs font-bold text-[#173B78]">
              For {issuerName.toUpperCase()}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/company-seal.png"
              alt="Company Seal"
              className="mx-auto my-2 h-16 w-16 object-contain"
            />
            <div className="border-t border-slate-800 pt-1 text-xs font-bold text-slate-900">
              Authorized Signatory
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
        <span>
          {issuerName === 'URBEE ASSOCIATES' ? 'Urbee Associates' : issuerName} - Money
          Receipt No. {receipt.receiptNumber || '-'}
        </span>
        <span>Page 1 of 1</span>
      </div>
    </div>
  );
}
