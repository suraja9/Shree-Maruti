import nodemailer from 'nodemailer';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let cachedTransporter = null;

function getMailConfig() {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim();
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const from = (process.env.MAIL_FROM || (user ? `Urbee Associates <${user}>` : '')).trim();
  return { user, pass, host, port, from };
}

export function isMailerConfigured() {
  const { user, pass } = getMailConfig();
  return Boolean(user && pass);
}

function getTransporter() {
  const { user, pass, host, port } = getMailConfig();
  if (!user || !pass) {
    throw new Error('SMTP mail credentials are not configured on the server.');
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }
  return cachedTransporter;
}

export async function verifyMailerConnection() {
  const transporter = getTransporter();
  await transporter.verify();
  return true;
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtInr(val) {
  const num = Number(val) || 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export async function sendInvoicePdfEmail({
  to,
  cc = '',
  subject,
  message,
  invoice,
  settings = {},
  pdfBuffer,
}) {
  const recipients = String(to || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (recipients.length === 0 || recipients.some((r) => !EMAIL_RE.test(r))) {
    throw new Error('Please provide a valid recipient email address.');
  }

  const ccList = String(cc || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (ccList.some((r) => !EMAIL_RE.test(r))) {
    throw new Error('Please provide a valid CC email address.');
  }

  const { from } = getMailConfig();
  const businessName = settings?.company?.businessName || 'Urbee Associates';
  const bank = settings?.bank || {};
  const safeInvNo = String(invoice.invoiceNumber || 'Invoice').replace(
    /[^a-zA-Z0-9_-]/g,
    '_'
  );

  const finalSubject =
    String(subject || '').trim() ||
    `Tax Invoice ${invoice.invoiceNumber} — ${businessName}`;

  const customNote = String(message || '').trim();
  const periodLine =
    invoice.billingPeriodFrom || invoice.billingPeriodTo
      ? `${invoice.billingPeriodFrom || ''} to ${invoice.billingPeriodTo || ''}`.trim()
      : '';

  const textBody = [
    `Dear ${invoice.customerName || 'Customer'},`,
    '',
    customNote || `Please find attached Tax Invoice ${invoice.invoiceNumber} dated ${invoice.invoiceDate}.`,
    '',
    `Invoice Number: ${invoice.invoiceNumber}`,
    `Invoice Date: ${invoice.invoiceDate}`,
    periodLine ? `Billing Period: ${periodLine}` : null,
    `Total Amount: ${fmtInr(invoice.grandTotal)}`,
    '',
    bank.bankName ? `Bank: ${bank.bankName} (${bank.branch || ''}) | A/c: ${bank.accountNumber || ''} | IFSC: ${bank.ifsc || ''}` : null,
    '',
    `Regards,`,
    businessName,
    settings?.company?.channelPartner || '',
  ]
    .filter((x) => x !== null)
    .join('\n');

  const htmlBody = `
  <div style="font-family:Arial,Helvetica,sans-serif;color:#1E293B;max-width:600px;margin:0 auto;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
    <div style="background:#173B78;padding:18px 24px;color:#FFFFFF;">
      <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#CBD5E1;font-weight:700;">Tax Invoice</div>
      <div style="font-size:18px;font-weight:700;margin-top:4px;">${escapeHtml(businessName)}</div>
    </div>
    <div style="padding:22px 24px;background:#FFFFFF;">
      <p style="margin:0 0 12px;font-size:14px;">Dear <strong>${escapeHtml(invoice.customerName || 'Customer')}</strong>,</p>
      <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#334155;">
        ${escapeHtml(
          customNote ||
            `Please find attached your Tax Invoice ${invoice.invoiceNumber} dated ${invoice.invoiceDate}.`
        ).replace(/\n/g, '<br/>')}
      </p>
      <table style="width:100%;border-collapse:collapse;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;font-size:13px;margin-bottom:16px;">
        <tr>
          <td style="padding:8px 12px;color:#64748B;">Invoice Number</td>
          <td style="padding:8px 12px;text-align:right;font-weight:700;color:#173B78;">${escapeHtml(invoice.invoiceNumber)}</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;border-top:1px solid #E2E8F0;color:#64748B;">Invoice Date</td>
          <td style="padding:8px 12px;border-top:1px solid #E2E8F0;text-align:right;font-weight:600;">${escapeHtml(invoice.invoiceDate)}</td>
        </tr>
        ${
          periodLine
            ? `<tr>
                <td style="padding:8px 12px;border-top:1px solid #E2E8F0;color:#64748B;">Billing Period</td>
                <td style="padding:8px 12px;border-top:1px solid #E2E8F0;text-align:right;font-weight:600;">${escapeHtml(periodLine)}</td>
              </tr>`
            : ''
        }
        <tr>
          <td style="padding:10px 12px;border-top:1px solid #E2E8F0;color:#0F172A;font-weight:700;">Total Amount</td>
          <td style="padding:10px 12px;border-top:1px solid #E2E8F0;text-align:right;font-weight:800;font-size:15px;color:#16804A;">${escapeHtml(fmtInr(invoice.grandTotal))}</td>
        </tr>
      </table>
      ${
        bank.bankName
          ? `<div style="font-size:12px;color:#475569;background:#F8FAFC;padding:10px 12px;border-radius:8px;border:1px solid #E2E8F0;">
               <strong>Bank Details:</strong> ${escapeHtml(bank.bankName)} (${escapeHtml(bank.branch || '')}) • A/c: ${escapeHtml(bank.accountNumber || '')} • IFSC: ${escapeHtml(bank.ifsc || '')}
             </div>`
          : ''
      }
      <p style="margin:18px 0 0;font-size:12px;color:#64748B;">
        Regards,<br/>
        <strong style="color:#0F172A;">${escapeHtml(businessName)}</strong><br/>
        ${escapeHtml(settings?.company?.channelPartner || '')}
      </p>
    </div>
  </div>`;

  const transporter = getTransporter();
  const info = await transporter.sendMail({
    from,
    to: recipients.join(', '),
    cc: ccList.length > 0 ? ccList.join(', ') : undefined,
    subject: finalSubject,
    text: textBody,
    html: htmlBody,
    attachments: [
      {
        filename: `Tax_Invoice_${safeInvNo}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  });

  return {
    messageId: info.messageId,
    accepted: info.accepted,
    to: recipients.join(', '),
  };
}

const MODE_LABELS = {
  UPI: 'UPI',
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  OTHER: 'Other',
};

export async function sendMoneyReceiptPdfEmail({
  to,
  cc = '',
  subject,
  message,
  receipt,
  settings = {},
  pdfBuffer,
}) {
  const recipients = String(to || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (recipients.length === 0 || recipients.some((r) => !EMAIL_RE.test(r))) {
    throw new Error('Please provide a valid recipient email address.');
  }

  const ccList = String(cc || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (ccList.some((r) => !EMAIL_RE.test(r))) {
    throw new Error('Please provide a valid CC email address.');
  }

  const { from } = getMailConfig();
  const issuerName =
    settings?.receipt?.issuerName ||
    settings?.company?.businessName ||
    'Urbee Associates';
  const partnerLine =
    settings?.receipt?.channelPartnerLine ||
    settings?.company?.channelPartner ||
    'Authorized Channel Partner of Shree Maruti Courier';
  const safeNo = String(receipt.receiptNumber || 'Receipt').replace(
    /[^a-zA-Z0-9_-]/g,
    '_'
  );
  const modeLabel = MODE_LABELS[receipt.paymentMode] || receipt.paymentMode || 'UPI';

  const finalSubject =
    String(subject || '').trim() ||
    `Money Receipt No. ${receipt.receiptNumber} - ${issuerName}`;

  const customNote = String(message || '').trim();

  const textBody = [
    `Dear ${receipt.receivedFrom || 'Customer'},`,
    '',
    customNote ||
      `Thank you for your payment. Please find attached Money Receipt No. ${receipt.receiptNumber} dated ${receipt.receiptDate}.`,
    '',
    `Receipt Number: ${receipt.receiptNumber}`,
    `Receipt Date: ${receipt.receiptDate}`,
    `Amount Received: ${fmtInr(receipt.amount)}`,
    receipt.towards ? `Towards: ${receipt.towards}` : null,
    `Payment Mode: ${modeLabel}`,
    receipt.referenceNo ? `Transaction / Ref No.: ${receipt.referenceNo}` : null,
    '',
    'Regards,',
    issuerName,
    partnerLine,
  ]
    .filter((x) => x !== null)
    .join('\n');

  const htmlBody = `
  <div style="font-family:Arial,Helvetica,sans-serif;color:#1E293B;max-width:600px;margin:0 auto;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
    <div style="background:#173B78;padding:18px 24px;color:#FFFFFF;">
      <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#CBD5E1;font-weight:700;">Money Receipt</div>
      <div style="font-size:18px;font-weight:700;margin-top:4px;">${escapeHtml(issuerName)}</div>
    </div>
    <div style="padding:22px 24px;background:#FFFFFF;">
      <p style="margin:0 0 12px;font-size:14px;">Dear <strong>${escapeHtml(receipt.receivedFrom || 'Customer')}</strong>,</p>
      <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#334155;">
        ${escapeHtml(
          customNote ||
            `Thank you for your payment. Please find attached Money Receipt No. ${receipt.receiptNumber} dated ${receipt.receiptDate}.`
        ).replace(/\n/g, '<br/>')}
      </p>
      <table style="width:100%;border-collapse:collapse;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;font-size:13px;margin-bottom:16px;">
        <tr>
          <td style="padding:8px 12px;color:#64748B;">Receipt No.</td>
          <td style="padding:8px 12px;text-align:right;font-weight:700;color:#173B78;">${escapeHtml(receipt.receiptNumber)}</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;border-top:1px solid #E2E8F0;color:#64748B;">Date</td>
          <td style="padding:8px 12px;border-top:1px solid #E2E8F0;text-align:right;font-weight:600;">${escapeHtml(receipt.receiptDate)}</td>
        </tr>
        ${
          receipt.towards
            ? `<tr>
                <td style="padding:8px 12px;border-top:1px solid #E2E8F0;color:#64748B;">Towards</td>
                <td style="padding:8px 12px;border-top:1px solid #E2E8F0;text-align:right;font-weight:600;">${escapeHtml(receipt.towards)}</td>
              </tr>`
            : ''
        }
        <tr>
          <td style="padding:8px 12px;border-top:1px solid #E2E8F0;color:#64748B;">Payment Mode</td>
          <td style="padding:8px 12px;border-top:1px solid #E2E8F0;text-align:right;font-weight:600;">${escapeHtml(modeLabel)}${receipt.referenceNo ? ` (${escapeHtml(receipt.referenceNo)})` : ''}</td>
        </tr>
        <tr>
          <td style="padding:10px 12px;border-top:1px solid #E2E8F0;color:#0F172A;font-weight:700;">Amount Received</td>
          <td style="padding:10px 12px;border-top:1px solid #E2E8F0;text-align:right;font-weight:800;font-size:15px;color:#16804A;">${escapeHtml(fmtInr(receipt.amount))}</td>
        </tr>
      </table>
      <p style="margin:18px 0 0;font-size:12px;color:#64748B;">
        Regards,<br/>
        <strong style="color:#0F172A;">${escapeHtml(issuerName)}</strong><br/>
        ${escapeHtml(partnerLine)}
      </p>
    </div>
  </div>`;

  const transporter = getTransporter();
  const info = await transporter.sendMail({
    from,
    to: recipients.join(', '),
    cc: ccList.length > 0 ? ccList.join(', ') : undefined,
    subject: finalSubject,
    text: textBody,
    html: htmlBody,
    attachments: [
      {
        filename: `Money_Receipt_${safeNo}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  });

  return {
    messageId: info.messageId,
    accepted: info.accepted,
    to: recipients.join(', '),
  };
}
