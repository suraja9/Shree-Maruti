import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOGO_PATH = path.resolve(__dirname, '../assets/company-logo.png');
const SEAL_PATH = path.resolve(__dirname, '../assets/company-seal.png');

function fmtNum(val) {
  const num = Number(val) || 0;
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function drawTableRow(doc, y, rowHeight, cols, cells, options = {}) {
  const {
    bg = null,
    borderColor = '#CBD5E1',
    font = 'Helvetica',
    fontSize = 8,
    textColor = '#1E293B',
  } = options;

  let x = cols.startX;
  const totalWidth = cols.widths.reduce((a, b) => a + b, 0);

  if (bg) {
    doc.save().rect(x, y, totalWidth, rowHeight).fill(bg).restore();
  }
  doc
    .save()
    .lineWidth(0.5)
    .strokeColor(borderColor)
    .rect(x, y, totalWidth, rowHeight)
    .stroke()
    .restore();

  doc.font(font).fontSize(fontSize).fillColor(textColor);

  cells.forEach((cell, idx) => {
    const w = cols.widths[idx];
    if (idx > 0) {
      doc
        .save()
        .lineWidth(0.5)
        .strokeColor(borderColor)
        .moveTo(x, y)
        .lineTo(x, y + rowHeight)
        .stroke()
        .restore();
    }
    const align = cols.aligns[idx] || 'left';
    const text = String(cell ?? '');
    doc.text(text, x + 4, y + Math.max(3, (rowHeight - fontSize) / 2 - 1), {
      width: Math.max(4, w - 8),
      align,
      lineBreak: false,
      ellipsis: true,
    });
    x += w;
  });
}

export function buildInvoicePdfBuffer(invoice, settings = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 32,
      info: {
        Title: `Tax Invoice - ${invoice.invoiceNumber || ''}`,
        Author: settings?.company?.businessName || 'Urbee Associates',
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const company = settings?.company || {};
    const bank = settings?.bank || {};
    const businessTitle = company.businessName || 'SHREE MARUTI';
    const partnerTitle = company.channelPartner || '';
    const headingLine =
      partnerTitle && partnerTitle.toUpperCase() !== businessTitle.toUpperCase()
        ? `${businessTitle} : ${partnerTitle}`
        : businessTitle;

    const left = 32;
    const pageW = doc.page.width;
    const contentW = pageW - left * 2; // ~531pt
    const bottomLimit = doc.page.height - 46;

    // 1. HEADER BOX
    let y = 30;
    doc.save().rect(left, y, contentW, 24).fill('#173B78').restore();
    doc
      .font('Helvetica-Bold')
      .fontSize(12)
      .fillColor('#FFFFFF')
      .text('TAX INVOICE', left, y + 6, { width: contentW, align: 'center' });

    const blockTop = y + 24;
    let blockY = blockTop + 8;
    if (fs.existsSync(LOGO_PATH)) {
      try {
        doc.image(LOGO_PATH, (pageW - 44) / 2, blockY, { height: 44 });
        blockY += 48;
      } catch {
        // ignore invalid image
      }
    }
    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor('#0F172A')
      .text(headingLine.toUpperCase(), left + 10, blockY, {
        width: contentW - 20,
        align: 'center',
      });
    blockY = doc.y + 2;
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#334155')
      .text(String(company.address || '').toUpperCase(), left + 12, blockY, {
        width: contentW - 24,
        align: 'center',
      });
    blockY = doc.y + 2;
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor('#1E293B')
      .text(
        `GSTIN No: ${company.gstin || ''}  |  Company's PAN: ${company.pan || ''}`,
        left + 10,
        blockY,
        { width: contentW - 20, align: 'center' }
      );
    const headerBottom = doc.y + 8;
    doc
      .save()
      .lineWidth(0.75)
      .strokeColor('#CBD5E1')
      .rect(left, y, contentW, headerBottom - y)
      .stroke()
      .restore();

    // 2. BILL TO + INVOICE DETAILS GRID
    y = headerBottom + 10;
    const colW = contentW / 2;
    const hasPeriod = Boolean(invoice.billingPeriodFrom || invoice.billingPeriodTo);
    const periodText =
      invoice.billingPeriodFrom && invoice.billingPeriodTo
        ? `${invoice.billingPeriodFrom} to ${invoice.billingPeriodTo}`
        : invoice.billingPeriodFrom || invoice.billingPeriodTo || '';

    const addrHeight = doc.heightOfString(String(invoice.customerAddress || ''), {
      width: colW - 18,
    });
    const infoBoxH = Math.max(82, 48 + addrHeight + (hasPeriod ? 14 : 0));

    doc
      .save()
      .rect(left, y, contentW, infoBoxH)
      .fill('#F8FAFC')
      .lineWidth(0.75)
      .strokeColor('#CBD5E1')
      .rect(left, y, contentW, infoBoxH)
      .stroke()
      .moveTo(left + colW, y)
      .lineTo(left + colW, y + infoBoxH)
      .stroke()
      .restore();

    // Left: Bill To
    let ly = y + 8;
    doc
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .fillColor('#475569')
      .text('BILL TO', left + 9, ly);
    ly += 11;
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#0F172A')
      .text(String(invoice.customerName || ''), left + 9, ly, {
        width: colW - 18,
      });
    ly = doc.y + 2;
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#334155')
      .text(String(invoice.customerAddress || ''), left + 9, ly, {
        width: colW - 18,
      });
    ly = doc.y + 3;
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#334155')
      .text(`GSTIN: ${invoice.customerGstin || 'N/A'}`, left + 9, ly, {
        width: colW - 18,
      });
    ly = doc.y + 2;
    doc.text(`Place of Supply: ${invoice.placeOfSupply || ''}`, left + 9, ly, {
      width: colW - 18,
    });

    // Right: Invoice Details
    let ry = y + 8;
    const rx = left + colW + 10;
    const rW = colW - 20;
    doc
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .fillColor('#475569')
      .text('INVOICE DETAILS', rx, ry);
    ry += 13;

    const kvRows = [
      ['Invoice No:', invoice.invoiceNumber || ''],
      ['Dated:', invoice.invoiceDate || ''],
    ];
    if (hasPeriod) {
      kvRows.push(['Billing Period:', periodText]);
    }
    kvRows.push(['HSN/SAC Code:', invoice.hsnSac || '996812']);

    for (const [k, v] of kvRows) {
      doc.font('Helvetica').fontSize(8.2).fillColor('#475569').text(k, rx, ry, {
        width: 85,
      });
      doc
        .font('Helvetica-Bold')
        .fontSize(8.2)
        .fillColor('#0F172A')
        .text(String(v), rx + 85, ry, { width: rW - 85, align: 'right' });
      ry += 14;
    }

    // 3. SHIPMENTS TABLE
    y += infoBoxH + 10;
    // Total widths = 531
    const cols = {
      startX: left,
      widths: [32, 62, 102, 46, 98, 56, 62, 73],
      aligns: ['center', 'center', 'left', 'center', 'left', 'center', 'center', 'right'],
    };
    const headerCells = [
      'SL.',
      'DATE',
      'DOCKET NO.',
      'WT (KG)',
      'DESTINATION',
      'MODE',
      'REMARKS',
      'AMT (Rs.)',
    ];
    const rowH = 18;
    const hdrH = 22;

    const renderHeader = (topY) => {
      drawTableRow(doc, topY, hdrH, cols, headerCells, {
        bg: '#173B78',
        borderColor: '#173B78',
        font: 'Helvetica-Bold',
        fontSize: 7.5,
        textColor: '#FFFFFF',
      });
      return topY + hdrH;
    };

    y = renderHeader(y);
    const shipments = Array.isArray(invoice.shipments) ? invoice.shipments : [];

    if (shipments.length === 0) {
      drawTableRow(
        doc,
        y,
        22,
        { startX: left, widths: [contentW], aligns: ['center'] },
        ['No shipment entries added.'],
        { font: 'Helvetica-Oblique', textColor: '#64748B' }
      );
      y += 22;
    } else {
      shipments.forEach((s, idx) => {
        if (y + rowH > bottomLimit) {
          doc.addPage();
          y = renderHeader(32);
        }
        drawTableRow(
          doc,
          y,
          rowH,
          cols,
          [
            s.serialNumber ?? idx + 1,
            s.date || '',
            s.docketNumber || '',
            s.weight || '',
            s.destination || '',
            s.mode || '',
            s.remarks || '',
            fmtNum(s.amount),
          ],
          {
            bg: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF',
            font: 'Helvetica',
            fontSize: 7.8,
          }
        );
        y += rowH;
      });
    }

    // 4. SUMMARY & GST ROWS
    const sumCols = {
      startX: left,
      widths: [contentW - 73, 73],
      aligns: ['center', 'right'],
    };
    const fuelVal = Number(invoice.fuelCharges) || 0;
    const freightVal =
      invoice.freightAmount != null
        ? Number(invoice.freightAmount)
        : Math.max(0, Number(invoice.taxableValue || 0) - fuelVal);

    const summaryRows = [];
    if (fuelVal > 0) {
      summaryRows.push(['Shipment Freight', fmtNum(freightVal), false]);
      const fuelLabel =
        invoice.fuelChargeType === 'PERCENT' && Number(invoice.fuelChargeRate) > 0
          ? `Add Fuel Charges (${invoice.fuelChargeRate}%)`
          : 'Add Fuel Charges';
      summaryRows.push([fuelLabel, fmtNum(fuelVal), false]);
    }
    summaryRows.push(['Taxable Value', fmtNum(invoice.taxableValue), false]);
    if (invoice.taxMode === 'IGST') {
      summaryRows.push([
        `ADD IGST @ ${invoice.igstRate}%`,
        fmtNum(invoice.igstAmount),
        false,
      ]);
    } else {
      summaryRows.push([
        `ADD CGST @ ${invoice.cgstRate}%`,
        fmtNum(invoice.cgstAmount),
        false,
      ]);
      summaryRows.push([
        `ADD SGST @ ${invoice.sgstRate}%`,
        fmtNum(invoice.sgstAmount),
        false,
      ]);
    }
    summaryRows.push(['Total (Rs.)', fmtNum(invoice.grandTotal), true]);

    for (const [label, val, isTotal] of summaryRows) {
      if (y + rowH > bottomLimit) {
        doc.addPage();
        y = 32;
      }
      drawTableRow(
        doc,
        y,
        isTotal ? 21 : rowH,
        isTotal
          ? { startX: left, widths: [contentW - 73, 73], aligns: ['right', 'right'] }
          : sumCols,
        [label, val],
        {
          bg: isTotal ? '#F1F5F9' : '#FFFFFF',
          borderColor: isTotal ? '#94A3B8' : '#CBD5E1',
          font: 'Helvetica-Bold',
          fontSize: isTotal ? 9.2 : 8.2,
          textColor: '#0F172A',
        }
      );
      y += isTotal ? 21 : rowH;
    }

    // 5. BANK DETAILS & AUTHORISED SIGNATORY BLOCK
    const bottomBlockH = 122;
    if (y + 12 + bottomBlockH > doc.page.height - 32) {
      doc.addPage();
      y = 32;
    } else {
      y += 12;
    }

    const bankW = Math.round(contentW * 0.56);
    const signW = contentW - bankW;

    doc
      .save()
      .rect(left, y, bankW, bottomBlockH)
      .fill('#F8FAFC')
      .lineWidth(0.75)
      .strokeColor('#CBD5E1')
      .rect(left, y, contentW, bottomBlockH)
      .stroke()
      .moveTo(left + bankW, y)
      .lineTo(left + bankW, y + bottomBlockH)
      .stroke()
      .restore();

    let by = y + 9;
    doc
      .font('Helvetica-Bold')
      .fontSize(8.2)
      .fillColor('#173B78')
      .text("COMPANY'S BANK DETAILS", left + 10, by);
    by += 14;
    const bankPairs = [
      ['Account Name:', bank.accountName || businessTitle],
      ['Bank Name:', bank.bankName || 'HDFC BANK'],
      ['Branch:', bank.branch || 'BELTOLA'],
      ['A/c No.:', bank.accountNumber || ''],
      ['IFSC Code:', bank.ifsc || ''],
    ];
    for (const [k, v] of bankPairs) {
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#334155').text(k, left + 10, by, {
        width: 82,
      });
      doc.font('Helvetica').fontSize(8).fillColor('#1E293B').text(String(v), left + 92, by, {
        width: bankW - 102,
      });
      by += 13;
    }
    doc
      .font('Helvetica')
      .fontSize(7.2)
      .fillColor('#475569')
      .text(
        company.termsNote || 'Subject to Guwahati Jurisdiction. E. & O.E.',
        left + 10,
        y + bottomBlockH - 18,
        { width: bankW - 20 }
      );

    // Right: Signatory + Seal
    const sx = left + bankW + 8;
    const sW = signW - 16;
    doc
      .font('Helvetica-Bold')
      .fontSize(8.8)
      .fillColor('#0F172A')
      .text(`For ${businessTitle.toUpperCase()}`, sx, y + 10, {
        width: sW,
        align: 'center',
      });

    if (fs.existsSync(SEAL_PATH)) {
      try {
        doc.image(SEAL_PATH, left + bankW + (signW - 64) / 2, y + 26, {
          width: 64,
          height: 64,
        });
      } catch {
        // ignore invalid seal image
      }
    }

    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor('#1E293B')
      .text('Authorised Signatory', sx, y + bottomBlockH - 20, {
        width: sW,
        align: 'center',
      });

    doc.end();
  });
}
