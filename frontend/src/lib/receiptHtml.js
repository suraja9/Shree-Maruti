import { formatIndianNumber, numberToIndianWords } from './money';

const MODE_OPTIONS = [
  { key: 'UPI', label: 'UPI' },
  { key: 'CASH', label: 'Cash' },
  { key: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { key: 'CHEQUE', label: 'Cheque' },
  { key: 'OTHER', label: 'Other' },
];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPrintableReceiptHtml(
  receipt,
  settings,
  sealUrl = '/company-seal.png'
) {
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

  const modesHtml = MODE_OPTIONS.map((opt) => {
    const checked = selectedMode === opt.key;
    return `<span class="mode-item"><span class="mode-box ${
      checked ? 'mode-box-checked' : ''
    }">${checked ? '&#10003;' : ''}</span><span>${escapeHtml(opt.label)}</span></span>`;
  }).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Money Receipt ${escapeHtml(receipt.receiptNumber)} - ${escapeHtml(issuerName)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; padding: 18px; font-family: Arial, Helvetica, sans-serif; color: #1E293B; background: #FFFFFF; }
    .frame { border: 2px solid #173B78; padding: 22px 24px 18px; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; padding-bottom: 14px; border-bottom: 1.5px solid #CBD5E1; }
    .issuer { font-size: 22px; font-weight: 800; color: #173B78; letter-spacing: 0.3px; margin: 0; }
    .partner { font-size: 11px; font-weight: 700; color: #334155; margin-top: 4px; }
    .address { font-size: 11px; color: #475569; margin-top: 3px; }
    .copy-badge { border: 1.5px solid #173B78; padding: 5px 12px; font-size: 10px; font-weight: 700; color: #173B78; letter-spacing: 0.5px; white-space: nowrap; }
    .subbar { display: flex; justify-content: space-between; align-items: center; padding: 14px 0 16px; font-size: 12px; }
    .subbar .lbl { font-weight: 700; color: #173B78; }
    .subbar .center-title { font-size: 16px; font-weight: 800; color: #173B78; letter-spacing: 0.6px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #CBD5E1; padding: 10px 12px; text-align: left; vertical-align: middle; }
    th { background: #F1F5F9; font-weight: 700; color: #1E293B; }
    .col-key { width: 36%; font-weight: 700; color: #334155; }
    .modes-wrap { display: flex; flex-wrap: wrap; gap: 10px 16px; align-items: center; }
    .mode-item { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; }
    .mode-box { display: inline-flex; align-items: center; justify-content: center; width: 12px; height: 12px; border: 1.2px solid #475569; font-size: 9px; font-weight: 800; line-height: 1; }
    .mode-box-checked { border-color: #173B78; color: #173B78; }
    .bottom { display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; margin-top: 22px; }
    .amt-box { display: inline-flex; align-items: stretch; border: 1.5px solid #173B78; min-width: 280px; }
    .amt-lbl { background: #173B78; color: #FFFFFF; font-weight: 800; font-size: 13px; padding: 9px 16px; display: flex; align-items: center; }
    .amt-val { padding: 9px 18px; font-size: 16px; font-weight: 800; color: #0F172A; flex: 1; }
    .note { margin-top: 10px; font-size: 10.5px; font-style: italic; color: #475569; }
    .sign-col { text-align: center; min-width: 170px; }
    .for-txt { font-size: 12px; font-weight: 700; color: #173B78; }
    .seal-img { display: block; width: 68px; height: 68px; object-fit: contain; margin: 8px auto 4px; }
    .auth-line { border-top: 1.5px solid #1E293B; padding-top: 5px; font-size: 12px; font-weight: 700; color: #1E293B; }
    .page-meta { display: flex; justify-content: space-between; margin-top: 16px; font-size: 10px; color: #64748B; }
  </style>
</head>
<body>
  <div class="frame">
    <div class="head">
      <div>
        <h1 class="issuer">${escapeHtml(issuerName.toUpperCase())}</h1>
        <div class="partner">${escapeHtml(partnerLine)}</div>
        <div class="address">${escapeHtml(addressLine)}</div>
      </div>
      <div class="copy-badge">${escapeHtml(copyLabel.toUpperCase())}</div>
    </div>

    <div class="subbar">
      <div><span class="lbl">Receipt No.:</span> ${escapeHtml(receipt.receiptNumber)}</div>
      <div class="center-title">MONEY RECEIPT</div>
      <div><span class="lbl">Date:</span> ${escapeHtml(receipt.receiptDate)}</div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="col-key">Particulars</th>
          <th>Details</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="col-key">Received With Thanks From</td>
          <td>${escapeHtml(receipt.receivedFrom)}</td>
        </tr>
        <tr>
          <td class="col-key">The Sum of Rupees (in Words)</td>
          <td>${escapeHtml(words)}</td>
        </tr>
        <tr>
          <td class="col-key">Towards / Particulars</td>
          <td>${escapeHtml(receipt.towards || '-')}</td>
        </tr>
        <tr>
          <td class="col-key">Payment Mode</td>
          <td><div class="modes-wrap">${modesHtml}</div></td>
        </tr>
        <tr>
          <td class="col-key">Transaction / Reference No.</td>
          <td>${escapeHtml(receipt.referenceNo || '-')}</td>
        </tr>
      </tbody>
    </table>

    <div class="bottom">
      <div>
        <div class="amt-box">
          <div class="amt-lbl">AMOUNT (&#8377;)</div>
          <div class="amt-val">${escapeHtml(amountFormatted)}</div>
        </div>
        <div class="note">${escapeHtml(footerNote)}</div>
      </div>

      <div class="sign-col">
        <div class="for-txt">For ${escapeHtml(issuerName.toUpperCase())}</div>
        <img src="${escapeHtml(sealUrl)}" alt="Seal" class="seal-img" />
        <div class="auth-line">Authorized Signatory</div>
      </div>
    </div>
  </div>
  <div class="page-meta">
    <div>${escapeHtml(
      issuerName === 'URBEE ASSOCIATES' ? 'Urbee Associates' : issuerName
    )} - Money Receipt No. ${escapeHtml(receipt.receiptNumber)}</div>
    <div>Page 1 of 1</div>
  </div>
</body>
</html>`;
}

export function openPrintableReceipt(receipt, settings) {
  if (typeof window === 'undefined') return;
  const origin = window.location.origin;
  const html = buildPrintableReceiptHtml(
    receipt,
    settings,
    `${origin}/company-seal.png`
  );
  const popup = window.open('', '_blank', 'width=900,height=780');
  if (!popup) return;
  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  popup.focus();
  setTimeout(() => {
    popup.print();
  }, 350);
}
