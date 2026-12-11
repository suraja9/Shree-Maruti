import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { getMonthKey, getMonthLabel, parseDDMMYYYY } from '../../utils/date';
import { calculateInvoiceTotals, fromPaise, toPaise } from '../../utils/money';
import { formatInvoiceNumber } from '../../utils/validators';
import { INITIAL_CUSTOMERS, INITIAL_INVOICES, INITIAL_SETTINGS } from './mockData';

const clone = (obj) => JSON.parse(JSON.stringify(obj));

// Demo customers and invoices only while developing; a real (release) build starts empty.
const WITH_DEMO_DATA = typeof __DEV__ === 'undefined' || __DEV__;

export const mockStore = {
  settings: clone(INITIAL_SETTINGS),
  customers: WITH_DEMO_DATA ? clone(INITIAL_CUSTOMERS) : [],
  invoices: WITH_DEMO_DATA ? clone(INITIAL_INVOICES) : [],
};

// Without a backend, all data is kept in one file on the phone (browser storage on web).
const SAVE_NAME = 'shree-maruti-data.json';
const isWeb = Platform.OS === 'web';
const readText = (name) => {
  if (isWeb) return globalThis.localStorage?.getItem(name) ?? null;
  const file = new File(Paths.document, name);
  return file.exists ? file.textSync() : null;
};
const writeText = (name, text) => {
  if (isWeb) globalThis.localStorage?.setItem(name, text);
  else new File(Paths.document, name).writeSync(text);
};

let loadFailed = false;

export function loadLocalData() {
  let text;
  try {
    // The .tmp copy only exists alone if the app stopped in the middle of a save.
    text = readText(SAVE_NAME) ?? readText(`${SAVE_NAME}.tmp`);
  } catch (error) {
    loadFailed = true; // never save over a file we could not read
    throw error;
  }
  if (!text) return;
  try {
    const saved = JSON.parse(text);
    if (!saved?.settings || !Array.isArray(saved.customers) || !Array.isArray(saved.invoices)) {
      throw new Error('missing data');
    }
    mockStore.settings = { ...mockStore.settings, ...saved.settings };
    mockStore.customers = saved.customers;
    mockStore.invoices = saved.invoices;
  } catch {
    // Keep the unreadable copy, so the next save cannot overwrite the only copy of real data.
    writeText(`unreadable-${Date.now()}-${SAVE_NAME}`, text);
  }
}

let saving = Promise.resolve();
// Saves run one after another; write a temp file first so a crash mid-save keeps the old file.
export function saveLocalData() {
  if (loadFailed) {
    return Promise.reject(new Error('Saved data could not be read, so nothing was saved. Restart the app.'));
  }
  const text = JSON.stringify(mockStore);
  saving = saving.catch(() => {}).then(async () => {
    if (isWeb) return writeText(SAVE_NAME, text);
    const tmp = new File(Paths.document, `${SAVE_NAME}.tmp`);
    tmp.writeSync(text);
    await tmp.move(new File(Paths.document, SAVE_NAME), { overwrite: true });
  });
  return saving;
}

export function getBackupText() {
  return JSON.stringify({ app: 'shree-maruti', savedAt: new Date().toISOString(), ...mockStore }, null, 2);
}

export function getNextMockInvoiceNumber() {
  const { prefix, nextSequence, paddingLength } = mockStore.settings.invoice;
  return formatInvoiceNumber(prefix, nextSequence, paddingLength);
}

// Numbers are given only when an invoice is finalized, so drafts never leave gaps.
// Skips numbers already used, e.g. after "Next Sequence #" is set back in Settings.
export function takeNextMockInvoiceNumber() {
  let number;
  do {
    number = getNextMockInvoiceNumber();
    mockStore.settings.invoice.nextSequence += 1;
  } while (mockStore.invoices.some((inv) => inv.invoiceNumber === number));
  return number;
}

export function rebuildInvoiceWithTotals(payload) {
  const totals = calculateInvoiceTotals(
    payload.shipments || [],
    payload.taxConfig,
    payload.overrideTaxablePaise ?? null
  );
  return {
    ...payload,
    ...totals,
    shipmentCount:
      Array.isArray(payload.shipments) && payload.shipments.length > 0
        ? payload.shipments.length
        : payload.shipmentCount || 0,
  };
}

// Only finalized and sent invoices are issued; drafts and cancelled ones are not revenue or GST owed.
export const isIssued = (inv) => inv.status === 'FINALIZED' || inv.status === 'SENT';

// From the invoices and customers given: Supabase's, or the ones kept on this phone.
export function computeDashboardSummary(invoices = mockStore.invoices, customers = mockStore.customers) {
  const activeInvoices = invoices.filter(isIssued);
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

  const unpaidInvoices = activeInvoices.filter((inv) => !inv.paidAt);
  const outstandingPaise = unpaidInvoices.reduce(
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

  const recentInvoices = [...invoices]
    .sort((a, b) => parseDDMMYYYY(b.invoiceDate) - parseDDMMYYYY(a.invoiceDate))
    .slice(0, 5);

  return {
    summary: {
      totalInvoicedAmount: fromPaise(totalInvoicedPaise),
      currentMonthInvoicedRevenue: fromPaise(currentMonthPaise),
      totalInvoices: activeInvoices.length,
      outstandingAmount: fromPaise(outstandingPaise),
      unpaidCount: unpaidInvoices.length,
      totalCustomers: customers.filter((c) => c.isActive).length,
      currentMonthLabel: getMonthLabel(currentMonthKey),
    },
    monthlyTrend,
    customerRevenue,
    recentInvoices,
  };
}
