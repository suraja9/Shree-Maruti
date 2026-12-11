// Report rules, tested in the app's built-in fake-data mode (mock mode).
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

register('./stubs.mjs', import.meta.url);
const load = (path) => import(new URL(`../src/${path}`, import.meta.url).href);
const reports = await load('services/reports/reportsService.js');
const { mockStore } = await load('services/mock/mockStore.js');

test('drafts and cancelled invoices are not revenue', async () => {
  assert.ok(mockStore.invoices.some((i) => i.status === 'DRAFT'));
  const r = await reports.getReportsData();
  assert.ok(r.invoices.every((i) => i.status === 'FINALIZED' || i.status === 'SENT'));
  const d = await reports.getDashboardSummary();
  assert.equal(d.summary.totalInvoices, r.invoices.length);
});

test('the monthly chart follows the date filter and matches the totals', async () => {
  const r = await reports.getReportsData({ fromDate: new Date(2026, 10, 1), toDate: new Date(2026, 10, 30) });
  assert.ok(r.invoices.length > 0);
  assert.deepEqual(r.monthlyTrend.map((m) => m.monthKey), ['2026-11']);
  assert.equal(r.monthlyTrend[0].revenue, r.taxSummary.totalInvoicedAmount);
  assert.equal(r.monthlyTrend[0].count, r.invoices.length);
});

test('the report PDF escapes customer and company names', async () => {
  await reports.exportReportPdf(
    { taxSummary: {}, invoices: [{ invoiceNumber: 'X', customerName: '<NEW> & Co', status: 'SENT' }] },
    'A<B'
  );
  assert.match(globalThis.lastHtml, /&lt;NEW&gt; &amp; Co/);
  assert.match(globalThis.lastHtml, /A&lt;B/);
});
