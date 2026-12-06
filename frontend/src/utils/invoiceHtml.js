import { SHREE_MARUTI_LOGO_DATA_URI } from '../constants/logoPdfDataUri';
import { formatINR } from './money';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Shared HTML layout used for local Expo Print PDF preview/export
 * and designed to match the future Hostinger Puppeteer backend template.
 */
export function buildInvoicePdfHtml(invoice, settings) {
  const company = settings?.company || {};
  const bank = settings?.bank || {};
  const invoiceCfg = settings?.invoice || {};

  const shipments = Array.isArray(invoice.shipments) ? invoice.shipments : [];
  const shipmentRowsHtml =
    shipments.length > 0
      ? shipments
          .map(
            (s, idx) => `
          <tr>
            <td class="center">${escapeHtml(s.serialNumber ?? idx + 1)}</td>
            <td>${escapeHtml(s.date)}</td>
            <td>${escapeHtml(s.docketNumber)}</td>
            <td class="right">${escapeHtml(s.weight)} kg</td>
            <td>${escapeHtml(s.destination)}</td>
            <td class="center">${escapeHtml(s.mode)}</td>
            <td class="center">${escapeHtml(s.remarks)}</td>
            <td class="right">${escapeHtml(formatINR(s.amount))}</td>
          </tr>`
          )
          .join('')
      : `
          <tr>
            <td colspan="8" class="center muted">
              ${escapeHtml(
                invoice.referenceNote ||
                  `${invoice.shipmentCount || 0} shipment entries referenced.`
              )}
            </td>
          </tr>`;

  const taxRowsHtml =
    invoice.taxMode === 'IGST'
      ? `
        <tr>
          <td>IGST (${escapeHtml(invoice.igstRate)}%)</td>
          <td class="right">${escapeHtml(formatINR(invoice.igstAmount))}</td>
        </tr>`
      : `
        <tr>
          <td>CGST (${escapeHtml(invoice.cgstRate)}%)</td>
          <td class="right">${escapeHtml(formatINR(invoice.cgstAmount))}</td>
        </tr>
        <tr>
          <td>SGST (${escapeHtml(invoice.sgstRate)}%)</td>
          <td class="right">${escapeHtml(formatINR(invoice.sgstAmount))}</td>
        </tr>`;

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    body { font-family: Arial, Helvetica, sans-serif; color: #1E293B; margin: 24px; font-size: 12px; }
    .header { border: 2px solid #173B78; border-radius: 6px; padding: 14px; margin-bottom: 14px; }
    .brand-bar { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #D7192D; padding-bottom: 10px; margin-bottom: 10px; }
    .issuer { font-size: 20px; font-weight: bold; color: #173B78; }
    .partner { font-size: 11px; font-weight: bold; color: #D7192D; margin-top: 2px; }
    .doc-title { font-size: 16px; font-weight: bold; color: #173B78; text-align: right; }
    .grid { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
    .box { flex: 1; border: 1px solid #CBD5E1; border-radius: 4px; padding: 10px; }
    .box-title { font-size: 11px; font-weight: bold; color: #173B78; text-transform: uppercase; margin-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th { background: #173B78; color: #FFFFFF; padding: 7px 6px; font-size: 11px; text-align: left; }
    td { border: 1px solid #CBD5E1; padding: 6px; font-size: 11px; }
    .right { text-align: right; }
    .center { text-align: center; }
    .muted { color: #64748B; font-style: italic; padding: 14px; }
    .totals { width: 280px; margin-left: auto; }
    .totals td { border: 1px solid #CBD5E1; padding: 6px 8px; }
    .grand-total td { background: #173B78; color: #FFFFFF; font-weight: bold; font-size: 13px; }
    .footer { display: flex; justify-content: space-between; margin-top: 18px; border-top: 1px solid #CBD5E1; padding-top: 12px; }
    .signatory { text-align: right; min-width: 180px; }
    .sign-line { margin-top: 38px; border-top: 1px solid #1E293B; padding-top: 4px; font-weight: bold; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand-bar">
      <div>
        <img src="${SHREE_MARUTI_LOGO_DATA_URI}" alt="Shree Maruti" style="height:52px; width:auto; display:block; margin-bottom:6px;" />
        <div class="issuer">${escapeHtml(company.businessName)}</div>
        <div class="partner">${escapeHtml(company.channelPartner)}</div>
      </div>
      <div>
        <div class="doc-title">TAX INVOICE</div>
        <div><strong>No:</strong> ${escapeHtml(invoice.invoiceNumber)}</div>
        <div><strong>Date:</strong> ${escapeHtml(invoice.invoiceDate)}</div>
      </div>
    </div>
    <div>${escapeHtml(company.address)}</div>
    <div><strong>GSTIN:</strong> ${escapeHtml(company.gstin)} &nbsp;|&nbsp; <strong>PAN:</strong> ${escapeHtml(company.pan)}</div>
  </div>

  <div class="grid">
    <div class="box">
      <div class="box-title">Bill To</div>
      <div><strong>${escapeHtml(invoice.customerName)}</strong></div>
      <div>${escapeHtml(invoice.customerAddress)}</div>
      <div><strong>GSTIN:</strong> ${escapeHtml(invoice.customerGstin || 'N/A')}</div>
    </div>
    <div class="box">
      <div class="box-title">Supply & Tax Info</div>
      <div><strong>Place of Supply:</strong> ${escapeHtml(invoice.placeOfSupply)}</div>
      <div><strong>HSN / SAC:</strong> ${escapeHtml(invoice.hsnSac)}</div>
      <div><strong>Status:</strong> ${escapeHtml(invoice.status)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="center">S.No</th>
        <th>Date</th>
        <th>Docket No.</th>
        <th class="right">Weight</th>
        <th>Destination</th>
        <th class="center">Mode</th>
        <th class="center">Remarks</th>
        <th class="right">Amount</th>
      </tr>
    </thead>
    <tbody>
      ${shipmentRowsHtml}
    </tbody>
  </table>

  <table class="totals">
    <tr>
      <td>Taxable Value</td>
      <td class="right">${escapeHtml(formatINR(invoice.taxableValue))}</td>
    </tr>
    ${taxRowsHtml}
    <tr class="grand-total">
      <td>Final Total</td>
      <td class="right">${escapeHtml(formatINR(invoice.grandTotal))}</td>
    </tr>
  </table>

  <div class="footer">
    <div>
      <div class="box-title">Bank Details</div>
      <div><strong>Account Name:</strong> ${escapeHtml(bank.accountName)}</div>
      <div><strong>Bank / Branch:</strong> ${escapeHtml(bank.bankName)} (${escapeHtml(bank.branch)})</div>
      <div><strong>A/C No:</strong> ${escapeHtml(bank.accountNumber)} &nbsp;|&nbsp; <strong>IFSC:</strong> ${escapeHtml(bank.ifsc)}</div>
      <div style="margin-top:6px; color:#64748B;">${escapeHtml(invoiceCfg.termsNote || '')}</div>
    </div>
    <div class="signatory">
      <div>For ${escapeHtml(company.businessName)}</div>
      <div class="sign-line">Authorised Signatory</div>
    </div>
  </div>
</body>
</html>
  `.trim();
}
