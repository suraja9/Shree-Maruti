'use client';

import { useMemo } from 'react';
import { useWebApp } from '@/context/WebAppContext';
import { computeDashboardMetrics } from '@/lib/analytics';
import { formatCompactINR, formatINR } from '@/lib/money';
import { Icon } from './Icons';
import { StatusBadge } from './StatusBadge';

export function DashboardView({ onNavigate, onOpenInvoice }) {
  const { invoices, customers, user } = useWebApp();

  const metrics = useMemo(
    () => computeDashboardMetrics(invoices, customers),
    [invoices, customers]
  );

  const { summary, monthlyTrend, customerRevenue, recentInvoices } = metrics;
  const maxRev = Math.max(...monthlyTrend.map((m) => m.revenue), 1000);
  const maxCount = Math.max(...monthlyTrend.map((m) => m.count), 1);
  const maxCust = Math.max(...customerRevenue.map((c) => c.revenue), 1);

  // Build crisp SVG line/area coordinates for Monthly Revenue Trend
  const chartW = 520;
  const chartH = 160;
  const padL = 52;
  const padR = 20;
  const padT = 18;
  const padB = 26;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const trendPoints = monthlyTrend.map((m, idx) => {
    const x =
      monthlyTrend.length <= 1
        ? padL + plotW / 2
        : padL + (idx / (monthlyTrend.length - 1)) * plotW;
    const y = padT + plotH - ((m.revenue || 0) / maxRev) * plotH;
    return { x, y, ...m };
  });

  const linePath = trendPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    trendPoints.length > 0
      ? `${linePath} L ${trendPoints[trendPoints.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${trendPoints[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  return (
    <div className="space-y-6">
      {/* EXECUTIVE HERO CARD */}
      <div className="relative overflow-hidden rounded-2xl bg-[#173B78] p-6 text-white shadow-md">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-white/5" />

        <div className="relative flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-slate-200">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D7192D]" />
              Billing Overview • {summary.currentMonthLabel}
            </div>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight">
              Welcome back, {user?.name || 'Accounts'}
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Create courier invoices, calculate GST automatically &amp; generate print-ready Tax Invoice PDFs.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
            >
              <Icon name="reports" className="h-4 w-4" />
              <span>GST Reports</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('create')}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-[#173B78] shadow-sm transition hover:bg-slate-100"
            >
              <Icon name="plus-file" className="h-4 w-4 text-[#D7192D]" />
              <span>Create New Invoice</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI GRID */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="h-1 bg-[#173B78]" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">
                Total Invoiced Amount
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF0F8] text-[#173B78]">
                <Icon name="rupee" className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-nums mt-3 text-2xl font-extrabold text-slate-900">
              {formatINR(summary.totalInvoicedAmount)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Cumulative billed value
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="h-1 bg-[#16804A]" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">
                Current Month Revenue
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-[#16804A]">
                <Icon name="calendar" className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-nums mt-3 text-2xl font-extrabold text-slate-900">
              {formatINR(summary.currentMonthRevenue)}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Invoiced in {summary.currentMonthLabel}
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="h-1 bg-[#D7192D]" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">
                Total Invoices
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCEBEE] text-[#D7192D]">
                <Icon name="invoices" className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-nums mt-3 text-2xl font-extrabold text-slate-900">
              {summary.totalInvoices}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Active bills issued
            </p>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="h-1 bg-[#173B78]" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">
                Active Customers
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EBF0F8] text-[#173B78]">
                <Icon name="customers" className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-nums mt-3 text-2xl font-extrabold text-slate-900">
              {summary.totalCustomers}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Registered billing accounts
            </p>
          </div>
        </div>
      </div>

      {/* INVOICED REVENUE DISCLAIMER */}
      <div className="flex items-center gap-2 rounded-xl border border-[#173B78]/15 bg-[#EBF0F8]/70 px-4 py-2.5 text-xs font-medium text-[#173B78]">
        <span>
          Figures reflect <strong>invoiced revenue</strong> (excluding cancelled bills), not confirmed cash received or net profit.
        </span>
      </div>

      {/* CHARTS ROW */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#173B78]">
                Monthly Invoiced Revenue Trend
              </h3>
              <p className="text-[11px] text-slate-500">
                Gross invoiced value across recent billing periods
              </p>
            </div>
            <span className="rounded-full bg-[#EBF0F8] px-2.5 py-1 text-[11px] font-bold text-[#173B78]">
              INR (₹)
            </span>
          </div>

          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full overflow-visible">
            {[0, 0.5, 1].map((ratio) => {
              const y = padT + plotH * (1 - ratio);
              return (
                <g key={ratio}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={padL + plotW}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3}
                    fontSize="10"
                    fill="#64748B"
                    textAnchor="end"
                  >
                    {formatCompactINR(maxRev * ratio)}
                  </text>
                </g>
              );
            })}
            {areaPath ? <path d={areaPath} fill="#EBF0F8" opacity="0.85" /> : null}
            {linePath ? (
              <path
                d={linePath}
                fill="none"
                stroke="#173B78"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            ) : null}
            {trendPoints.map((p, idx) => (
              <g key={p.monthKey}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={idx === trendPoints.length - 1 ? 5 : 4}
                  fill={idx === trendPoints.length - 1 ? '#D7192D' : '#FFFFFF'}
                  stroke={idx === trendPoints.length - 1 ? '#FFFFFF' : '#173B78'}
                  strokeWidth="2"
                />
                <text
                  x={p.x}
                  y={chartH - 6}
                  fontSize="10"
                  fill="#64748B"
                  textAnchor="middle"
                >
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#173B78]">
                Monthly Invoice Count
              </h3>
              <p className="text-[11px] text-slate-500">
                Bills issued per month
              </p>
            </div>
            <span className="rounded-full bg-[#FCEBEE] px-2.5 py-1 text-[11px] font-bold text-[#D7192D]">
              Bills
            </span>
          </div>

          <div className="flex h-44 items-end gap-3 border-b border-slate-200 pb-2 pt-4">
            {monthlyTrend.map((m, idx) => {
              const pct = Math.max(14, Math.round((m.count / maxCount) * 100));
              const isLatest = idx === monthlyTrend.length - 1;
              return (
                <div key={m.monthKey} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="tabular-nums text-xs font-bold text-slate-800">
                    {m.count}
                  </span>
                  <div className="flex h-28 w-full items-end justify-center">
                    <div
                      style={{ height: `${pct}%` }}
                      className={`w-full max-w-[36px] rounded-t-lg transition-all ${
                        isLatest ? 'bg-[#D7192D]' : 'bg-[#173B78]'
                      }`}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* CUSTOMER LEADERBOARD + RECENT INVOICES */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#173B78]">
              Top Customers by Billed Value
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('customers')}
              className="text-xs font-bold text-[#173B78] hover:underline"
            >
              Manage →
            </button>
          </div>
          <div className="space-y-4">
            {customerRevenue.map((cust, idx) => {
              const pct = Math.max(8, Math.round((cust.revenue / maxCust) * 100));
              return (
                <div key={cust.customerName}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EBF0F8] text-[10px] font-bold text-[#173B78]">
                        {idx + 1}
                      </span>
                      <span className="truncate font-semibold text-slate-800">
                        {cust.customerName}
                      </span>
                    </div>
                    <span className="tabular-nums shrink-0 font-bold text-[#173B78]">
                      {formatINR(cust.revenue)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${pct}%` }}
                      className={`h-full rounded-full ${
                        idx === 0 ? 'bg-[#173B78]' : 'bg-[#3B63A8]'
                      }`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#173B78]">Recent Invoices</h3>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="text-xs font-bold text-[#173B78] hover:underline"
            >
              View All →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3 font-semibold">Invoice No</th>
                  <th className="py-2.5 pr-3 font-semibold">Customer</th>
                  <th className="py-2.5 pr-3 font-semibold">Date</th>
                  <th className="py-2.5 pr-3 text-right font-semibold">Amount</th>
                  <th className="py-2.5 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentInvoices.map((inv) => (
                  <tr
                    key={inv.id}
                    onClick={() => onOpenInvoice(inv.id)}
                    className="cursor-pointer transition hover:bg-slate-50"
                  >
                    <td className="py-3 pr-3 font-mono font-bold text-[#173B78]">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-slate-800">{inv.customerName}</p>
                      <p className="text-[10px] text-slate-400">
                        {inv.shipmentCount || inv.shipments?.length || 0} shipments
                      </p>
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap text-slate-600">
                      {inv.invoiceDate}
                    </td>
                    <td className="tabular-nums py-3 pr-3 text-right font-bold text-slate-900 whitespace-nowrap">
                      {formatINR(inv.grandTotal)}
                    </td>
                    <td className="py-3 text-right">
                      <StatusBadge status={inv.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
