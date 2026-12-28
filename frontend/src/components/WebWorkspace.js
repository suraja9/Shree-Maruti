'use client';

import { useEffect, useState } from 'react';
import { useWebApp } from '@/context/WebAppContext';
import { CreateInvoiceView } from './CreateInvoiceView';
import { CustomersView } from './CustomersView';
import { DashboardView } from './DashboardView';
import { Icon } from './Icons';
import { InvoicesView } from './InvoicesView';
import { LedgerView } from './LedgerView';
import { LoginView } from './LoginView';
import { MoneyReceiptsView } from './MoneyReceiptsView';
import { ReportsView } from './ReportsView';
import { SettingsView } from './SettingsView';

const WORKSPACE_NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', desc: 'Overview & KPIs' },
  { key: 'create', label: 'Create Invoice', icon: 'plus-file', desc: 'New courier bill' },
  { key: 'invoices', label: 'Invoices', icon: 'invoices', desc: 'History & PDFs' },
  { key: 'receipts', label: 'Money Receipts', icon: 'receipt', desc: 'Receipts, Mail & WhatsApp' },
  { key: 'ledger', label: 'Client Ledger', icon: 'ledger', desc: 'Party bills & payments' },
];

const ADMIN_NAV = [
  { key: 'customers', label: 'Customers', icon: 'customers', desc: 'Accounts & GSTIN' },
  { key: 'reports', label: 'Reports & GST', icon: 'reports', desc: 'Revenue & exports' },
  { key: 'settings', label: 'Settings', icon: 'settings', desc: 'Company & server' },
];

const ALL_NAV = [...WORKSPACE_NAV, ...ADMIN_NAV];

export function WebWorkspace() {
  const { hydrated, user, logout, settings } = useWebApp();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [editInvoice, setEditInvoice] = useState(null);
  const [duplicateFrom, setDuplicateFrom] = useState(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [activeTab, selectedInvoiceId]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#173B78] p-6">
        <div className="rounded-2xl bg-white px-8 py-6 text-center shadow-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/shree-maruti-logo.png"
            alt="Urbee Associates"
            className="mx-auto mb-2 h-16 w-auto object-contain"
          />
          <p className="text-xs font-semibold text-slate-500">
            Loading Shree Maruti Billing...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  const navigateTo = (tab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
    if (tab !== 'invoices') setSelectedInvoiceId(null);
    if (tab !== 'create') {
      setEditInvoice(null);
      setDuplicateFrom(null);
    }
  };

  const openInvoiceDetails = (id) => {
    setSelectedInvoiceId(id);
    setActiveTab('invoices');
  };

  const startCreate = (options = {}) => {
    setEditInvoice(options.editInvoice || null);
    setDuplicateFrom(options.duplicateFrom || null);
    setActiveTab('create');
  };

  const currentNav = ALL_NAV.find((n) => n.key === activeTab) || ALL_NAV[0];

  const renderNavItem = (item) => {
    const active = activeTab === item.key;
    return (
      <button
        key={item.key}
        type="button"
        onClick={() => navigateTo(item.key)}
        className={`group relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
          active
            ? 'bg-white text-[#173B78] shadow-sm'
            : 'text-slate-200 hover:bg-white/10 hover:text-white'
        }`}
      >
        {active ? (
          <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-[#D7192D]" />
        ) : null}
        <Icon
          name={item.icon}
          className={`h-4 w-4 shrink-0 ${
            active ? 'text-[#173B78]' : 'text-slate-300 group-hover:text-white'
          }`}
        />
        <span className="flex-1 truncate">{item.label}</span>
        {item.key === 'create' && !active ? (
          <span className="rounded-md bg-[#D7192D] px-1.5 py-0.5 text-[10px] font-bold text-white">
            NEW
          </span>
        ) : null}
      </button>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#EDF2F7]">
      {/* FIXED SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-[#102A56] bg-[#173B78] text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="border-b-4 border-[#D7192D] bg-[#133267] px-5 py-5">
          <div className="inline-flex rounded-xl bg-white px-4 py-2.5 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/shree-maruti-logo.png"
              alt="Urbee Associates"
              className="h-14 w-auto object-contain"
            />
          </div>
          <p className="mt-2.5 text-[10px] font-bold uppercase tracking-widest text-slate-300">
            Invoice &amp; GST Suite
          </p>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div>
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Billing Workspace
            </p>
            <div className="space-y-1">{WORKSPACE_NAV.map(renderNavItem)}</div>
          </div>

          <div>
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Directory &amp; Control
            </p>
            <div className="space-y-1">{ADMIN_NAV.map(renderNavItem)}</div>
          </div>
        </nav>

        <div className="border-t border-white/10 bg-[#133267] p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-bold text-white">{user.name}</p>
              <p className="truncate text-[10px] text-slate-300">{user.role}</p>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-2 text-[11px] font-semibold text-white transition hover:bg-[#D7192D]"
            >
              <Icon name="logout" className="h-3.5 w-3.5" />
              <span>Exit</span>
            </button>
          </div>
        </div>
      </aside>

      {mobileNavOpen ? (
        <div
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-20 bg-slate-900/50 backdrop-blur-[1px] lg:hidden"
        />
      ) : null}

      {/* MAIN PANE */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-5 py-3.5 backdrop-blur-sm md:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((p) => !p)}
              className="rounded-lg border border-slate-300 p-2 text-[#173B78] hover:bg-slate-50 lg:hidden"
              aria-label="Toggle Menu"
            >
              <Icon name="menu" className="h-4 w-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-[#173B78]">
                  {currentNav.label}
                </h1>
                <span className="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-block">
                  {currentNav.desc}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {settings.company.businessName} • {user.branch}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {activeTab !== 'create' ? (
              <button
                type="button"
                onClick={() => startCreate()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#173B78] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#102A56]"
              >
                <Icon name="plus-file" className="h-3.5 w-3.5" />
                <span>New Invoice</span>
              </button>
            ) : null}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-5 md:p-8">
          {activeTab === 'dashboard' ? (
            <DashboardView
              onNavigate={navigateTo}
              onOpenInvoice={openInvoiceDetails}
            />
          ) : null}

          {activeTab === 'create' ? (
            <CreateInvoiceView
              editInvoice={editInvoice}
              duplicateFrom={duplicateFrom}
              onSaved={(saved) => {
                setEditInvoice(null);
                setDuplicateFrom(null);
                openInvoiceDetails(saved.id);
              }}
              onBulkImported={() => {
                setEditInvoice(null);
                setDuplicateFrom(null);
                navigateTo('invoices');
              }}
              onCancel={() => navigateTo('invoices')}
            />
          ) : null}

          {activeTab === 'invoices' ? (
            <InvoicesView
              selectedInvoiceId={selectedInvoiceId}
              onSelectInvoice={setSelectedInvoiceId}
              onEditDraft={(inv) => startCreate({ editInvoice: inv })}
              onDuplicate={(inv) => startCreate({ duplicateFrom: inv })}
              onCreateNew={() => startCreate()}
            />
          ) : null}

          {activeTab === 'ledger' ? (
            <LedgerView onOpenInvoice={openInvoiceDetails} />
          ) : null}

          {activeTab === 'receipts' ? <MoneyReceiptsView /> : null}

          {activeTab === 'customers' ? <CustomersView /> : null}
          {activeTab === 'reports' ? <ReportsView /> : null}
          {activeTab === 'settings' ? <SettingsView /> : null}
        </main>
      </div>
    </div>
  );
}
