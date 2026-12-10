// Invoice rules, tested in the app's built-in fake-data mode (mock mode).
// The future server must follow the same rules.
// These tests share one in-memory store and run in order.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

register('./stubs.mjs', import.meta.url);
const load = (path) => import(new URL(`../src/${path}`, import.meta.url).href);
const svc = await load('services/invoice/invoiceService.js');
const { mockStore, computeDashboardSummary } = await load('services/mock/mockStore.js');
const settingsSvc = await load('services/settings/settingsService.js');
const auth = await load('services/auth/authService.js');
const api = await load('services/api/apiClient.js');
const { buildInvoicePdfHtml } = await load('utils/invoiceHtml.js');

const base = {
  invoiceDate: '10/12/2026',
  customerName: 'TEST CUSTOMER',
  shipments: [{ amount: '100' }],
  taxConfig: { taxMode: 'IGST', igstRate: 18 },
};

test('drafts get no number; numbers are given on finalize, in order', async () => {
  const draft = await svc.createInvoice({ ...base, status: 'DRAFT' });
  assert.equal(draft.invoiceNumber, '');
  const fin = await svc.createInvoice({ ...base, status: 'FINALIZED' });
  assert.equal(fin.invoiceNumber, 'CR/BEL/0048');
  const finDraft = await svc.updateInvoice(draft.id, { status: 'FINALIZED', allowStatusTransitionOnly: true });
  assert.equal(finDraft.invoiceNumber, 'CR/BEL/0049');
});

test('a status change applies only the status, and only allowed steps', async () => {
  const fin = mockStore.invoices.find((i) => i.invoiceNumber === 'CR/BEL/0048');
  const sent = await svc.updateInvoice(fin.id, { status: 'SENT', allowStatusTransitionOnly: true, grandTotal: 1 });
  assert.equal(sent.status, 'SENT');
  assert.notEqual(sent.grandTotal, 1);
  assert.equal('allowStatusTransitionOnly' in sent, false);
  await assert.rejects(svc.updateInvoice(fin.id, { status: 'DRAFT', allowStatusTransitionOnly: true }));
  await assert.rejects(svc.updateInvoice(fin.id, { grandTotal: 1 }), /cannot be modified/);
  const cancelled = await svc.updateInvoice(fin.id, { status: 'CANCELLED', allowStatusTransitionOnly: true });
  assert.equal(cancelled.status, 'CANCELLED');
});

test('a number already used is skipped when the counter is set back', async () => {
  mockStore.settings.invoice.nextSequence = 48;
  const next = await svc.createInvoice({ ...base, status: 'FINALIZED' });
  assert.equal(next.invoiceNumber, 'CR/BEL/0050');
});

test('saving settings without the counter keeps it', async () => {
  await settingsSvc.updateSettings({ invoice: { prefix: 'CR/BEL/' } });
  assert.equal(mockStore.settings.invoice.nextSequence, 51);
});

test('only drafts can be deleted', async () => {
  const draft = await svc.createInvoice({ ...base, status: 'DRAFT' });
  await svc.deleteInvoice(draft.id);
  assert.equal(mockStore.invoices.some((i) => i.id === draft.id), false);
  const fin = mockStore.invoices.find((i) => i.status === 'FINALIZED');
  await assert.rejects(svc.deleteInvoice(fin.id), /Only drafts/);
});

test('login keeps the token in memory even without "Keep me signed in"', async () => {
  await auth.login({ identifier: 'billing', password: 'abcd', rememberMe: false });
  assert.ok(api.getAuthToken());
  await auth.logout();
  assert.equal(api.getAuthToken(), null);
});

test('the PDF title says what the invoice is', () => {
  const html = (status, invoiceNumber = '') => buildInvoicePdfHtml({ status, invoiceNumber, shipments: [] }, {});
  assert.match(html('DRAFT'), /DRAFT - NOT A TAX INVOICE/);
  assert.match(html('CANCELLED', 'CR/BEL/0048'), /CANCELLED - NOT VALID/);
  assert.match(html('FINALIZED', 'CR/BEL/0048'), /class="banner">TAX INVOICE</);
  // the footer must agree with the banner
  assert.match(html('DRAFT'), /&mdash; DRAFT - NOT A TAX INVOICE</);
  assert.match(html('FINALIZED', 'CR/BEL/0048'), /&mdash; TAX INVOICE \(CR\/BEL\/0048\)</);
});

test('a docket already on another invoice is found, unless that invoice is cancelled', async () => {
  const inv = await svc.createInvoice({ ...base, status: 'FINALIZED', shipments: [{ amount: '100', docketNumber: 'DUP-1' }] });
  assert.deepEqual(await svc.findBilledDockets([' dup-1 ', 'NEW-9']), [
    { docketNumber: 'DUP-1', invoiceNumber: inv.invoiceNumber },
  ]);
  assert.deepEqual(await svc.findBilledDockets(['DUP-1'], inv.id), [], 'its own invoice does not count');
  await svc.updateInvoice(inv.id, { status: 'CANCELLED', allowStatusTransitionOnly: true });
  assert.deepEqual(await svc.findBilledDockets(['DUP-1']), []);
});

test('only issued invoices can be paid; outstanding counts the unpaid ones', async () => {
  const fin = await svc.createInvoice({ ...base, status: 'FINALIZED' }); // 100 + 18% IGST = 118
  const draft = await svc.createInvoice({ ...base, status: 'DRAFT' });
  await assert.rejects(svc.setInvoicePaid(draft.id, true), /Only finalized or sent/);

  const outstanding = () => Math.round(computeDashboardSummary().summary.outstandingAmount * 100);
  const before = outstanding();
  assert.ok((await svc.setInvoicePaid(fin.id, true)).paidAt);
  assert.equal(before - outstanding(), 11800, 'paid invoice leaves outstanding');
  assert.equal((await svc.setInvoicePaid(fin.id, false)).paidAt, null);
  assert.equal(outstanding(), before);
});
