import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import { numberToIndianWords } from './billing.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SEAL_PATH = path.resolve(__dirname, '../assets/company-seal.png');

const PAYMENT_MODE_OPTIONS = [
  { key: 'UPI', label: 'UPI' },
  { key: 'CASH', label: 'Cash' },
  { key: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { key: 'CHEQUE', label: 'Cheque' },
  { key: 'OTHER', label: 'Other' },
];

function fmtAmount(val) {
  const num = Number(val) || 0;
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function drawCheckbox(doc, x, y, checked) {
  const size = 8.5;
  doc
    .save()
    .lineWidth(0.9)
    .strokeColor(checked ? '#173B78' : '#475569')
    .rect(x, y, size, size)
    .stroke();

  if (checked) {
    doc
      .lineWidth(1.3)
      .strokeColor('#173B78')
      .moveTo(x + 1.8, y + 4.5)
      .lineTo(x + 3.8, y + 6.6)
      .lineTo(x + 7.0, y + 2.0)
      .stroke();
  }
  doc.restore();
}

export function buildMoneyReceiptPdfBuffer(receipt, settings = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 42,
      info: {
        Title: `Money Receipt ${receipt.receiptNumber || ''} - ${
          settings?.receipt?.issuerName || 'Urbee Associates'
        }`,
        Author: settings?.receipt?.issuerName || 'Urbee Associates',
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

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

    const pageW = doc.page.width;
    const outerX = 48;
    const outerY = 48;
    const outerW = pageW - outerX * 2; // 499.28pt on A4
    const innerPad = 18;
    const innerX = outerX + innerPad;
    const innerW = outerW - innerPad * 2;

    // 1. HEADER INSIDE FRAME
    let y = outerY + 18;

    doc
      .font('Helvetica-Bold')
      .fontSize(17)
      .fillColor('#173B78')
      .text(issuerName.toUpperCase(), innerX, y, {
        width: innerW - 125,
      });

    // CUSTOMER COPY badge (top right)
    const badgeW = 104;
    const badgeH = 20;
    const badgeX = innerX + innerW - badgeW;
    doc
      .save()
      .lineWidth(1)
      .strokeColor('#173B78')
      .rect(badgeX, y + 2, badgeW, badgeH)
      .stroke()
      .restore();
    doc
      .font('Helvetica-Bold')
      .fontSize(8.2)
      .fillColor('#173B78')
      .text(copyLabel.toUpperCase(), badgeX, y + 8, {
        width: badgeW,
        align: 'center',
      });

    y += 23;
    doc
      .font('Helvetica-Bold')
      .fontSize(8.8)
      .fillColor('#334155')
      .text(partnerLine, innerX, y, { width: innerW - 115 });
    y += 13;
    doc
      .font('Helvetica')
      .fontSize(8.4)
      .fillColor('#334155')
      .text(addressLine, innerX, y, { width: innerW });

    y += 22;
    doc
      .save()
      .lineWidth(1.1)
      .strokeColor('#CBD5E1')
      .moveTo(innerX, y)
      .lineTo(innerX + innerW, y)
      .stroke()
      .restore();

    // 2. RECEIPT NO. | MONEY RECEIPT | DATE
    y += 12;
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#173B78')
      .text('Receipt No.: ', innerX, y + 1, { continued: true, lineBreak: false })
      .font('Helvetica')
      .fillColor('#0F172A')
      .text(String(receipt.receiptNumber || ''), { lineBreak: false });

    doc
      .font('Helvetica-Bold')
      .fontSize(13)
      .fillColor('#173B78')
      .text('MONEY RECEIPT', innerX, y - 1, {
        width: innerW,
        align: 'center',
        lineBreak: false,
      });

    const dateValStr = String(receipt.receiptDate || '');
    doc.font('Helvetica').fontSize(9.5);
    const valW = doc.widthOfString(dateValStr);
    doc.font('Helvetica-Bold').fontSize(9.5);
    const keyW = doc.widthOfString('Date: ');
    const dateStartX = innerX + innerW - keyW - valW;
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#173B78')
      .text('Date: ', dateStartX, y + 1, { continued: true, lineBreak: false })
      .font('Helvetica')
      .fillColor('#0F172A')
      .text(dateValStr, { lineBreak: false });

    // 3. PARTICULARS TABLE
    y += 28;
    const col1W = Math.round(innerW * 0.36);
    const col2W = innerW - col1W;
    const tableStartY = y;

    // Header Row
    const headerH = 26;
    doc
      .save()
      .rect(innerX, y, innerW, headerH)
      .fill('#F1F5F9')
      .lineWidth(0.6)
      .strokeColor('#CBD5E1')
      .rect(innerX, y, innerW, headerH)
      .stroke()
      .moveTo(innerX + col1W, y)
      .lineTo(innerX + col1W, y + headerH)
      .stroke()
      .restore();

    doc
      .font('Helvetica-Bold')
      .fontSize(9.2)
      .fillColor('#1E293B')
      .text('Particulars', innerX + 10, y + 8, { width: col1W - 16 })
      .text('Details', innerX + col1W + 10, y + 8, { width: col2W - 16 });
    y += headerH;

    const wordsText =
      String(receipt.amountInWords || '').trim() ||
      numberToIndianWords(receipt.amount || 0);

    const rows = [
      { label: 'Received With Thanks From', value: receipt.receivedFrom || '' },
      { label: 'The Sum of Rupees (in Words)', value: wordsText },
      { label: 'Towards / Particulars', value: receipt.towards || '-' },
      { label: 'Payment Mode', type: 'MODE', mode: receipt.paymentMode || 'UPI' },
      {
        label: 'Transaction / Reference No.',
        value: receipt.referenceNo || '-',
      },
    ];

    for (const row of rows) {
      let rowH = 30;
      if (row.type === 'MODE') {
        rowH = 44;
      } else {
        doc.font('Helvetica').fontSize(9.2);
        const textH = doc.heightOfString(String(row.value), {
          width: col2W - 20,
        });
        rowH = Math.max(30, textH + 18);
      }

      doc
        .save()
        .lineWidth(0.6)
        .strokeColor('#CBD5E1')
        .rect(innerX, y, innerW, rowH)
        .stroke()
        .moveTo(innerX + col1W, y)
        .lineTo(innerX + col1W, y + rowH)
        .stroke()
        .restore();

      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor('#334155')
        .text(row.label, innerX + 10, y + 10, { width: col1W - 18 });

      if (row.type === 'MODE') {
        const selectedMode = String(row.mode || 'UPI').toUpperCase();
        // First line: UPI, Cash, Bank Transfer, Cheque; Second line: Other
        const firstLine = PAYMENT_MODE_OPTIONS.slice(0, 4);
        let mx = innerX + col1W + 10;
        let my = y + 9;
        doc.font('Helvetica').fontSize(8.8).fillColor('#1E293B');
        for (const opt of firstLine) {
          const checked = selectedMode === opt.key;
          drawCheckbox(doc, mx, my, checked);
          doc.text(opt.label, mx + 12, my + 0.2, { lineBreak: false });
          mx += doc.widthOfString(opt.label) + 23;
        }
        // Second line: Other
        my += 17;
        mx = innerX + col1W + 10;
        drawCheckbox(doc, mx, my, selectedMode === 'OTHER');
        doc.text('Other', mx + 12, my + 0.2, { lineBreak: false });
      } else {
        doc
          .font('Helvetica')
          .fontSize(9.2)
          .fillColor('#0F172A')
          .text(String(row.value), innerX + col1W + 10, y + 10, {
            width: col2W - 20,
          });
      }

      y += rowH;
    }

    // 4. BOTTOM BLOCK: AMOUNT BOX + DISCLAIMER (LEFT) | SEAL + AUTHORIZED SIGNATORY (RIGHT)
    y += 18;

    // Right column signatory + seal
    const signAreaW = 148;
    const signX = innerX + innerW - signAreaW;
    doc
      .font('Helvetica-Bold')
      .fontSize(9.2)
      .fillColor('#173B78')
      .text(`For ${issuerName.toUpperCase()}`, signX, y, {
        width: signAreaW,
        align: 'center',
      });

    if (fs.existsSync(SEAL_PATH)) {
      try {
        doc.image(SEAL_PATH, signX + (signAreaW - 58) / 2, y + 16, {
          width: 58,
          height: 58,
        });
      } catch {
        // ignore missing/corrupt image
      }
    }

    // Left column Amount Box
    const amtY = y + 54;
    const amtLabelW = 92;
    const amtValW = 160;
    const amtH = 26;

    doc
      .save()
      .rect(innerX, amtY, amtLabelW, amtH)
      .fill('#173B78')
      .lineWidth(1.2)
      .strokeColor('#173B78')
      .rect(innerX, amtY, amtLabelW + amtValW, amtH)
      .stroke()
      .restore();

    doc
      .font('Helvetica-Bold')
      .fontSize(9.8)
      .fillColor('#FFFFFF')
      .text('AMOUNT (Rs.)', innerX, amtY + 8, {
        width: amtLabelW,
        align: 'center',
      });

    doc
      .font('Helvetica-Bold')
      .fontSize(12.2)
      .fillColor('#0F172A')
      .text(`${fmtAmount(receipt.amount)}/-`, innerX + amtLabelW + 12, amtY + 7, {
        width: amtValW - 20,
      });

    // Signatory horizontal line aligned with bottom of amount box + label below
    const signLineY = amtY + amtH + 2;
    doc
      .save()
      .lineWidth(1.1)
      .strokeColor('#1E293B')
      .moveTo(signX + 10, signLineY)
      .lineTo(signX + signAreaW - 10, signLineY)
      .stroke()
      .restore();

    doc
      .font('Helvetica-Bold')
      .fontSize(9.2)
      .fillColor('#1E293B')
      .text('Authorized Signatory', signX, signLineY + 6, {
        width: signAreaW,
        align: 'center',
      });

    // Disclaimer under Amount box
    doc
      .font('Helvetica-Oblique')
      .fontSize(8)
      .fillColor('#475569')
      .text(footerNote, innerX, amtY + amtH + 10, {
        width: innerW - signAreaW - 16,
      });

    const outerH = signLineY + 26 - outerY + 12;

    // Draw outer navy frame around the whole receipt
    doc
      .save()
      .lineWidth(1.6)
      .strokeColor('#173B78')
      .rect(outerX, outerY, outerW, outerH)
      .stroke()
      .restore();

    // 5. PAGE FOOTER
    const pageFooterY = doc.page.height - 56;
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#64748B')
      .text(
        `${issuerName === 'URBEE ASSOCIATES' ? 'Urbee Associates' : issuerName} - Money Receipt No. ${receipt.receiptNumber || ''}`,
        outerX,
        pageFooterY,
        { width: outerW * 0.7, lineBreak: false }
      )
      .text('Page 1 of 1', outerX, pageFooterY, {
        width: outerW,
        align: 'right',
        lineBreak: false,
      });

    doc.end();
  });
}
