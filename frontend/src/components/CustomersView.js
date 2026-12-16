'use client';

import { useMemo, useState } from 'react';
import { useWebApp } from '@/context/WebAppContext';
import { isValidEmail, isValidGstin, isValidPhone } from '@/lib/validators';
import { Icon } from './Icons';
import { StatusBadge } from './StatusBadge';

const EMPTY_FORM = {
  companyName: '',
  billingAddress: '',
  gstin: '',
  placeOfSupply: '',
  contactPerson: '',
  phone: '',
  email: '',
  isActive: true,
};

export function CustomersView() {
  const { customers, saveCustomer } = useWebApp();
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(true);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState('');

  const activeCount = customers.filter((c) => c.isActive).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => (showInactive ? true : c.isActive))
      .filter((c) => {
        if (!q) return true;
        return (
          c.companyName.toLowerCase().includes(q) ||
          (c.gstin || '').toLowerCase().includes(q) ||
          (c.placeOfSupply || '').toLowerCase().includes(q)
        );
      });
  }, [customers, search, showInactive]);

  const handleSave = (e) => {
    e.preventDefault();
    if (!editing.companyName.trim() || !editing.billingAddress.trim() || !editing.placeOfSupply.trim()) {
      setFormError('Company name, billing address, and place of supply are required.');
      return;
    }
    if (editing.gstin.trim() && !isValidGstin(editing.gstin)) {
      setFormError('Enter a valid 15-character GSTIN.');
      return;
    }
    if (editing.phone.trim() && !isValidPhone(editing.phone)) {
      setFormError('Enter a valid 10-digit phone number.');
      return;
    }
    if (editing.email.trim() && !isValidEmail(editing.email)) {
      setFormError('Enter a valid email address.');
      return;
    }

    const cleanGstin = editing.gstin.trim().toUpperCase();
    saveCustomer(
      {
        ...editing,
        companyName: editing.companyName.trim(),
        billingAddress: editing.billingAddress.trim(),
        gstin: cleanGstin,
        placeOfSupply: editing.placeOfSupply.trim().toUpperCase(),
        stateCode: cleanGstin.length >= 2 ? cleanGstin.slice(0, 2) : '18',
      },
      editing.id || null
    );
    setEditing(null);
    setFormError('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <Icon name="search" className="h-4 w-4" />
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search company, GSTIN or location..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#173B78] focus:bg-white"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowInactive((p) => !p)}
            className={`shrink-0 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-semibold ${
              !showInactive
                ? 'border-[#173B78] bg-[#EBF0F8] text-[#173B78]'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            {showInactive
              ? `All (${customers.length})`
              : `Active Only (${activeCount})`}
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError('');
            setEditing({ ...EMPTY_FORM });
          }}
          className="shrink-0 whitespace-nowrap rounded-xl bg-[#173B78] px-4 py-2 text-xs font-bold text-white hover:bg-[#102A56]"
        >
          + Add Customer
        </button>
      </div>

      {editing ? (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-[#173B78]/25 bg-white p-6 shadow-sm"
        >
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-[#173B78]">
              {editing.id ? 'Edit Customer' : 'Add New Customer'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>

          {formError ? (
            <p className="mb-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#D7192D]">
              {formError}
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Company Name *
              </label>
              <input
                type="text"
                value={editing.companyName}
                onChange={(e) => setEditing((p) => ({ ...p, companyName: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                GSTIN (15 characters)
              </label>
              <input
                type="text"
                maxLength={15}
                value={editing.gstin}
                onChange={(e) =>
                  setEditing((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Billing Address *
              </label>
              <input
                type="text"
                value={editing.billingAddress}
                onChange={(e) =>
                  setEditing((p) => ({ ...p, billingAddress: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Place of Supply *
              </label>
              <input
                type="text"
                value={editing.placeOfSupply}
                onChange={(e) =>
                  setEditing((p) => ({
                    ...p,
                    placeOfSupply: e.target.value.toUpperCase(),
                  }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Contact Person
              </label>
              <input
                type="text"
                value={editing.contactPerson}
                onChange={(e) =>
                  setEditing((p) => ({ ...p, contactPerson: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Phone
              </label>
              <input
                type="text"
                value={editing.phone}
                onChange={(e) => setEditing((p) => ({ ...p, phone: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email
              </label>
              <input
                type="email"
                value={editing.email}
                onChange={(e) => setEditing((p) => ({ ...p, email: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={editing.isActive}
                onChange={(e) =>
                  setEditing((p) => ({ ...p, isActive: e.target.checked }))
                }
                className="h-4 w-4 accent-[#173B78]"
              />
              Customer Active
            </label>
            <button
              type="submit"
              className="rounded-xl bg-[#173B78] px-5 py-2 text-xs font-bold text-white hover:bg-[#102A56]"
            >
              Save Customer
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((cust) => {
          const initial = (cust.companyName || 'C').trim().charAt(0).toUpperCase();
          return (
            <div
              key={cust.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-slate-300"
            >
              <div>
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF0F8] text-sm font-extrabold text-[#173B78]">
                      {initial}
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-[#173B78]">
                        {cust.companyName}
                      </h3>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        {cust.placeOfSupply} • GSTIN: {cust.gstin || 'N/A'}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={cust.isActive ? 'ACTIVE' : 'INACTIVE'} />
                </div>

                <p className="text-xs leading-relaxed text-slate-600">
                  {cust.billingAddress}
                </p>
                {cust.contactPerson || cust.phone || cust.email ? (
                  <p className="mt-2 text-xs text-slate-500">
                    {cust.contactPerson}
                    {cust.phone ? ` • ${cust.phone}` : ''}
                    {cust.email ? ` • ${cust.email}` : ''}
                  </p>
                ) : null}
              </div>

              <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setFormError('');
                    setEditing({ ...cust });
                  }}
                  className="rounded-lg bg-[#EBF0F8] px-3 py-1.5 text-xs font-semibold text-[#173B78] hover:bg-[#dce5f4]"
                >
                  Edit Details
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveCustomer({ isActive: !cust.isActive }, cust.id)
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    cust.isActive
                      ? 'bg-red-50 text-[#D7192D] hover:bg-red-100'
                      : 'bg-emerald-50 text-[#16804A] hover:bg-emerald-100'
                  }`}
                >
                  {cust.isActive ? 'Deactivate' : 'Activate'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
