import { API_ENDPOINTS } from '../../constants/endpoints';
import { parseDDMMYYYY } from '../../utils/date';
import { fromPaise, toPaise } from '../../utils/money';
import { apiClient, getApiConnectionState } from '../api/apiClient';
import { mockStore } from '../mock/mockStore';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const PAYMENT_MODES = ['UPI', 'BANK TRANSFER', 'CASH', 'CHEQUE'];

export async function getClientLedgers() {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.get(API_ENDPOINTS.LEDGER);
    return response.data;
  }

  await sleep(160);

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

  for (const cust of mockStore.customers) {
    ensureAccount({
      customerId: cust.id,
      customerName: cust.companyName,
      gstin: cust.gstin,
      placeOfSupply: cust.placeOfSupply,
      isActive: cust.isActive ?? true,
    });
  }

  for (const inv of mockStore.invoices) {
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

  for (const pay of mockStore.ledgerPayments) {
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

export async function addLedgerPayment(payload) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.post(API_ENDPOINTS.LEDGER_PAYMENTS, payload);
    return response.data?.payment || response.data;
  }

  await sleep(140);
  const cleanAmt = Number(payload.amount);
  if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) {
    throw new Error('Enter a valid payment amount greater than 0.');
  }
  const created = {
    id: `pay-${Date.now()}`,
    customerId: payload.customerId || null,
    customerName: String(payload.customerName || '').trim(),
    date: payload.date,
    amount: cleanAmt.toFixed(2),
    mode: String(payload.mode || 'UPI').trim().toUpperCase(),
    reference: String(payload.reference || '').trim(),
    note: String(payload.note || '').trim(),
    createdAt: new Date().toISOString(),
  };
  mockStore.ledgerPayments.unshift(created);
  return created;
}

export async function deleteLedgerPayment(paymentId) {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    await apiClient.delete(`${API_ENDPOINTS.LEDGER_PAYMENTS}/${paymentId}`);
    return { deleted: true };
  }

  await sleep(120);
  mockStore.ledgerPayments = mockStore.ledgerPayments.filter(
    (p) => p.id !== paymentId
  );
  return { deleted: true };
}
