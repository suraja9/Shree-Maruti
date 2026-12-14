import * as XLSX from 'xlsx';
import { formatDateDDMMYYYY, pad2 } from './date';
import { fromPaise, toPaise } from './money';

function normalizeCellDate(val) {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return `${pad2(val.getDate())}/${pad2(val.getMonth() + 1)}/${val.getFullYear()}`;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${pad2(parsed.d)}/${pad2(parsed.m)}/${parsed.y}`;
    }
  }
  const str = String(val).trim();
  const ddmmyyyy = str.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if (ddmmyyyy) {
    return `${pad2(ddmmyyyy[1])}/${pad2(ddmmyyyy[2])}/${ddmmyyyy[3]}`;
  }
  const yyyymmdd = str.match(/^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})$/);
  if (yyyymmdd) {
    return `${pad2(yyyymmdd[3])}/${pad2(yyyymmdd[2])}/${yyyymmdd[1]}`;
  }
  return formatDateDDMMYYYY(str);
}

function parseAmount(val) {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const cleaned = String(val).replace(/,/g, '').replace(/[^\d.-]/g, '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function cleanHeader(val) {
  return String(val ?? '')
    .toLowerCase()
    .replace(/[.\s_-]+/g, ' ')
    .trim();
}

export function computeTaxableFromGross(grossAmount, taxConfig = {}) {
  const grossPaise = toPaise(grossAmount);
  const taxMode = taxConfig.taxMode === 'IGST' ? 'IGST' : 'CGST_SGST';
  const totalRate =
    taxMode === 'IGST'
      ? Number(taxConfig.igstRate ?? 18) || 0
      : (Number(taxConfig.cgstRate ?? 9) || 0) +
        (Number(taxConfig.sgstRate ?? 9) || 0);

  if (totalRate <= 0) return fromPaise(grossPaise).toFixed(2);
  const taxablePaise = Math.round((grossPaise * 100) / (100 + totalRate));
  return fromPaise(taxablePaise).toFixed(2);
}

export function parseBulkExcelWorkbook(workbook) {
  if (!workbook?.SheetNames?.length) {
    throw new Error('The uploaded Excel file has no readable worksheets.');
  }

  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    raw: true,
    defval: '',
  });

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('The uploaded Excel sheet is empty.');
  }

  // 1. Detect Tally Ledger / Voucher header (Date | Particulars... | Vch Type | Vch No. | Debit | Credit)
  for (let r = 0; r < Math.min(rows.length, 15); r += 1) {
    const hdr = rows[r].map(cleanHeader);
    const dateIdx = hdr.findIndex((h) => h === 'date' || h.includes('vch date'));
    const partIdx = hdr.findIndex((h) => h.includes('particular'));
    const vchTypeIdx = hdr.findIndex((h) => h.includes('vch type') || h.includes('voucher type'));
    const vchNoIdx = hdr.findIndex(
      (h) => h.includes('vch no') || h.includes('voucher no') || h.includes('inv no') || h.includes('invoice no')
    );
    const debitIdx = hdr.findIndex((h) => h === 'debit' || h.startsWith('dr'));
    const creditIdx = hdr.findIndex((h) => h === 'credit' || h.startsWith('cr'));

    if (
      dateIdx !== -1 &&
      (vchNoIdx !== -1 || partIdx !== -1) &&
      (debitIdx !== -1 || creditIdx !== -1)
    ) {
      // Particulars often spans multiple merged columns (e.g. B & C before Vch Type)
      let partEndIdx = partIdx;
      if (partIdx !== -1) {
        const nextKnownCols = [vchTypeIdx, vchNoIdx, debitIdx, creditIdx].filter(
          (i) => i > partIdx
        );
        const minAfter =
          nextKnownCols.length > 0 ? Math.min(...nextKnownCols) - 1 : partIdx;
        partEndIdx = Math.max(partIdx, minAfter);
      }

      const salesInvoices = [];
      const receipts = [];

      for (let i = r + 1; i < rows.length; i += 1) {
        const row = rows[i];
        if (!row || row.every((cell) => String(cell ?? '').trim() === '')) continue;

        const dateStr = normalizeCellDate(row[dateIdx]);
        const vchType = vchTypeIdx !== -1 ? String(row[vchTypeIdx] ?? '').trim() : '';
        const vchNo = vchNoIdx !== -1 ? String(row[vchNoIdx] ?? '').trim() : '';
        const debit = debitIdx !== -1 ? parseAmount(row[debitIdx]) : 0;
        const credit = creditIdx !== -1 ? parseAmount(row[creditIdx]) : 0;

        const partCells = [];
        if (partIdx !== -1) {
          for (let c = partIdx; c <= partEndIdx; c += 1) {
            const txt = String(row[c] ?? '').trim();
            if (txt) partCells.push(txt);
          }
        }
        const particulars = partCells.join(' - ');
        const subLabel = partCells.length > 1 ? partCells.slice(1).join(' ') : particulars;

        if (!dateStr && !vchNo && debit <= 0 && credit <= 0) continue;
        // Skip Tally "Total" / "Closing Balance" footer rows
        if (
          /^(total|opening balance|closing balance)/i.test(particulars) ||
          /^(total|opening balance|closing balance)/i.test(vchType)
        ) {
          continue;
        }

        if (debit > 0) {
          salesInvoices.push({
            rowNumber: i + 1,
            date: dateStr,
            particulars: particulars || 'SALES',
            subLabel: subLabel || 'COURIER CHARGES',
            vchType: vchType || 'SALES ST',
            voucherNo: vchNo,
            amount: debit,
          });
        } else if (credit > 0) {
          receipts.push({
            rowNumber: i + 1,
            date: dateStr,
            particulars: particulars || 'PAYMENT',
            modeHint: partCells[0] || 'BANK TRANSFER',
            vchType: vchType || 'RECEIPT',
            reference: vchNo,
            amount: credit,
          });
        }
      }

      if (salesInvoices.length === 0 && receipts.length === 0) {
        throw new Error('Detected Tally ledger format, but no Debit or Credit rows were found.');
      }

      return {
        format: 'TALLY_VOUCHER',
        salesInvoices,
        receipts,
        shipments: [],
      };
    }
  }

  // 2. Fallback: Shipment Rows format (Date | Docket No | Weight | Destination | Mode | Remarks | Amount)
  for (let r = 0; r < Math.min(rows.length, 15); r += 1) {
    const hdr = rows[r].map(cleanHeader);
    const docketIdx = hdr.findIndex((h) => h.includes('docket') || h.includes('awb'));
    const amtIdx = hdr.findIndex((h) => h.includes('amount') || h.includes('amt') || h.includes('debit'));
    if (docketIdx !== -1 && amtIdx !== -1) {
      const dateIdx = hdr.findIndex((h) => h.includes('date'));
      const wtIdx = hdr.findIndex((h) => h.includes('weight') || h === 'wt');
      const destIdx = hdr.findIndex((h) => h.includes('dest'));
      const modeIdx = hdr.findIndex((h) => h.includes('mode'));
      const remIdx = hdr.findIndex((h) => h.includes('remark') || h.includes('type'));

      const shipments = [];
      for (let i = r + 1; i < rows.length; i += 1) {
        const row = rows[i];
        if (!row || row.every((cell) => String(cell ?? '').trim() === '')) continue;
        const docketNumber = String(row[docketIdx] ?? '').trim().toUpperCase();
        const amount = parseAmount(row[amtIdx]);
        if (!docketNumber || amount <= 0) continue;

        const rawMode = modeIdx !== -1 ? String(row[modeIdx] ?? '').trim().toUpperCase() : 'SURFACE';
        const rawRem = remIdx !== -1 ? String(row[remIdx] ?? '').trim().toUpperCase() : 'NON DOX';
        const wt = wtIdx !== -1 ? parseAmount(row[wtIdx]) : 1;

        shipments.push({
          id: `shp-imp-${Date.now()}-${i}`,
          serialNumber: shipments.length + 1,
          date: dateIdx !== -1 ? normalizeCellDate(row[dateIdx]) : formatDateDDMMYYYY(new Date()),
          docketNumber,
          weight: (wt > 0 ? wt : 1).toFixed(2),
          destination: destIdx !== -1 ? String(row[destIdx] ?? 'LOCAL').trim().toUpperCase() || 'LOCAL' : 'LOCAL',
          mode: rawMode === 'AIR' ? 'AIR' : 'SURFACE',
          remarks: rawRem === 'DOX' ? 'DOX' : 'NON DOX',
          amount: amount.toFixed(2),
        });
      }

      if (shipments.length === 0) {
        throw new Error('Detected shipment sheet format, but no valid rows with Docket No and Amount > 0 were found.');
      }

      return {
        format: 'SHIPMENTS',
        salesInvoices: [],
        receipts: [],
        shipments,
      };
    }
  }

  throw new Error(
    'Unrecognized Excel format. Expected columns: Date, Particulars, Vch Type, Vch No., Debit, Credit (or Shipment columns: Date, Docket No, Weight, Destination, Mode, Remarks, Amount).'
  );
}

export function downloadSampleTallyExcel() {
  const aoa = [
    ['Date', 'Particulars', '', 'Vch Type', 'Vch No.', 'Debit', 'Credit'],
    ['01-11-2026', 'SALES', 'OCT SALES', 'SALES ST', 'CR/BEL/0041', 39966.6, ''],
    ['07-11-2026', 'BANDHAN BANK', 'PAYMENT', 'RECEIPT', 'FDRLN52026110733802129', '', 14966],
    ['07-11-2026', 'BANDHAN BANK', 'PAYMENT', 'RECEIPT', 'FDRLN52026110733799972', '', 25000],
    ['01-12-2026', 'SALES', 'NOV SALES', 'SALES ST', 'CR/BEL/0048', 23021.8, ''],
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [{ s: { r: 0, c: 1 }, e: { r: 0, c: 2 } }];
  ws['!cols'] = [
    { wch: 13 },
    { wch: 16 },
    { wch: 14 },
    { wch: 12 },
    { wch: 24 },
    { wch: 12 },
    { wch: 12 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'VoucherImport');
  XLSX.writeFile(wb, 'shree_maruti_bulk_invoice_template.xlsx');
}
