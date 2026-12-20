'use client';

import { formatIndianNumber } from '@/lib/money';
import { buildPrintableInvoiceHtml } from '@/lib/invoiceHtml';

function fmtAmt(val) {
  return formatIndianNumber(Number(val) || 0, 2);
}

export function openPrintableInvoice(invoice, settings) {
  if (typeof window === 'undefined') return;
  const logoUrl = `${window.location.origin}/shree-maruti-logo.png`;
  const sealUrl = `${window.location.origin}/company-seal.png`;
  const html = buildPrintableInvoiceHtml(invoice, settings, logoUrl, sealUrl);
  const win = window.open('', '_blank', 'width=900,height=1050');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  setTimeout(() => {
    win.focus();
    win.print();
  }, 350);
}

export function InvoiceDocument({ invoice, settings }) {
  const company = settings?.company || {};
  const bank = settings?.bank || {};
  const shipments = Array.isArray(invoice?.shipments) ? invoice.shipments : [];

  const businessTitle = company.businessName || 'SHREE MARUTI';
  const partnerTitle = company.channelPartner || '';
  const headingLine =
    partnerTitle && partnerTitle.toUpperCase() !== businessTitle.toUpperCase()
      ? `${businessTitle} : ${partnerTitle}`
      : businessTitle;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 border border-slate-300">
        <div className="bg-[#173B78] py-2.5 text-center text-sm font-bold tracking-widest text-white">
          TAX INVOICE
        </div>
        <div className="px-4 py-3 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/shree-maruti-logo.png"
            alt="Urbee Associates"
            className="mx-auto mb-2 h-16 w-auto object-contain"
          />
          <p className="text-sm font-bold uppercase text-slate-900">{headingLine}</p>
          <p className="mt-1 text-xs uppercase text-slate-600">{company.address}</p>
          <p className="mt-1 text-xs font-bold text-slate-800">
            GSTIN No: {company.gstin} &nbsp;|&nbsp; Company&apos;s PAN: {company.pan}
          </p>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-1 border border-slate-300 bg-slate-50 md:grid-cols-2">
        <div className="border-b border-slate-300 p-3.5 md:border-b-0 md:border-r">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            BILL TO
          </p>
          <p className="text-sm font-bold text-slate-900">{invoice.customerName}</p>
          <p className="mt-0.5 text-xs text-slate-700">{invoice.customerAddress}</p>
          <p className="mt-1 text-xs text-slate-700">
            <strong>GSTIN:</strong> {invoice.customerGstin || 'N/A'}
          </p>
          <p className="text-xs text-slate-700">
            <strong>Place of Supply:</strong> {invoice.placeOfSupply}
          </p>
        </div>

        <div className="p-3.5">
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            INVOICE DETAILS
          </p>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Invoice No:</span>
              <span className="font-bold text-slate-900">{invoice.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Dated:</span>
              <span className="font-bold text-slate-900">{invoice.invoiceDate}</span>
            </div>
            {invoice.billingPeriodFrom || invoice.billingPeriodTo ? (
              <div className="flex justify-between gap-2">
                <span className="text-slate-600">Billing Period:</span>
                <span className="font-bold text-slate-900">
                  {invoice.billingPeriodFrom && invoice.billingPeriodTo
                    ? `${invoice.billingPeriodFrom} to ${invoice.billingPeriodTo}`
                    : invoice.billingPeriodFrom || invoice.billingPeriodTo}
                </span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="text-slate-600">HSN/SAC Code:</span>
              <span className="font-bold text-slate-900">{invoice.hsnSac}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-4 overflow-x-auto border border-slate-300">
        <table className="w-full min-w-[640px] border-collapse text-xs">
          <thead>
            <tr className="bg-[#173B78] text-white">
              <th className="border border-[#173B78] px-2 py-2 text-center">SL. NO.</th>
              <th className="border border-[#173B78] px-2 py-2 text-center">DATE</th>
              <th className="border border-[#173B78] px-2 py-2 text-left">DOCKET NO.</th>
              <th className="border border-[#173B78] px-2 py-2 text-center">WEIGHT</th>
              <th className="border border-[#173B78] px-2 py-2 text-left">DEST</th>
              <th className="border border-[#173B78] px-2 py-2 text-center">MODE</th>
              <th className="border border-[#173B78] px-2 py-2 text-center">REMARKS</th>
              <th className="border border-[#173B78] px-2 py-2 text-right">AMOUNT (₹)</th>
            </tr>
          </thead>
          <tbody>
            {shipments.length > 0 ? (
              shipments.map((s, idx) => (
                <tr key={s.id || idx} className="hover:bg-slate-50">
                  <td className="border border-slate-200 px-2 py-1.5 text-center">
                    {s.serialNumber ?? idx + 1}
                  </td>
                  <td className="border border-slate-200 px-2 py-1.5 text-center whitespace-nowrap">
                    {s.date}
                  </td>
                  <td className="border border-slate-200 px-2 py-1.5 font-mono">
                    {s.docketNumber}
                  </td>
                  <td className="border border-slate-200 px-2 py-1.5 text-center">
                    {s.weight}
                  </td>
                  <td className="border border-slate-200 px-2 py-1.5">{s.destination}</td>
                  <td className="border border-slate-200 px-2 py-1.5 text-center">{s.mode}</td>
                  <td className="border border-slate-200 px-2 py-1.5 text-center whitespace-nowrap">
                    {s.remarks}
                  </td>
                  <td className="border border-slate-200 px-2 py-1.5 text-right font-medium whitespace-nowrap">
                    {fmtAmt(s.amount)}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={8} className="border border-slate-200 px-3 py-4 text-center italic text-slate-500">
                  No shipment entries added.
                </td>
              </tr>
            )}

            {Number(invoice.fuelCharges) > 0 ? (
              <>
                <tr>
                  <td colSpan={7} className="border border-slate-200 px-3 py-2 text-center font-semibold text-slate-700">
                    Shipment Freight
                  </td>
                  <td className="border border-slate-200 px-2 py-2 text-right font-semibold whitespace-nowrap text-slate-900">
                    {fmtAmt(
                      invoice.freightAmount ??
                        Number(invoice.taxableValue || 0) - Number(invoice.fuelCharges || 0)
                    )}
                  </td>
                </tr>
                <tr>
                  <td colSpan={7} className="border border-slate-200 px-3 py-2 text-center font-semibold text-slate-700">
                    Add Fuel Charges
                    {invoice.fuelChargeType === 'PERCENT' && Number(invoice.fuelChargeRate) > 0
                      ? ` (${invoice.fuelChargeRate}%)`
                      : ''}
                  </td>
                  <td className="border border-slate-200 px-2 py-2 text-right font-semibold whitespace-nowrap text-slate-900">
                    {fmtAmt(invoice.fuelCharges)}
                  </td>
                </tr>
              </>
            ) : null}

            <tr>
              <td colSpan={7} className="border border-slate-200 px-3 py-2 text-center font-bold">
                Taxable Value
              </td>
              <td className="border border-slate-200 px-2 py-2 text-right font-bold whitespace-nowrap">
                {fmtAmt(invoice.taxableValue)}
              </td>
            </tr>

            {invoice.taxMode === 'IGST' ? (
              <tr>
                <td colSpan={7} className="border border-slate-200 px-3 py-2 text-center font-bold">
                  ADD IGST @ {invoice.igstRate}%
                </td>
                <td className="border border-slate-200 px-2 py-2 text-right font-bold whitespace-nowrap">
                  {fmtAmt(invoice.igstAmount)}
                </td>
              </tr>
            ) : (
              <>
                <tr>
                  <td colSpan={7} className="border border-slate-200 px-3 py-2 text-center font-bold">
                    ADD CGST @ {invoice.cgstRate}%
                  </td>
                  <td className="border border-slate-200 px-2 py-2 text-right font-bold whitespace-nowrap">
                    {fmtAmt(invoice.cgstAmount)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={7} className="border border-slate-200 px-3 py-2 text-center font-bold">
                    ADD SGST @ {invoice.sgstRate}%
                  </td>
                  <td className="border border-slate-200 px-2 py-2 text-right font-bold whitespace-nowrap">
                    {fmtAmt(invoice.sgstAmount)}
                  </td>
                </tr>
              </>
            )}

            <tr className="bg-slate-100">
              <td colSpan={7} className="border border-slate-300 px-3 py-2 text-right text-sm font-bold text-slate-900">
                Total
              </td>
              <td className="border border-slate-300 px-2 py-2 text-right text-sm font-bold text-slate-900 whitespace-nowrap">
                {fmtAmt(invoice.grandTotal)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mb-3 grid grid-cols-1 border border-slate-300 md:grid-cols-12">
        <div className="border-b border-slate-300 bg-slate-50 p-3.5 text-xs md:col-span-7 md:border-b-0 md:border-r">
          <p className="mb-2 font-bold uppercase text-[#173B78]">BANK ACCOUNT DETAILS</p>
          <div className="space-y-1 text-slate-700">
            <p><strong>Account Name:</strong> {bank.accountName}</p>
            <p><strong>Bank Name:</strong> {bank.bankName}</p>
            <p><strong>Branch:</strong> {bank.branch}</p>
            <p><strong>Account No:</strong> {bank.accountNumber}</p>
            <p><strong>IFSC Code:</strong> {bank.ifsc}</p>
            <p><strong>Company&apos;s PAN:</strong> {company.pan}</p>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Note: Please make cheques in favor of &quot;{bank.accountName || businessTitle}&quot;.
          </p>
        </div>

        <div className="flex flex-col items-center justify-between p-4 text-center text-xs md:col-span-5">
          <p className="font-bold text-slate-900">For {businessTitle}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/company-seal.png"
            alt="Authorised Seal"
            className="my-2 h-24 w-24 object-contain opacity-95"
          />
          <p className="font-bold text-slate-800">Authorised Signatory</p>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-[11px] text-slate-500">
        <span>
          {businessTitle} — Tax Invoice ({invoice.invoiceNumber})
        </span>
        <span>Page 1 of 1</span>
      </div>
    </div>
  );
}
