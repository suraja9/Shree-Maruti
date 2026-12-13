'use client';

import { useState } from 'react';
import { useWebApp } from '@/context/WebAppContext';
import { Icon } from './Icons';

export function LoginView() {
  const { login, settings, backendStatus } = useWebApp();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    try {
      login({ identifier, password, rememberMe });
    } catch (err) {
      setError(err.message || 'Sign in failed.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#E8EEF6] px-4 py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl md:grid-cols-12">
        {/* LEFT BRAND PANEL */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-[#173B78] p-8 text-white md:col-span-5">
          <div className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/5" />
          <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-white/5" />

          <div>
            <div className="inline-flex rounded-xl bg-white px-4 py-2 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/shree-maruti-logo.png"
                alt="Shree Maruti"
                className="h-10 w-auto object-contain"
              />
            </div>

            <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-slate-200">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D7192D]" />
              GST Invoice &amp; Billing Suite
            </div>

            <h2 className="mt-4 text-2xl font-bold leading-snug tracking-tight">
              Courier Billing, Simplified.
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {settings.company.channelPartner}
            </p>
          </div>

          <div className="mt-8 space-y-3 border-t border-white/15 pt-5 text-xs text-slate-200">
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/10">
                <Icon name="truck" className="h-3.5 w-3.5 text-white" />
              </span>
              <span>Multi-shipment AIR &amp; SURFACE entry</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/10">
                <Icon name="rupee" className="h-3.5 w-3.5 text-white" />
              </span>
              <span>Exact paise CGST / SGST / IGST calculation</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-white/10">
                <Icon name="printer" className="h-3.5 w-3.5 text-white" />
              </span>
              <span>Print-ready A4 Tax Invoice PDFs</span>
            </div>
          </div>
        </div>

        {/* RIGHT FORM PANEL */}
        <div className="flex flex-col justify-center p-8 md:col-span-7 md:p-10">
          <div className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-[#173B78]">
              Welcome Back
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Sign in to access your invoices, customers &amp; GST reports
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Email or Username <span className="text-[#D7192D]">*</span>
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g. billing@shreemaruti.example"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#173B78] focus:bg-white focus:ring-2 focus:ring-[#173B78]/15"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Password <span className="text-[#D7192D]">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (min 4 characters)"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 pr-16 text-sm text-slate-900 outline-none transition focus:border-[#173B78] focus:bg-white focus:ring-2 focus:ring-[#173B78]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#173B78] hover:underline"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between pt-1 text-xs font-medium text-slate-600">
              <span>Keep me signed in on this browser</span>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded accent-[#173B78]"
              />
            </label>

            {error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#D7192D]">
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#173B78] py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#102A56]"
            >
              Sign In to Workspace
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-[11px] text-slate-500">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  backendStatus.state === 'connected'
                    ? 'bg-[#16804A]'
                    : 'bg-amber-500'
                }`}
              />
              <span>
                {backendStatus.state === 'connected'
                  ? `Shared Backend Online`
                  : 'Preview Mode (Local Storage)'}
              </span>
            </div>
            <span className="font-mono text-[10px] text-slate-400">
              {settings.apiConfig.baseUrl}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
