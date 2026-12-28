const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function pad2(num) {
  return String(num).padStart(2, '0');
}

export function parseDDMMYYYY(str) {
  if (!str) return new Date();
  if (str instanceof Date) return str;
  const match = String(str).trim().match(/^(\d{2})[\/-](\d{2})[\/-](\d{4})$/);
  if (match) {
    return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  }
  const iso = String(str).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  }
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export function getMonthKey(dateInput) {
  const date = parseDDMMYYYY(dateInput);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function getMonthLabel(monthKey) {
  const [year, month] = String(monthKey || '').split('-');
  const idx = Number(month) - 1;
  if (idx < 0 || idx > 11) return monthKey;
  return `${MONTH_NAMES[idx]} ${year.slice(-2)}`;
}

export function toPaise(amount) {
  const num = Number(String(amount ?? '').replace(/,/g, '').trim());
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function fromPaise(paise) {
  return Math.round(paise) / 100;
}

export function percentOfPaise(basePaise, ratePercent) {
  const rate = Number(ratePercent);
  if (!Number.isFinite(rate) || rate <= 0) return 0;
  return Math.round((basePaise * rate) / 100);
}

export function calculateInvoiceTotals(shipments = [], taxConfig = {}) {
  const freightPaise = (shipments || []).reduce(
    (sum, row) => sum + toPaise(row.amount),
    0
  );
  const fuelType = taxConfig.fuelChargeType === 'PERCENT' ? 'PERCENT' : 'AMOUNT';
  const fuelEnabled =
    taxConfig.fuelChargeEnabled !== undefined
      ? Boolean(taxConfig.fuelChargeEnabled)
      : Number(taxConfig.fuelCharges ?? taxConfig.fuelChargeRate ?? 0) > 0;

  let fuelChargesPaise = 0;
  let fuelChargeRate = 0;
  if (fuelEnabled) {
    if (fuelType === 'PERCENT') {
      fuelChargeRate = Math.max(0, Number(taxConfig.fuelChargeRate ?? 0) || 0);
      fuelChargesPaise = percentOfPaise(freightPaise, fuelChargeRate);
    } else {
      fuelChargesPaise = Math.max(0, toPaise(taxConfig.fuelCharges ?? 0));
    }
  }

  const taxablePaise = freightPaise + fuelChargesPaise;
  const taxMode = taxConfig.taxMode === 'IGST' ? 'IGST' : 'CGST_SGST';

  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;

  if (taxMode === 'IGST') {
    igstPaise = percentOfPaise(taxablePaise, taxConfig.igstRate ?? 18);
  } else {
    cgstPaise = percentOfPaise(taxablePaise, taxConfig.cgstRate ?? 9);
    sgstPaise = percentOfPaise(taxablePaise, taxConfig.sgstRate ?? 9);
  }

  const totalTaxPaise = cgstPaise + sgstPaise + igstPaise;
  const grandTotalPaise = taxablePaise + totalTaxPaise;

  return {
    freightPaise,
    fuelChargesPaise,
    fuelChargeEnabled: fuelEnabled && fuelChargesPaise > 0,
    fuelChargeType: fuelType,
    fuelChargeRate,
    taxablePaise,
    cgstPaise,
    sgstPaise,
    igstPaise,
    totalTaxPaise,
    grandTotalPaise,
    freightAmount: fromPaise(freightPaise),
    fuelCharges: fromPaise(fuelChargesPaise),
    taxableValue: fromPaise(taxablePaise),
    cgstAmount: fromPaise(cgstPaise),
    sgstAmount: fromPaise(sgstPaise),
    igstAmount: fromPaise(igstPaise),
    totalTaxAmount: fromPaise(totalTaxPaise),
    grandTotal: fromPaise(grandTotalPaise),
  };
}

export function formatInvoiceNumber(prefix = 'CR/BEL/', sequence = 1, padding = 4) {
  return `${prefix}${String(sequence).padStart(Number(padding) || 4, '0')}`;
}

export function rebuildInvoiceDoc(raw) {
  const mergedTaxConfig = {
    ...(raw.taxConfig || {}),
    fuelChargeEnabled:
      raw.taxConfig?.fuelChargeEnabled ??
      raw.fuelChargeEnabled ??
      Number(raw.fuelCharges ?? raw.taxConfig?.fuelCharges ?? 0) > 0,
    fuelChargeType: raw.taxConfig?.fuelChargeType || raw.fuelChargeType || 'AMOUNT',
    fuelChargeRate: raw.taxConfig?.fuelChargeRate ?? raw.fuelChargeRate ?? 0,
    fuelCharges: raw.taxConfig?.fuelCharges ?? raw.fuelCharges ?? 0,
  };
  const totals = calculateInvoiceTotals(raw.shipments || [], mergedTaxConfig);
  const paymentStatus = raw.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID';
  return {
    ...raw,
    taxConfig: mergedTaxConfig,
    billingPeriodFrom: String(raw.billingPeriodFrom || '').trim(),
    billingPeriodTo: String(raw.billingPeriodTo || '').trim(),
    paymentStatus,
    paidAt: paymentStatus === 'PAID' ? raw.paidAt || new Date().toISOString() : null,
    ...totals,
    shipmentCount: Array.isArray(raw.shipments) ? raw.shipments.length : 0,
  };
}

export function computeDashboardSummary(invoices = [], customers = []) {
  const activeInvoices = invoices.filter((inv) => inv.status !== 'CANCELLED');
  const totalInvoicedPaise = activeInvoices.reduce(
    (sum, inv) => sum + (inv.grandTotalPaise ?? toPaise(inv.grandTotal)),
    0
  );

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
  const currentMonthPaise = activeInvoices
    .filter((inv) => getMonthKey(inv.invoiceDate) === currentMonthKey)
    .reduce((sum, inv) => sum + (inv.grandTotalPaise ?? toPaise(inv.grandTotal)), 0);

  const monthlyMap = {};
  const customerMap = {};

  for (const inv of activeInvoices) {
    const mKey = getMonthKey(inv.invoiceDate);
    if (!monthlyMap[mKey]) {
      monthlyMap[mKey] = {
        monthKey: mKey,
        label: getMonthLabel(mKey),
        revenuePaise: 0,
        taxablePaise: 0,
        gstPaise: 0,
        count: 0,
      };
    }
    monthlyMap[mKey].revenuePaise += inv.grandTotalPaise ?? toPaise(inv.grandTotal);
    monthlyMap[mKey].taxablePaise += inv.taxablePaise ?? toPaise(inv.taxableValue);
    monthlyMap[mKey].gstPaise += inv.totalTaxPaise ?? toPaise(inv.totalTaxAmount);
    monthlyMap[mKey].count += 1;

    const cust = inv.customerName || 'Unknown';
    if (!customerMap[cust]) {
      customerMap[cust] = { customerName: cust, revenuePaise: 0, invoiceCount: 0 };
    }
    customerMap[cust].revenuePaise += inv.grandTotalPaise ?? toPaise(inv.grandTotal);
    customerMap[cust].invoiceCount += 1;
  }

  const paidInvoices = activeInvoices.filter((inv) => inv.paymentStatus === 'PAID');
  const unpaidInvoices = activeInvoices.filter((inv) => inv.paymentStatus !== 'PAID');
  const paidPaise = paidInvoices.reduce(
    (sum, inv) => sum + (inv.grandTotalPaise ?? toPaise(inv.grandTotal)),
    0
  );
  const unpaidPaise = unpaidInvoices.reduce(
    (sum, inv) => sum + (inv.grandTotalPaise ?? toPaise(inv.grandTotal)),
    0
  );

  return {
    summary: {
      totalInvoicedAmount: fromPaise(totalInvoicedPaise),
      currentMonthInvoicedRevenue: fromPaise(currentMonthPaise),
      currentMonthLabel: getMonthLabel(currentMonthKey),
      totalInvoices: activeInvoices.length,
      totalCustomers: customers.filter((c) => c.isActive).length,
      paidAmount: fromPaise(paidPaise),
      unpaidAmount: fromPaise(unpaidPaise),
      paidCount: paidInvoices.length,
      unpaidCount: unpaidInvoices.length,
    },
    monthlyTrend: Object.values(monthlyMap)
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .map((m) => ({
        ...m,
        revenue: fromPaise(m.revenuePaise),
        taxable: fromPaise(m.taxablePaise),
        gst: fromPaise(m.gstPaise),
      })),
    customerRevenue: Object.values(customerMap)
      .sort((a, b) => b.revenuePaise - a.revenuePaise)
      .slice(0, 6)
      .map((c) => ({ ...c, revenue: fromPaise(c.revenuePaise) })),
    recentInvoices: [...invoices]
      .sort((a, b) => parseDDMMYYYY(b.invoiceDate) - parseDDMMYYYY(a.invoiceDate))
      .slice(0, 6),
  };
}

export function computeReportsData(invoices = [], fromDate = null, toDate = null) {
  const filtered = invoices.filter((inv) => {
    if (inv.status === 'CANCELLED') return false;
    const d = parseDDMMYYYY(inv.invoiceDate);
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  });

  let taxablePaise = 0;
  let cgstPaise = 0;
  let sgstPaise = 0;
  let igstPaise = 0;
  let grandTotalPaise = 0;
  let paidPaise = 0;
  let unpaidPaise = 0;
  let paidCount = 0;
  let unpaidCount = 0;
  const yearlyMap = {};
  const customerMap = {};

  for (const inv of filtered) {
    const tP = inv.taxablePaise ?? toPaise(inv.taxableValue);
    const cP = inv.cgstPaise ?? toPaise(inv.cgstAmount);
    const sP = inv.sgstPaise ?? toPaise(inv.sgstAmount);
    const iP = inv.igstPaise ?? toPaise(inv.igstAmount);
    const gP = inv.grandTotalPaise ?? toPaise(inv.grandTotal);

    taxablePaise += tP;
    cgstPaise += cP;
    sgstPaise += sP;
    igstPaise += iP;
    grandTotalPaise += gP;

    if (inv.paymentStatus === 'PAID') {
      paidPaise += gP;
      paidCount += 1;
    } else {
      unpaidPaise += gP;
      unpaidCount += 1;
    }

    const year = String(parseDDMMYYYY(inv.invoiceDate).getFullYear());
    if (!yearlyMap[year]) yearlyMap[year] = { year, revenuePaise: 0, invoiceCount: 0 };
    yearlyMap[year].revenuePaise += gP;
    yearlyMap[year].invoiceCount += 1;

    const cust = inv.customerName || 'Unknown';
    if (!customerMap[cust]) customerMap[cust] = { customerName: cust, revenuePaise: 0, invoiceCount: 0 };
    customerMap[cust].revenuePaise += gP;
    customerMap[cust].invoiceCount += 1;
  }

  return {
    invoices: filtered,
    yearlyRevenue: Object.values(yearlyMap).map((y) => ({
      ...y,
      revenue: fromPaise(y.revenuePaise),
    })),
    customerRevenue: Object.values(customerMap)
      .sort((a, b) => b.revenuePaise - a.revenuePaise)
      .map((c) => ({ ...c, revenue: fromPaise(c.revenuePaise) })),
    taxSummary: {
      invoiceCount: filtered.length,
      taxableAmount: fromPaise(taxablePaise),
      cgstAmount: fromPaise(cgstPaise),
      sgstAmount: fromPaise(sgstPaise),
      igstAmount: fromPaise(igstPaise),
      totalGstAmount: fromPaise(cgstPaise + sgstPaise + igstPaise),
      totalInvoicedAmount: fromPaise(grandTotalPaise),
      paidAmount: fromPaise(paidPaise),
      unpaidAmount: fromPaise(unpaidPaise),
      paidCount,
      unpaidCount,
    },
  };
}

export function computeClientLedgers(customers = [], invoices = [], ledgerPayments = []) {
  const accountMap = new Map();
  const nameToId = new Map();

  const ensureAccount = ({ customerId, customerName, gstin, placeOfSupply, isActive = true }) => {
    const cleanName = String(customerName || 'Walk-in Party').trim();
    const normName = cleanName.toUpperCase();
    const resolvedId =
      (customerId && accountMap.has(customerId) && customerId) ||
      nameToId.get(normName) ||
      customerId ||
      `party-${normName}`;

    if (!accountMap.has(resolvedId)) {
      accountMap.set(resolvedId, {
        customerId: resolvedId,
        customerName: cleanName,
        gstin: gstin || '',
        placeOfSupply: placeOfSupply || '',
        isActive,
        totalBilledPaise: 0,
        totalPaidPaise: 0,
        balancePaise: 0,
        invoiceCount: 0,
        paymentCount: 0,
        lastActivityDate: '',
        entries: [],
      });
    }
    if (normName && !nameToId.has(normName)) {
      nameToId.set(normName, resolvedId);
    }
    return accountMap.get(resolvedId);
  };

  for (const cust of customers) {
    ensureAccount({
      customerId: cust.id,
      customerName: cust.companyName,
      gstin: cust.gstin,
      placeOfSupply: cust.placeOfSupply,
      isActive: cust.isActive ?? true,
    });
  }

  for (const inv of invoices) {
    if (inv.status === 'CANCELLED') continue;
    const acc = ensureAccount({
      customerId: inv.customerId,
      customerName: inv.customerName,
      gstin: inv.customerGstin,
      placeOfSupply: inv.placeOfSupply,
    });
    const debitPaise = inv.grandTotalPaise ?? toPaise(inv.grandTotal);
    const shipCount = inv.shipmentCount || inv.shipments?.length || 0;

    acc.totalBilledPaise += debitPaise;
    acc.invoiceCount += 1;
    acc.entries.push({
      id: `bill-${inv.id}`,
      entryType: 'BILL',
      date: inv.invoiceDate,
      reference: inv.invoiceNumber,
      particulars: `Tax Invoice (${shipCount} shipment${shipCount === 1 ? '' : 's'})`,
      debitPaise,
      creditPaise: 0,
      debit: fromPaise(debitPaise),
      credit: 0,
      invoiceId: inv.id,
      invoiceStatus: inv.status,
      createdAt: inv.createdAt || '',
    });
  }

  for (const pay of ledgerPayments) {
    const acc = ensureAccount({
      customerId: pay.customerId,
      customerName: pay.customerName,
    });
    const creditPaise = toPaise(pay.amount);
    acc.totalPaidPaise += creditPaise;
    acc.paymentCount += 1;
    acc.entries.push({
      id: `pay-${pay.id}`,
      entryType: 'PAYMENT',
      date: pay.date,
      reference: pay.reference || pay.mode || 'PAYMENT',
      particulars: [pay.mode || 'Payment', pay.note].filter(Boolean).join(' • '),
      debitPaise: 0,
      creditPaise,
      debit: 0,
      credit: fromPaise(creditPaise),
      mode: pay.mode || 'CASH',
      note: pay.note || '',
      paymentId: pay.id,
      createdAt: pay.createdAt || '',
    });
  }

  let overallBilledPaise = 0;
  let overallPaidPaise = 0;
  let overallBalancePaise = 0;
  let partiesWithDue = 0;

  const accounts = Array.from(accountMap.values())
    .map((acc) => {
      const sorted = [...acc.entries].sort((a, b) => {
        const diff = parseDDMMYYYY(a.date) - parseDDMMYYYY(b.date);
        if (diff !== 0) return diff;
        if (a.entryType !== b.entryType) {
          return a.entryType === 'BILL' ? -1 : 1;
        }
        return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
      });

      let runningPaise = 0;
      const entriesWithBalance = sorted.map((entry) => {
        runningPaise += entry.debitPaise - entry.creditPaise;
        return {
          ...entry,
          runningBalancePaise: runningPaise,
          runningBalance: fromPaise(runningPaise),
        };
      });

      const balancePaise = acc.totalBilledPaise - acc.totalPaidPaise;
      overallBilledPaise += acc.totalBilledPaise;
      overallPaidPaise += acc.totalPaidPaise;
      overallBalancePaise += balancePaise;
      if (balancePaise > 0) partiesWithDue += 1;

      const latest = entriesWithBalance[entriesWithBalance.length - 1];

      return {
        ...acc,
        totalBilled: fromPaise(acc.totalBilledPaise),
        totalPaid: fromPaise(acc.totalPaidPaise),
        balancePaise,
        balance: fromPaise(balancePaise),
        lastActivityDate: latest ? latest.date : '',
        entries: entriesWithBalance,
      };
    })
    .sort((a, b) => {
      if (b.balancePaise !== a.balancePaise) return b.balancePaise - a.balancePaise;
      return b.totalBilledPaise - a.totalBilledPaise;
    });

  return {
    accounts,
    summary: {
      totalBilled: fromPaise(overallBilledPaise),
      totalPaid: fromPaise(overallPaidPaise),
      totalOutstanding: fromPaise(overallBalancePaise),
      partiesWithDue,
      totalParties: accounts.length,
    },
  };
}

export function formatReceiptNumber(prefix = '', sequence = 1, paddingLength = 3) {
  const padded = String(Math.max(1, Number(sequence) || 1)).padStart(
    Number(paddingLength) || 3,
    '0'
  );
  return `${String(prefix || '')}${padded}`;
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitsToWords(n) {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o > 0 ? `${TENS[t]}-${ONES[o]}` : TENS[t];
}

function belowThousandToWords(n) {
  if (n === 0) return '';
  const h = Math.floor(n / 100);
  const rem = n % 100;
  const parts = [];
  if (h > 0) parts.push(`${ONES[h]} Hundred`);
  if (rem > 0) parts.push(twoDigitsToWords(rem));
  return parts.join(' ');
}

function integerToIndianWords(num) {
  if (num === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(num / 10000000);
  let rem = num % 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;

  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (rem > 0) parts.push(belowThousandToWords(rem));
  return parts.join(' ');
}

export function numberToIndianWords(amount) {
  const paiseTotal = Math.max(0, toPaise(amount));
  const rupees = Math.floor(paiseTotal / 100);
  const paise = paiseTotal % 100;
  const rupeesWords = integerToIndianWords(rupees);
  if (paise > 0) {
    return `${rupeesWords} and ${twoDigitsToWords(paise)} Paise Only`;
  }
  return `${rupeesWords} Only`;
}
