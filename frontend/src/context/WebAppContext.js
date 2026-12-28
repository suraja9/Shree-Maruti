'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createV1Customer,
  createV1Invoice,
  createV1LedgerPayment,
  createV1Receipt,
  deleteV1LedgerPayment,
  deleteV1Receipt,
  fetchHealth,
  fetchV1Customers,
  fetchV1Invoices,
  fetchV1LedgerPayments,
  fetchV1Receipts,
  fetchV1Settings,
  sendV1InvoiceEmail,
  sendV1ReceiptEmail,
  updateV1Customer,
  updateV1Invoice,
  updateV1Receipt,
  updateV1Settings,
} from '@/lib/api';
import {
  DEFAULT_SETTINGS,
  INITIAL_CUSTOMERS,
  INITIAL_INVOICES,
  INITIAL_LEDGER_PAYMENTS,
  INITIAL_RECEIPTS,
} from '@/lib/mockData';
import { rebuildInvoice } from '@/lib/analytics';
import { formatInvoiceNumber } from '@/lib/validators';

const STORAGE_KEY = 'shree_maruti_web_state_v2';

const WebAppContext = createContext(null);

function loadPersistedState() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function WebAppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [customers, setCustomers] = useState(INITIAL_CUSTOMERS);
  const [invoices, setInvoices] = useState(INITIAL_INVOICES);
  const [ledgerPayments, setLedgerPayments] = useState(INITIAL_LEDGER_PAYMENTS);
  const [receipts, setReceipts] = useState(INITIAL_RECEIPTS);
  const [backendStatus, setBackendStatus] = useState({
    state: 'checking', // 'checking' | 'connected' | 'offline'
    health: null,
    error: '',
  });
  const pendingInvoiceOpsRef = useRef(new Map());
  const pendingReceiptOpsRef = useRef(new Map());

  useEffect(() => {
    const saved = loadPersistedState();
    const timer = setTimeout(() => {
      if (saved) {
        if (saved.user) setUser(saved.user);
        if (saved.settings) {
          setSettings({
            ...DEFAULT_SETTINGS,
            ...saved.settings,
            company: { ...DEFAULT_SETTINGS.company, ...(saved.settings.company || {}) },
            bank: { ...DEFAULT_SETTINGS.bank, ...(saved.settings.bank || {}) },
            invoice: { ...DEFAULT_SETTINGS.invoice, ...(saved.settings.invoice || {}) },
            receipt: { ...DEFAULT_SETTINGS.receipt, ...(saved.settings.receipt || {}) },
            apiConfig: { ...(saved.settings.apiConfig || {}), ...DEFAULT_SETTINGS.apiConfig },
          });
        }
        if (Array.isArray(saved.customers)) setCustomers(saved.customers);
        if (Array.isArray(saved.invoices)) {
          setInvoices(
            saved.invoices.map((inv) => ({
              ...inv,
              paymentStatus: inv.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID',
              paidAt: inv.paymentStatus === 'PAID' ? inv.paidAt || null : null,
            }))
          );
        }
        if (Array.isArray(saved.ledgerPayments)) {
          setLedgerPayments(saved.ledgerPayments);
        }
        if (Array.isArray(saved.receipts)) {
          setReceipts(saved.receipts);
        }
      }
      setHydrated(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ user, settings, customers, invoices, ledgerPayments, receipts })
      );
    } catch {
      // ignore quota errors
    }
  }, [hydrated, user, settings, customers, invoices, ledgerPayments, receipts]);

  const syncFromBackend = useCallback(async (targetUrl) => {
    const [settingsRes, customersRes, invoicesRes, paymentsRes, receiptsRes] =
      await Promise.all([
        fetchV1Settings(targetUrl),
        fetchV1Customers(targetUrl),
        fetchV1Invoices(targetUrl),
        fetchV1LedgerPayments(targetUrl),
        fetchV1Receipts(targetUrl).catch(() => null),
      ]);

    if (settingsRes?.settings) {
      setSettings((prev) => ({
        ...DEFAULT_SETTINGS,
        ...prev,
        company: { ...DEFAULT_SETTINGS.company, ...(settingsRes.settings.company || {}) },
        bank: { ...DEFAULT_SETTINGS.bank, ...(settingsRes.settings.bank || {}) },
        invoice: { ...DEFAULT_SETTINGS.invoice, ...(settingsRes.settings.invoice || {}) },
        receipt: { ...DEFAULT_SETTINGS.receipt, ...(settingsRes.settings.receipt || {}) },
        apiConfig: { ...DEFAULT_SETTINGS.apiConfig, ...(prev.apiConfig || {}) },
      }));
    }
    if (Array.isArray(customersRes?.customers)) {
      setCustomers(customersRes.customers);
    }
    if (Array.isArray(invoicesRes?.invoices)) {
      setInvoices(
        invoicesRes.invoices.map((inv) => ({
          ...inv,
          paymentStatus: inv.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID',
          paidAt: inv.paymentStatus === 'PAID' ? inv.paidAt || null : null,
        }))
      );
    }
    if (Array.isArray(paymentsRes?.payments)) {
      setLedgerPayments(paymentsRes.payments);
    }
    if (Array.isArray(receiptsRes?.receipts)) {
      setReceipts(receiptsRes.receipts);
    }
  }, []);

  const checkBackend = useCallback(async (overrideUrl) => {
    const target = (overrideUrl || settings.apiConfig?.baseUrl || '').trim();
    if (!target) {
      setBackendStatus({ state: 'offline', health: null, error: 'No backend URL set' });
      return null;
    }
    try {
      const health = await fetchHealth(target);
      setBackendStatus({ state: 'connected', health, error: '' });
      if (health?.database?.connected) {
        await syncFromBackend(target).catch(() => {});
      }
      return health;
    } catch (err) {
      setBackendStatus({
        state: 'offline',
        health: null,
        error: err.message || 'Backend unreachable',
      });
      return null;
    }
  }, [settings.apiConfig?.baseUrl, syncFromBackend]);

  useEffect(() => {
    if (!hydrated) return;
    const target = (settings.apiConfig?.baseUrl || '').trim();
    if (!target) return;
    let active = true;
    fetchHealth(target)
      .then(async (health) => {
        if (!active) return;
        setBackendStatus({ state: 'connected', health, error: '' });
        if (health?.database?.connected) {
          await syncFromBackend(target).catch(() => {});
        }
      })
      .catch((err) => {
        if (active) {
          setBackendStatus({
            state: 'offline',
            health: null,
            error: err.message || 'Backend unreachable',
          });
        }
      });
    return () => {
      active = false;
    };
  }, [hydrated, settings.apiConfig?.baseUrl, syncFromBackend]);

  const login = ({ identifier, password, rememberMe }) => {
    const clean = String(identifier || '').trim();
    if (!clean || !password || password.length < 4) {
      throw new Error('Enter email/username and a password (min 4 characters).');
    }
    const nextUser = {
      id: 'user-1',
      name: clean.includes('@') ? clean.split('@')[0] : clean,
      email: clean.includes('@') ? clean : `${clean}@shreemaruti.com`,
      role: 'Accounts & Billing',
      branch: 'Beltola Tiniali, Guwahati',
      rememberMe: Boolean(rememberMe),
    };
    setUser(nextUser);
    return nextUser;
  };

  const logout = () => setUser(null);

  const getNextInvoiceNumber = () =>
    formatInvoiceNumber(
      settings.invoice.prefix,
      settings.invoice.nextSequence,
      settings.invoice.paddingLength
    );

  const saveInvoice = (payload, editingId = null) => {
    if (editingId) {
      let updatedItem = null;
      setInvoices((prev) =>
        prev.map((inv) => {
          if (inv.id !== editingId) return inv;
          if (inv.status !== 'DRAFT' && !payload.allowStatusTransitionOnly) {
            throw new Error('Finalized invoices are locked. Duplicate to issue a correction.');
          }
          const nextPaymentStatus =
            payload.paymentStatus !== undefined
              ? payload.paymentStatus === 'PAID'
                ? 'PAID'
                : 'UNPAID'
              : inv.paymentStatus || 'UNPAID';
          const nextPaidAt =
            nextPaymentStatus === 'PAID'
              ? payload.paidAt || inv.paidAt || new Date().toISOString()
              : null;
          updatedItem = rebuildInvoice({
            ...inv,
            ...payload,
            paymentStatus: nextPaymentStatus,
            paidAt: nextPaidAt,
            updatedAt: new Date().toISOString(),
          });
          return updatedItem;
        })
      );
      if (backendStatus.state === 'connected') {
        updateV1Invoice(settings.apiConfig?.baseUrl, editingId, payload).catch(() => {});
      }
      return updatedItem;
    }

    const created = rebuildInvoice({
      ...payload,
      id: payload.id || `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      paymentStatus: payload.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID',
      paidAt: payload.paymentStatus === 'PAID' ? payload.paidAt || new Date().toISOString() : null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setInvoices((prev) => [created, ...prev]);
    if (created.invoiceNumber === getNextInvoiceNumber()) {
      setSettings((prev) => ({
        ...prev,
        invoice: {
          ...prev.invoice,
          nextSequence: Number(prev.invoice.nextSequence || 1) + 1,
        },
      }));
    }
    if (backendStatus.state === 'connected') {
      const pendingCreate = createV1Invoice(settings.apiConfig?.baseUrl, created)
        .catch(() => {})
        .finally(() => {
          if (pendingInvoiceOpsRef.current.get(created.id) === pendingCreate) {
            pendingInvoiceOpsRef.current.delete(created.id);
          }
        });
      pendingInvoiceOpsRef.current.set(created.id, pendingCreate);
    }
    return created;
  };

  const sendInvoiceEmail = async (invoice, emailPayload) => {
    if (!invoice || !invoice.id) {
      throw new Error('Invoice details are missing.');
    }
    const pendingOp = pendingInvoiceOpsRef.current.get(invoice.id);
    if (pendingOp) {
      await pendingOp;
    }
    const response = await sendV1InvoiceEmail(settings.apiConfig?.baseUrl, invoice.id, {
      ...emailPayload,
      invoiceSnapshot: invoice,
    });
    const updated = response?.invoice;
    if (updated) {
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === updated.id ? { ...inv, ...updated } : inv))
      );
    }
    return response;
  };

  const saveCustomer = (payload, editingId = null) => {
    if (editingId) {
      let updated = null;
      setCustomers((prev) =>
        prev.map((c) => {
          if (c.id !== editingId) return c;
          updated = { ...c, ...payload };
          return updated;
        })
      );
      if (backendStatus.state === 'connected') {
        updateV1Customer(settings.apiConfig?.baseUrl, editingId, payload).catch(() => {});
      }
      return updated;
    }
    const created = {
      ...payload,
      id: `cust-${Date.now()}`,
      isActive: payload.isActive ?? true,
    };
    setCustomers((prev) => [created, ...prev]);
    if (backendStatus.state === 'connected') {
      createV1Customer(settings.apiConfig?.baseUrl, created).catch(() => {});
    }
    return created;
  };

  const addLedgerPayment = (payload) => {
    const cleanAmt = Number(payload.amount);
    if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) {
      throw new Error('Enter a valid payment amount greater than 0.');
    }
    const created = {
      id: payload.id || `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      customerId: payload.customerId || null,
      customerName: String(payload.customerName || '').trim(),
      date: payload.date,
      amount: cleanAmt.toFixed(2),
      mode: String(payload.mode || 'UPI').trim().toUpperCase(),
      reference: String(payload.reference || '').trim(),
      note: String(payload.note || '').trim(),
      createdAt: new Date().toISOString(),
    };
    setLedgerPayments((prev) => [created, ...prev]);
    if (backendStatus.state === 'connected') {
      createV1LedgerPayment(settings.apiConfig?.baseUrl, created).catch(() => {});
    }
    return created;
  };

  const deleteLedgerPayment = (paymentId) => {
    setLedgerPayments((prev) => prev.filter((p) => p.id !== paymentId));
    if (backendStatus.state === 'connected') {
      deleteV1LedgerPayment(settings.apiConfig?.baseUrl, paymentId).catch(() => {});
    }
  };

  const getNextReceiptNumber = () =>
    formatInvoiceNumber(
      settings.receipt?.prefix ?? '',
      settings.receipt?.nextSequence ?? 16,
      settings.receipt?.paddingLength ?? 3
    );

  const saveReceipt = (payload, editingId = null) => {
    const amt = Number(payload.amount);
    if (!String(payload.receivedFrom || '').trim()) {
      throw new Error('Customer / Party name is required.');
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      throw new Error('Enter a valid amount greater than 0.');
    }

    if (editingId) {
      let updated = null;
      setReceipts((prev) =>
        prev.map((r) => {
          if (r.id !== editingId) return r;
          updated = { ...r, ...payload, amount: Number(amt.toFixed(2)) };
          return updated;
        })
      );
      if (backendStatus.state === 'connected') {
        const pendingUpdate = updateV1Receipt(
          settings.apiConfig?.baseUrl,
          editingId,
          payload
        )
          .catch(() => {})
          .finally(() => {
            if (pendingReceiptOpsRef.current.get(editingId) === pendingUpdate) {
              pendingReceiptOpsRef.current.delete(editingId);
            }
          });
        pendingReceiptOpsRef.current.set(editingId, pendingUpdate);
      }
      return updated;
    }

    const expectedNext = getNextReceiptNumber();
    const created = {
      ...payload,
      id: payload.id || `rcpt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      receiptNumber: String(payload.receiptNumber || expectedNext).trim(),
      amount: Number(amt.toFixed(2)),
      createdAt: new Date().toISOString(),
    };

    setReceipts((prev) => [created, ...prev]);
    if (created.receiptNumber === expectedNext) {
      setSettings((prev) => ({
        ...prev,
        receipt: {
          ...prev.receipt,
          nextSequence: Number(prev.receipt?.nextSequence ?? 16) + 1,
        },
      }));
    }

    if (backendStatus.state === 'connected') {
      const pendingCreate = createV1Receipt(settings.apiConfig?.baseUrl, created)
        .then((res) => {
          if (res?.receipt) {
            setReceipts((prev) =>
              prev.map((r) => (r.id === res.receipt.id ? { ...r, ...res.receipt } : r))
            );
          }
        })
        .catch(() => {})
        .finally(() => {
          if (pendingReceiptOpsRef.current.get(created.id) === pendingCreate) {
            pendingReceiptOpsRef.current.delete(created.id);
          }
        });
      pendingReceiptOpsRef.current.set(created.id, pendingCreate);
    }
    return created;
  };

  const deleteReceipt = (receiptId) => {
    setReceipts((prev) => prev.filter((r) => r.id !== receiptId));
    if (backendStatus.state === 'connected') {
      deleteV1Receipt(settings.apiConfig?.baseUrl, receiptId).catch(() => {});
    }
  };

  const sendReceiptEmail = async (receipt, emailPayload) => {
    if (!receipt || !receipt.id) {
      throw new Error('Money receipt details are missing.');
    }
    const pendingOp = pendingReceiptOpsRef.current.get(receipt.id);
    if (pendingOp) {
      await pendingOp;
    }
    const response = await sendV1ReceiptEmail(settings.apiConfig?.baseUrl, receipt.id, {
      ...emailPayload,
      receiptSnapshot: receipt,
    });
    const updated = response?.receipt;
    if (updated) {
      setReceipts((prev) =>
        prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r))
      );
    }
    return response;
  };

  const updateSettings = (nextSettings) => {
    setSettings((prev) => ({
      ...prev,
      ...nextSettings,
      company: { ...prev.company, ...(nextSettings.company || {}) },
      bank: { ...prev.bank, ...(nextSettings.bank || {}) },
      invoice: { ...prev.invoice, ...(nextSettings.invoice || {}) },
      receipt: { ...prev.receipt, ...(nextSettings.receipt || {}) },
      apiConfig: { ...prev.apiConfig, ...(nextSettings.apiConfig || {}) },
    }));
    if (backendStatus.state === 'connected') {
      updateV1Settings(settings.apiConfig?.baseUrl, nextSettings).catch(() => {});
    }
  };

  return (
    <WebAppContext.Provider
      value={{
        hydrated,
        user,
        login,
        logout,
        settings,
        updateSettings,
        customers,
        saveCustomer,
        invoices,
        saveInvoice,
        sendInvoiceEmail,
        getNextInvoiceNumber,
        receipts,
        saveReceipt,
        deleteReceipt,
        sendReceiptEmail,
        getNextReceiptNumber,
        ledgerPayments,
        addLedgerPayment,
        deleteLedgerPayment,
        backendStatus,
        checkBackend,
      }}
    >
      {children}
    </WebAppContext.Provider>
  );
}

export function useWebApp() {
  const ctx = useContext(WebAppContext);
  if (!ctx) throw new Error('useWebApp must be used inside WebAppProvider');
  return ctx;
}
