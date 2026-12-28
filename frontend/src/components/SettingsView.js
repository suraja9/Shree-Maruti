'use client';

import { useState } from 'react';
import { useWebApp } from '@/context/WebAppContext';

export function SettingsView() {
  const { settings, updateSettings, user, logout } = useWebApp();

  const [company, setCompany] = useState(settings.company);
  const [bank, setBank] = useState(settings.bank);
  const [invoiceCfg, setInvoiceCfg] = useState(settings.invoice);
  const [receiptCfg, setReceiptCfg] = useState(settings.receipt || {});
  const [savedMsg, setSavedMsg] = useState('');

  const handleSaveAll = (e) => {
    e.preventDefault();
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
      receipt: {
        ...receiptCfg,
        nextSequence: Number(receiptCfg.nextSequence) || 1,
        paddingLength: Number(receiptCfg.paddingLength) || 3,
      },
    });
    setSavedMsg('Settings saved successfully.');
    setTimeout(() => setSavedMsg(''), 3000);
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
          <h3 className="mb-4 text-sm font-bold text-[#173B78]">
            Money Receipt Sequence &amp; Template
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Receipt Prefix (Optional)
              </label>
              <input
                type="text"
                value={receiptCfg.prefix ?? ''}
                onChange={(e) =>
                  setReceiptCfg((p) => ({ ...p, prefix: e.target.value }))
                }
                placeholder="e.g. MR/"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Next Receipt Seq #
              </label>
              <input
                type="number"
                value={receiptCfg.nextSequence ?? 16}
                onChange={(e) =>
                  setReceiptCfg((p) => ({ ...p, nextSequence: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Receipt Issuer Header
              </label>
              <input
                type="text"
                value={receiptCfg.issuerName ?? 'URBEE ASSOCIATES'}
                onChange={(e) =>
                  setReceiptCfg((p) => ({ ...p, issuerName: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-600">
                Copy Badge Label
              </label>
              <input
                type="text"
                value={receiptCfg.copyLabel ?? 'CUSTOMER COPY'}
                onChange={(e) =>
                  setReceiptCfg((p) => ({ ...p, copyLabel: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block font-semibold text-slate-600">
                Channel Partner Sub-heading
              </label>
              <input
                type="text"
                value={
                  receiptCfg.channelPartnerLine ??
                  'Authorized Channel Partner of Shree Maruti Courier'
                }
                onChange={(e) =>
                  setReceiptCfg((p) => ({
                    ...p,
                    channelPartnerLine: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block font-semibold text-slate-600">
                Receipt Address Line
              </label>
              <input
                type="text"
                value={
                  receiptCfg.address ??
                  'MM Market, Beltola Tiniali, Below Bank of India, Guwahati, Pin - 781028'
                }
                onChange={(e) =>
                  setReceiptCfg((p) => ({ ...p, address: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2"
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-bold text-[#173B78]">
            Account
          </h3>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#173B78] text-sm font-bold uppercase text-white">
                {String(user?.name || 'U').slice(0, 2)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">
                  {user?.name || 'Accounts'}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {user?.role} • {user?.branch}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              className="shrink-0 whitespace-nowrap rounded-xl bg-[#D7192D] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#b51424]"
            >
              Logout
            </button>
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
