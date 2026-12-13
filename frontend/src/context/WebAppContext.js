'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchHealth } from '@/lib/api';
import { DEFAULT_SETTINGS, INITIAL_CUSTOMERS, INITIAL_INVOICES } from '@/lib/mockData';
import { rebuildInvoice } from '@/lib/analytics';
import { formatInvoiceNumber } from '@/lib/validators';

const STORAGE_KEY = 'shree_maruti_web_state_v1';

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
  const [backendStatus, setBackendStatus] = useState({
    state: 'checking', // 'checking' | 'connected' | 'offline'
    health: null,
    error: '',
  });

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
            apiConfig: { ...DEFAULT_SETTINGS.apiConfig, ...(saved.settings.apiConfig || {}) },
          });
        }
        if (Array.isArray(saved.customers)) setCustomers(saved.customers);
        if (Array.isArray(saved.invoices)) setInvoices(saved.invoices);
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
        JSON.stringify({ user, settings, customers, invoices })
      );
    } catch {
      // ignore quota errors
    }
  }, [hydrated, user, settings, customers, invoices]);

  const checkBackend = useCallback(async (overrideUrl) => {
    const target = (overrideUrl || settings.apiConfig?.baseUrl || '').trim();
    if (!target) {
      setBackendStatus({ state: 'offline', health: null, error: 'No backend URL set' });
      return null;
    }
    try {
      const health = await fetchHealth(target);
      setBackendStatus({ state: 'connected', health, error: '' });
      return health;
    } catch (err) {
      setBackendStatus({
        state: 'offline',
        health: null,
        error: err.message || 'Backend unreachable',
      });
      return null;
    }
  }, [settings.apiConfig?.baseUrl]);

  useEffect(() => {
    if (!hydrated) return;
    const target = (settings.apiConfig?.baseUrl || '').trim();
    if (!target) return;
    let active = true;
    fetchHealth(target)
      .then((health) => {
        if (active) setBackendStatus({ state: 'connected', health, error: '' });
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
  }, [hydrated, settings.apiConfig?.baseUrl]);

  const login = ({ identifier, password, rememberMe }) => {
    const clean = String(identifier || '').trim();
    if (!clean || !password || password.length < 4) {
      throw new Error('Enter email/username and a password (min 4 characters).');
    }
    const nextUser = {
      id: 'user-1',
      name: clean.includes('@') ? clean.split('@')[0] : clean,
      email: clean.includes('@') ? clean : `${clean}@shreemaruti.example`,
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
          updatedItem = rebuildInvoice({
            ...inv,
            ...payload,
            updatedAt: new Date().toISOString(),
          });
          return updatedItem;
        })
      );
      return updatedItem;
    }

    const created = rebuildInvoice({
      ...payload,
      id: `inv-${Date.now()}`,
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
    return created;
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
      return updated;
    }
    const created = {
      ...payload,
      id: `cust-${Date.now()}`,
      isActive: payload.isActive ?? true,
    };
    setCustomers((prev) => [created, ...prev]);
    return created;
  };

  const updateSettings = (nextSettings) => {
    setSettings((prev) => ({
      ...prev,
      ...nextSettings,
      company: { ...prev.company, ...(nextSettings.company || {}) },
      bank: { ...prev.bank, ...(nextSettings.bank || {}) },
      invoice: { ...prev.invoice, ...(nextSettings.invoice || {}) },
      apiConfig: { ...prev.apiConfig, ...(nextSettings.apiConfig || {}) },
    }));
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
        getNextInvoiceNumber,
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
