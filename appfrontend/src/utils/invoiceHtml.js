import { SHREE_MARUTI_LOGO_DATA_URI } from '../constants/logoPdfDataUri';
import { COMPANY_SEAL_DATA_URI } from '../constants/sealPdfDataUri';
import { formatIndianNumber } from './money';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatAmountCell(value) {
  return formatIndianNumber(Number(value) || 0, 2);
}

/**
 * Generates the Tax Invoice HTML matching the reference Tax Invoice PDF layout.
 * Uses explicit body padding (since Android expo-print ignores @page margins)
 * and exact proportional column widths so spacing is clean on A4 PDF output.
 */
export function buildInvoicePdfHtml(invoice, settings) {
  const company = settings?.company || {};
  const bank = settings?.bank || {};

  const businessTitle = company.businessName || 'SHREE MARUTI';
  const partnerTitle = company.channelPartner || '';
  const headingLine =
    partnerTitle && partnerTitle.toUpperCase() !== businessTitle.toUpperCase()
      ? `${businessTitle} : ${partnerTitle}`
      : businessTitle;

  const shipments = Array.isArray(invoice.shipments) ? invoice.shipments : [];
  const shipmentRowsHtml =
    shipments.length > 0
      ? shipments
          .map(
            (s, idx) => `
          <tr>
            <td class="center">${escapeHtml(s.serialNumber ?? idx + 1)}</td>
            <td class="center nowrap">${escapeHtml(s.date)}</td>
            <td class="nowrap">${escapeHtml(s.docketNumber)}</td>
            <td class="center">${escapeHtml(s.weight)}</td>
            <td>${escapeHtml(s.destination)}</td>
            <td class="center">${escapeHtml(s.mode)}</td>
            <td class="center nowrap">${escapeHtml(s.remarks)}</td>
            <td class="right nowrap">${escapeHtml(formatAmountCell(s.amount))}</td>
          </tr>`
          )
          .join('')
      : `
          <tr>
            <td colspan="8" class="center muted">
              No shipment entries added.
            </td>
          </tr>`;

  const fuelVal = Number(invoice.fuelCharges) || 0;
  const freightVal =
    invoice.freightAmount != null
      ? Number(invoice.freightAmount)
      : Math.max(0, Number(invoice.taxableValue || 0) - fuelVal);
  const fuelRowsHtml =
    fuelVal > 0
      ? `
        <tr class="summary-row">
          <td colspan="7" class="center strong">Shipment Freight</td>
          <td class="right strong nowrap">${escapeHtml(formatAmountCell(freightVal))}</td>
        </tr>
        <tr class="summary-row">
          <td colspan="7" class="center strong">Add Fuel Charges${
            invoice.fuelChargeType === 'PERCENT' && Number(invoice.fuelChargeRate) > 0
              ? ` (${escapeHtml(invoice.fuelChargeRate)}%)`
              : ''
          }</td>
          <td class="right strong nowrap">${escapeHtml(formatAmountCell(fuelVal))}</td>
        </tr>`
      : '';

  const taxRowsHtml =
    invoice.taxMode === 'IGST'
      ? `
        <tr class="summary-row">
          <td colspan="7" class="center strong">ADD IGST @ ${escapeHtml(invoice.igstRate)}%</td>
          <td class="right strong nowrap">${escapeHtml(formatAmountCell(invoice.igstAmount))}</td>
        </tr>`
      : `
        <tr class="summary-row">
          <td colspan="7" class="center strong">ADD CGST @ ${escapeHtml(invoice.cgstRate)}%</td>
          <td class="right strong nowrap">${escapeHtml(formatAmountCell(invoice.cgstAmount))}</td>
        </tr>
        <tr class="summary-row">
          <td colspan="7" class="center strong">ADD SGST @ ${escapeHtml(invoice.sgstRate)}%</td>
          <td class="right strong nowrap">${escapeHtml(formatAmountCell(invoice.sgstAmount))}</td>
        </tr>`;

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: A4; margin: 0; }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #FFFFFF;
      color: #1E293B;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10.5px;
      line-height: 1.4;
    }
    .page-wrap {
      width: 100%;
      padding: 28px 30px 24px;
    }
    .header-box {
      border: 1px solid #CBD5E1;
      margin-bottom: 14px;
    }
    .banner {
      background: #173B78;
      color: #FFFFFF;
      text-align: center;
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 1.2px;
      padding: 10px 14px;
    }
    .company-block {
      text-align: center;
      padding: 12px 16px 14px;
      background: #FFFFFF;
    }
    .company-logo {
      height: 56px;
      width: auto;
      display: block;
      margin: 0 auto 7px;
    }
    .company-heading {
      font-size: 12.5px;
      font-weight: 700;
      color: #0F172A;
      text-transform: uppercase;
      margin-bottom: 5px;
      line-height: 1.35;
    }
    .company-address {
      font-size: 9.5px;
      color: #334155;
      text-transform: uppercase;
      margin-bottom: 4px;
    }
    .company-tax {
      font-size: 10px;
      font-weight: 700;
      color: #1E293B;
    }
    .info-grid {
      display: table;
      width: 100%;
      border: 1px solid #CBD5E1;
      border-collapse: collapse;
      margin-bottom: 14px;
      background: #F8FAFC;
    }
    .info-col {
      display: table-cell;
      width: 50%;
      padding: 11px 14px;
      vertical-align: top;
    }
    .info-col-left {
      border-right: 1px solid #CBD5E1;
    }
    .col-heading {
      font-size: 9.5px;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 6px;
    }
    .cust-name {
      font-size: 11px;
      font-weight: 700;
      color: #0F172A;
      margin-bottom: 3px;
    }
    .cust-line {
      font-size: 10px;
      color: #334155;
      line-height: 1.45;
      margin-bottom: 2px;
    }
    .kv-table {
      width: 100%;
      border-collapse: collapse;
    }
    .kv-table td {
      border: none;
      padding: 3px 0;
      font-size: 10px;
    }
    .kv-label {
      color: #475569;
    }
    .kv-val {
      text-align: right;
      font-weight: 700;
      color: #0F172A;
    }
    .main-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-bottom: 14px;
    }
    .main-table th {
      background: #173B78;
      color: #FFFFFF;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      padding: 7px 5px;
      border: 1px solid #173B78;
      line-height: 1.25;
    }
    .main-table td {
      border: 1px solid #CBD5E1;
      padding: 6px 5px;
      font-size: 9.5px;
      color: #1E293B;
      word-wrap: break-word;
    }
    .summary-row td {
      background: #FFFFFF;
      padding: 6.5px 7px;
      font-size: 10px;
    }
    .grand-total-row td {
      background: #F1F5F9;
      padding: 7.5px 7px;
      font-size: 10.5px;
      font-weight: 700;
      color: #0F172A;
    }
    .center { text-align: center; }
    .right { text-align: right; }
    .left { text-align: left; }
    .strong { font-weight: 700; }
    .nowrap { white-space: nowrap; }
    .muted { color: #64748B; font-style: italic; padding: 12px; }
    .bottom-grid {
      display: table;
      width: 100%;
      border: 1px solid #CBD5E1;
      border-collapse: collapse;
      margin-bottom: 16px;
    }
    .bank-col {
      display: table-cell;
      width: 56%;
      padding: 11px 14px;
      border-right: 1px solid #CBD5E1;
      vertical-align: top;
      background: #F8FAFC;
    }
    .sign-col {
      display: table-cell;
      width: 44%;
      padding: 14px;
      vertical-align: middle;
      text-align: center;
      background: #FFFFFF;
    }
    .bank-title {
      font-size: 10px;
      font-weight: 700;
      color: #173B78;
      text-transform: uppercase;
      margin-bottom: 6px;
    }
    .bank-table {
      width: 100%;
      border-collapse: collapse;
    }
    .bank-table td {
      border: none;
      padding: 2px 0;
      font-size: 9.5px;
    }
    .bank-lbl {
      width: 105px;
      font-weight: 700;
      color: #334155;
    }
    .bank-note {
      margin-top: 8px;
      font-size: 9px;
      color: #475569;
    }
    .for-company {
      font-size: 10.5px;
      font-weight: 700;
      color: #0F172A;
      margin-bottom: 6px;
    }
    .seal-img {
      height: 82px;
      width: 82px;
      object-fit: contain;
      display: block;
      margin: 4px auto 6px;
      opacity: 0.95;
    }
    .auth-sign {
      font-size: 10.5px;
      font-weight: 700;
      color: #1E293B;
    }
    .footer-meta {
      display: table;
      width: 100%;
      border-top: 1px solid #E2E8F0;
      padding-top: 8px;
      font-size: 9px;
      color: #64748B;
    }
    .footer-left { display: table-cell; text-align: left; }
    .footer-right { display: table-cell; text-align: right; }
  </style>
</head>
<body>
  <div class="page-wrap">
    <div class="header-box">
      <div class="banner">TAX INVOICE</div>
      <div class="company-block">
        <img src="${SHREE_MARUTI_LOGO_DATA_URI}" alt="Urbee Associates" class="company-logo" />
        <div class="company-heading">${escapeHtml(headingLine)}</div>
        <div class="company-address">${escapeHtml(company.address)}</div>
        <div class="company-tax">
          GSTIN No: ${escapeHtml(company.gstin)} &nbsp;|&nbsp; Company's PAN: ${escapeHtml(company.pan)}
        </div>
      </div>
    </div>

    <div class="info-grid">
      <div class="info-col info-col-left">
        <div class="col-heading">BILL TO</div>
        <div class="cust-name">${escapeHtml(invoice.customerName)}</div>
        <div class="cust-line">${escapeHtml(invoice.customerAddress)}</div>
        <div class="cust-line"><strong>GSTIN:</strong> ${escapeHtml(invoice.customerGstin || 'N/A')}</div>
        <div class="cust-line"><strong>Place of Supply:</strong> ${escapeHtml(invoice.placeOfSupply)}</div>
      </div>
      <div class="info-col">
        <div class="col-heading">INVOICE DETAILS</div>
        <table class="kv-table">
          <tr>
            <td class="kv-label">Invoice No:</td>
            <td class="kv-val">${escapeHtml(invoice.invoiceNumber)}</td>
          </tr>
          <tr>
            <td class="kv-label">Dated:</td>
            <td class="kv-val">${escapeHtml(invoice.invoiceDate)}</td>
          </tr>
          ${
            invoice.billingPeriodFrom || invoice.billingPeriodTo
              ? `<tr>
            <td class="kv-label">Billing Period:</td>
            <td class="kv-val">${escapeHtml(
              invoice.billingPeriodFrom && invoice.billingPeriodTo
                ? `${invoice.billingPeriodFrom} to ${invoice.billingPeriodTo}`
                : invoice.billingPeriodFrom || invoice.billingPeriodTo
            )}</td>
          </tr>`
              : ''
          }
          <tr>
            <td class="kv-label">HSN/SAC Code:</td>
            <td class="kv-val">${escapeHtml(invoice.hsnSac)}</td>
          </tr>
        </table>
      </div>
    </div>

    <table class="main-table">
      <colgroup>
        <col style="width: 6%;" />
        <col style="width: 13%;" />
        <col style="width: 19%;" />
        <col style="width: 8%;" />
        <col style="width: 16%;" />
        <col style="width: 11%;" />
        <col style="width: 13%;" />
        <col style="width: 14%;" />
      </colgroup>
      <thead>
        <tr>
          <th class="center">SL.<br/>NO.</th>
          <th class="center">DATE</th>
          <th class="left">DOCKET NO.</th>
          <th class="center">WEIGHT</th>
          <th class="left">DEST</th>
          <th class="center">MODE</th>
          <th class="center">REMARKS</th>
          <th class="right">AMOUNT (&#8377;)</th>
        </tr>
      </thead>
      <tbody>
        ${shipmentRowsHtml}
        ${fuelRowsHtml}
        <tr class="summary-row">
          <td colspan="7" class="center strong">Taxable Value</td>
          <td class="right strong nowrap">${escapeHtml(formatAmountCell(invoice.taxableValue))}</td>
        </tr>
        ${taxRowsHtml}
        <tr class="grand-total-row">
          <td colspan="7" class="right strong">Total</td>
          <td class="right strong nowrap">${escapeHtml(formatAmountCell(invoice.grandTotal))}</td>
        </tr>
      </tbody>
    </table>

    <div class="bottom-grid">
      <div class="bank-col">
        <div class="bank-title">BANK ACCOUNT DETAILS</div>
        <table class="bank-table">
          <tr><td class="bank-lbl">Account Name:</td><td>${escapeHtml(bank.accountName)}</td></tr>
          <tr><td class="bank-lbl">Bank Name:</td><td>${escapeHtml(bank.bankName)}</td></tr>
          <tr><td class="bank-lbl">Branch:</td><td>${escapeHtml(bank.branch)}</td></tr>
          <tr><td class="bank-lbl">Account No:</td><td>${escapeHtml(bank.accountNumber)}</td></tr>
          <tr><td class="bank-lbl">IFSC Code:</td><td>${escapeHtml(bank.ifsc)}</td></tr>
          <tr><td class="bank-lbl">Company's PAN:</td><td>${escapeHtml(company.pan)}</td></tr>
        </table>
        <div class="bank-note">Note: Please make cheques in favor of "${escapeHtml(bank.accountName || businessTitle)}".</div>
      </div>
      <div class="sign-col">
        <div class="for-company">For ${escapeHtml(businessTitle)}</div>
        <img src="${COMPANY_SEAL_DATA_URI}" alt="Authorised Seal" class="seal-img" />
        <div class="auth-sign">Authorised Signatory</div>
      </div>
    </div>

    <div class="footer-meta">
      <div class="footer-left">${escapeHtml(businessTitle)} &mdash; Tax Invoice (${escapeHtml(invoice.invoiceNumber)})</div>
      <div class="footer-right">Page 1 of 1</div>
    </div>
  </div>
</body>
</html>
  `.trim();
}
