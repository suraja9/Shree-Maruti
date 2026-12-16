import { getMonthKey, getMonthLabel, parseDDMMYYYY } from '../../utils/date';
import { calculateInvoiceTotals, fromPaise, toPaise } from '../../utils/money';
import { formatInvoiceNumber } from '../../utils/validators';
import {
  INITIAL_CUSTOMERS,
  INITIAL_INVOICES,
  INITIAL_LEDGER_PAYMENTS,
  INITIAL_SETTINGS,
} from './mockData';

const clone = (obj) => JSON.parse(JSON.stringify(obj));

export const mockStore = {
  settings: clone(INITIAL_SETTINGS),
  customers: clone(INITIAL_CUSTOMERS),
  invoices: clone(INITIAL_INVOICES),
  ledgerPayments: clone(INITIAL_LEDGER_PAYMENTS),
};

export function getNextMockInvoiceNumber() {
  const { prefix, nextSequence, paddingLength } = mockStore.settings.invoice;
  return formatInvoiceNumber(prefix, nextSequence, paddingLength);
}

export function incrementMockInvoiceSequence() {
  mockStore.settings.invoice.nextSequence += 1;
}

export function rebuildInvoiceWithTotals(payload) {
  const mergedTaxConfig = {
    ...(payload.taxConfig || {}),
    fuelChargeEnabled:
      payload.taxConfig?.fuelChargeEnabled ??
      payload.fuelChargeEnabled ??
      Number(payload.fuelCharges ?? payload.taxConfig?.fuelCharges ?? 0) > 0,
    fuelChargeType:
      payload.taxConfig?.fuelChargeType || payload.fuelChargeType || 'AMOUNT',
    fuelChargeRate: payload.taxConfig?.fuelChargeRate ?? payload.fuelChargeRate ?? 0,
    fuelCharges: payload.taxConfig?.fuelCharges ?? payload.fuelCharges ?? 0,
  };
  const totals = calculateInvoiceTotals(
    payload.shipments || [],
    mergedTaxConfig,
    payload.overrideTaxablePaise ?? null
  );
  const paymentStatus = payload.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID';
  return {
    ...payload,
    taxConfig: mergedTaxConfig,
    billingPeriodFrom: String(payload.billingPeriodFrom || '').trim(),
    billingPeriodTo: String(payload.billingPeriodTo || '').trim(),
    paymentStatus,
    paidAt: paymentStatus === 'PAID' ? payload.paidAt || new Date().toISOString() : null,
    ...totals,
    shipmentCount:
      Array.isArray(payload.shipments) && payload.shipments.length > 0
        ? payload.shipments.length
        : payload.shipmentCount || 0,
  };
}

export function computeDashboardSummary() {
  const activeInvoices = mockStore.invoices.filter((inv) => inv.status !== 'CANCELLED');
  const totalInvoicedPaise = activeInvoices.reduce(
    (sum, inv) => sum + (inv.grandTotalPaise ?? toPaise(inv.grandTotal)),
    0
  );

  // Use the latest invoice month present in data as "Current Month" if today's month has none,
  // or compute strictly for Dec 2026 / current calendar month.
  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const currentMonthInvoices = activeInvoices.filter(
    (inv) => getMonthKey(inv.invoiceDate) === currentMonthKey
  );
  const currentMonthPaise = currentMonthInvoices.reduce(
    (sum, inv) => sum + (inv.grandTotalPaise ?? toPaise(inv.grandTotal)),
    0
  );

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

    const cName = inv.customerName || 'Unknown';
    if (!customerMap[cName]) {
      customerMap[cName] = { customerName: cName, revenuePaise: 0, invoiceCount: 0 };
    }
    customerMap[cName].revenuePaise += inv.grandTotalPaise ?? toPaise(inv.grandTotal);
    customerMap[cName].invoiceCount += 1;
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
    .slice(0, 5)
    .map((c) => ({
      ...c,
      revenue: fromPaise(c.revenuePaise),
    }));

  const recentInvoices = [...mockStore.invoices]
    .sort((a, b) => parseDDMMYYYY(b.invoiceDate) - parseDDMMYYYY(a.invoiceDate))
    .slice(0, 5);

  const paidInvoices = activeInvoices.filter((inv) => inv.paymentStatus === 'PAID');
  const unpaidInvoices = activeInvoices.filter((inv) => inv.paymentStatus !== 'PAID');
  const paidAmountPaise = paidInvoices.reduce(
    (sum, inv) => sum + (inv.grandTotalPaise ?? toPaise(inv.grandTotal)),
    0
  );
  const unpaidAmountPaise = unpaidInvoices.reduce(
    (sum, inv) => sum + (inv.grandTotalPaise ?? toPaise(inv.grandTotal)),
    0
  );

  return {
    summary: {
      totalInvoicedAmount: fromPaise(totalInvoicedPaise),
      currentMonthInvoicedRevenue: fromPaise(currentMonthPaise),
      totalInvoices: activeInvoices.length,
      totalCustomers: mockStore.customers.filter((c) => c.isActive).length,
      currentMonthLabel: getMonthLabel(currentMonthKey),
      paidAmount: fromPaise(paidAmountPaise),
      unpaidAmount: fromPaise(unpaidAmountPaise),
      paidCount: paidInvoices.length,
      unpaidCount: unpaidInvoices.length,
    },
    monthlyTrend,
    customerRevenue,
    recentInvoices,
  };
}
