'use client';

import { useState } from 'react';
import { useWebApp } from '@/context/WebAppContext';
import { createItem, deleteItem, fetchItems } from '@/lib/api';

export function SettingsView() {
  const { settings, updateSettings, user, logout, backendStatus, checkBackend } =
    useWebApp();

  const [company, setCompany] = useState(settings.company);
  const [bank, setBank] = useState(settings.bank);
  const [invoiceCfg, setInvoiceCfg] = useState(settings.invoice);
  const [apiUrl, setApiUrl] = useState(settings.apiConfig?.baseUrl || '');
  const [savedMsg, setSavedMsg] = useState('');

  const [serverItems, setServerItems] = useState([]);
  const [itemTitle, setItemTitle] = useState('');
  const [syncMessage, setSyncMessage] = useState('');

  const handleSaveAll = (e) => {
    e.preventDefault();
    const cleanUrl = apiUrl.trim().replace(/\/+$/, '');
    updateSettings({
      company,
      bank,
      invoice: {
        ...invoiceCfg,
        nextSequence: Number(invoiceCfg.nextSequence) || 1,
        defaultCgstRate: Number(invoiceCfg.defaultCgstRate) || 0,
        defaultSgstRate: Number(invoiceCfg.defaultSgstRate) || 0,
        defaultIgstRate: Number(invoiceCfg.defaultIgstRate) || 0,
      },
      apiConfig: {
        ...settings.apiConfig,
        baseUrl: cleanUrl,
      },
    });
    checkBackend(cleanUrl);
    setSavedMsg('Settings saved locally.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const handleTestBackendSync = async () => {
    setSyncMessage('');
    const health = await checkBackend(apiUrl);
    if (!health) {
      setSyncMessage('Could not reach shared backend.');
      return;
    }
    try {
      const res = await fetchItems(apiUrl);
      setServerItems(res.items || []);
      setSyncMessage(
        `Connected (${health.service}, uptime ${health.uptimeSeconds}s). Loaded ${(res.items || []).length} items.`
      );
    } catch (err) {
      setSyncMessage(err.message);
    }
  };

  const handleAddBackendItem = async () => {
    if (!itemTitle.trim()) return;
    try {
      const res = await createItem(apiUrl, itemTitle.trim());
      if (res.item) setServerItems((p) => [res.item, ...p]);
      setItemTitle('');
    } catch (err) {
      setSyncMessage(err.message);
    }
  };

  const handleDeleteBackendItem = async (id) => {
    try {
      await deleteItem(apiUrl, id);
      setServerItems((p) => p.filter((x) => x.id !== id));
    } catch (err) {
      setSyncMessage(err.message);
    }
  };

  return (
    <form onSubmit={handleSaveAll} className="space-y-5">
      {savedMsg ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-[#16804A]">
          {savedMsg}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-[#173B78]">
            Company Information
          </h3>
          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Business Name
              </label>
              <input
                type="text"
                value={company.businessName}
                onChange={(e) =>
                  setCompany((p) => ({ ...p, businessName: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Registered Logistics Name
              </label>
              <input
                type="text"
                value={company.channelPartner}
                onChange={(e) =>
                  setCompany((p) => ({ ...p, channelPartner: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Office Address
              </label>
              <textarea
                rows={2}
                value={company.address}
                onChange={(e) =>
                  setCompany((p) => ({ ...p, address: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  GSTIN
                </label>
                <input
                  type="text"
                  value={company.gstin}
                  onChange={(e) =>
                    setCompany((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 uppercase"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  PAN
                </label>
                <input
                  type="text"
                  value={company.pan}
                  onChange={(e) =>
                    setCompany((p) => ({ ...p, pan: e.target.value.toUpperCase() }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 uppercase"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-[#173B78]">Bank Details</h3>
          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Account Name
              </label>
              <input
                type="text"
                value={bank.accountName}
                onChange={(e) =>
                  setBank((p) => ({ ...p, accountName: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Bank Name
                </label>
                <input
                  type="text"
                  value={bank.bankName}
                  onChange={(e) =>
                    setBank((p) => ({ ...p, bankName: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Branch
                </label>
                <input
                  type="text"
                  value={bank.branch}
                  onChange={(e) =>
                    setBank((p) => ({ ...p, branch: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Account Number
                </label>
                <input
                  type="text"
                  value={bank.accountNumber}
                  onChange={(e) =>
                    setBank((p) => ({ ...p, accountNumber: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  IFSC Code
                </label>
                <input
                  type="text"
                  value={bank.ifsc}
                  onChange={(e) =>
                    setBank((p) => ({ ...p, ifsc: e.target.value.toUpperCase() }))
                  }
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 uppercase"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-[#173B78]">
            Invoice &amp; Default Tax Settings
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Invoice Prefix
              </label>
              <input
                type="text"
                value={invoiceCfg.prefix}
                onChange={(e) =>
                  setInvoiceCfg((p) => ({ ...p, prefix: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Next Sequence #
              </label>
              <input
                type="number"
                value={invoiceCfg.nextSequence}
                onChange={(e) =>
                  setInvoiceCfg((p) => ({ ...p, nextSequence: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Default HSN / SAC
              </label>
              <input
                type="text"
                value={invoiceCfg.defaultHsnSac}
                onChange={(e) =>
                  setInvoiceCfg((p) => ({ ...p, defaultHsnSac: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Default Tax Mode
              </label>
              <select
                value={invoiceCfg.defaultTaxMode}
                onChange={(e) =>
                  setInvoiceCfg((p) => ({ ...p, defaultTaxMode: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              >
                <option value="CGST_SGST">CGST + SGST</option>
                <option value="IGST">IGST</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Default CGST %
              </label>
              <input
                type="number"
                value={invoiceCfg.defaultCgstRate}
                onChange={(e) =>
                  setInvoiceCfg((p) => ({ ...p, defaultCgstRate: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Default SGST %
              </label>
              <input
                type="number"
                value={invoiceCfg.defaultSgstRate}
                onChange={(e) =>
                  setInvoiceCfg((p) => ({ ...p, defaultSgstRate: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#173B78]">
              Shared Backend Connection &amp; Account
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                backendStatus.state === 'connected'
                  ? 'bg-emerald-100 text-[#16804A]'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {backendStatus.state === 'connected' ? 'Backend Online' : 'Offline / Preview'}
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Shared Node.js Backend URL
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={apiUrl}
                  onChange={(e) => setApiUrl(e.target.value)}
                  placeholder="http://localhost:3000"
                  className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
                />
                <button
                  type="button"
                  onClick={handleTestBackendSync}
                  className="rounded-xl bg-[#EBF0F8] px-3.5 py-2 font-bold text-[#173B78] hover:bg-[#dce5f4]"
                >
                  Test &amp; Sync
                </button>
              </div>
            </div>

            {syncMessage ? (
              <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
                {syncMessage}
              </p>
            ) : null}

            {serverItems.length > 0 ? (
              <div className="space-y-2 rounded-xl border border-slate-200 p-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={itemTitle}
                    onChange={(e) => setItemTitle(e.target.value)}
                    placeholder="Add test item to backend..."
                    className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={handleAddBackendItem}
                    className="rounded-lg bg-[#173B78] px-3 py-1.5 font-bold text-white"
                  >
                    Add
                  </button>
                </div>
                {serverItems.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between text-[11px]"
                  >
                    <span>
                      #{it.id} {it.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteBackendItem(it.id)}
                      className="font-semibold text-[#D7192D]"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              <div>
                <p className="font-bold text-slate-800">{user?.name}</p>
                <p className="text-[11px] text-slate-500">
                  {user?.email} • {user?.branch}
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="rounded-xl bg-[#D7192D] px-4 py-2 font-bold text-white hover:bg-[#b51424]"
              >
                Logout
              </button>
            </div>
          </div>
        </section>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          className="rounded-xl bg-[#173B78] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#102A56]"
        >
          Save Settings
        </button>
      </div>
    </form>
  );
}
