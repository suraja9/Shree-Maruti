import { getMonthKey, getMonthLabel, parseDDMMYYYY } from './date';
import { calculateInvoiceTotals, fromPaise, toPaise } from './money';

export function computeDashboardMetrics(invoices = [], customers = []) {
  const activeInvoices = invoices.filter((inv) => inv.status !== 'CANCELLED');
  const totalInvoicedPaise = activeInvoices.reduce(
    (sum, inv) => sum + (inv.grandTotalPaise ?? toPaise(inv.grandTotal)),
    0
  );

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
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

  const monthlyTrend = Object.values(monthlyMap)
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((m) => ({
      ...m,
      revenue: fromPaise(m.revenuePaise),
      taxable: fromPaise(m.taxablePaise),
      gst: fromPaise(m.gstPaise),
    }));

  const customerRevenue = Object.values(customerMap)
    .sort((a, b) => b.revenuePaise - a.revenuePaise)
    .slice(0, 6)
    .map((c) => ({
      ...c,
      revenue: fromPaise(c.revenuePaise),
    }));

  const recentInvoices = [...invoices]
    .sort((a, b) => parseDDMMYYYY(b.invoiceDate) - parseDDMMYYYY(a.invoiceDate))
    .slice(0, 6);

  return {
    summary: {
      totalInvoicedAmount: fromPaise(totalInvoicedPaise),
      currentMonthRevenue: fromPaise(currentMonthPaise),
      currentMonthLabel: getMonthLabel(currentMonthKey),
      totalInvoices: activeInvoices.length,
      totalCustomers: customers.filter((c) => c.isActive).length,
    },
    monthlyTrend,
    customerRevenue,
    recentInvoices,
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
    },
  };
}

export function rebuildInvoice(raw) {
  const totals = calculateInvoiceTotals(raw.shipments || [], raw.taxConfig);
  return {
    ...raw,
    ...totals,
    shipmentCount: (raw.shipments || []).length,
  };
}
