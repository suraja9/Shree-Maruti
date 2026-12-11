// The app's services with Supabase switched on, against backend/schema.sql on a real Postgres
// engine (see fakeSupabase.mjs). These tests share one database and run in order.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';
import { addUser, startDatabase } from './fakeSupabase.mjs';

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
globalThis.fakeDb = await startDatabase();
await addUser(fakeDb, 'owner@shreemaruti.example', 'owner-pass');
await addUser(fakeDb, 'staff@shreemaruti.example', 'staff-pass');
const leaverId = await addUser(fakeDb, 'leaver@shreemaruti.example', 'leaver-pass');
await fakeDb.query('update public.profiles set active = true'); // the owner switches staff on

register('./stubs.mjs', import.meta.url);
const load = (path) => import(new URL(`../src/${path}`, import.meta.url).href);
const auth = await load('services/auth/authService.js');
const customers = await load('services/customer/customerService.js');
const invoices = await load('services/invoice/invoiceService.js');
const settings = await load('services/settings/settingsService.js');
const reports = await load('services/reports/reportsService.js');
const { mockStore } = await load('services/mock/mockStore.js');

const signIn = (who, password = `${who}-pass`) =>
  auth.login({ identifier: `${who}@shreemaruti.example`, password, rememberMe: true });
const base = {
  invoiceDate: '10/12/2026',
  hsnSac: '996812',
  placeOfSupply: 'WEST BENGAL (19)',
  shipments: [{ docketNumber: 'AWB100', amount: '1000.00', destination: 'KOLKATA' }],
  taxConfig: { taxMode: 'IGST', cgstRate: 9, sgstRate: 9, igstRate: 18 },
};
let customer;

test('sign in with email and password; the first account is the owner', async () => {
  await assert.rejects(signIn('staff', 'wrong-pass'), /Wrong email or password/);
  const { user } = await signIn('owner');
  assert.equal(user.role, 'owner');
  assert.equal(user.name, 'owner');
  assert.deepEqual((await auth.restoreSession()).user, user, '"Keep me signed in" survives a restart');
  await auth.logout();
  assert.equal(await auth.restoreSession(), null);
  assert.equal((await signIn('staff')).user.role, 'staff');
});

test('staff add customers and issue invoices; the database numbers and totals them', async () => {
  customer = await customers.createCustomer({
    companyName: 'EASTERN PHARMA DISTRIBUTORS',
    billingAddress: 'Salt Lake Sector V, Kolkata, West Bengal - 700091',
    gstin: '19AAECE7741P1Z5',
    placeOfSupply: 'WEST BENGAL (19)',
    stateCode: '19',
    isActive: true,
  });
  assert.equal((await customers.updateCustomer(customer.id, { ...customer, phone: '+91 98300 55667' })).phone, '+91 98300 55667');
  assert.deepEqual((await customers.listCustomers()).map((c) => c.id), [customer.id]);

  const preview = await invoices.getNextInvoiceNumber();
  assert.equal(preview, 'CR/BEL/0048');
  const draft = await invoices.createInvoice({ ...base, customerId: customer.id, customerName: customer.companyName, status: 'DRAFT' });
  assert.equal(draft.invoiceNumber, '');
  const issued = await invoices.updateInvoice(draft.id, { ...draft, status: 'FINALIZED' });
  assert.equal(issued.invoiceNumber, preview);
  assert.equal(issued.grandTotal, 1180);
  assert.equal(issued.igstAmount, 180);
  assert.equal(issued.invoiceDate, '10/12/2026');
  assert.deepEqual(await invoices.getInvoiceById(issued.id), issued);
  assert.equal(await invoices.getNextInvoiceNumber(), 'CR/BEL/0049');
});

test('staff cannot cancel, delete an issued invoice, or change settings', async () => {
  const [issued] = await invoices.listInvoices();
  await assert.rejects(
    invoices.updateInvoice(issued.id, { status: 'CANCELLED', allowStatusTransitionOnly: true }),
    /Only the owner can cancel/
  );
  await assert.rejects(invoices.deleteInvoice(issued.id), /Only drafts can be deleted/);
  await assert.rejects(settings.updateSettings({ bank: { accountNumber: '1' } }), /Only the owner can change settings/);
  assert.equal((await settings.getSettings()).bank.accountNumber, '502000XXXXXX2930');

  const draft = await invoices.createInvoice({ ...base, customerName: 'WALK-IN', status: 'DRAFT' });
  await invoices.deleteInvoice(draft.id);
  await assert.rejects(invoices.getInvoiceById(draft.id), /not found/);
});

test('payments, docket checks, dashboard and reports use the shared data', async () => {
  const [issued] = await invoices.listInvoices();
  assert.deepEqual(await invoices.findBilledDockets(['awb100']), [{ docketNumber: 'AWB100', invoiceNumber: issued.invoiceNumber }]);

  let dash = await reports.getDashboardSummary();
  assert.equal(dash.summary.totalInvoices, 1);
  assert.equal(dash.summary.outstandingAmount, 1180);
  assert.equal(dash.summary.totalCustomers, 1);
  assert.ok((await invoices.setInvoicePaid(issued.id, true)).paidAt);
  dash = await reports.getDashboardSummary();
  assert.equal(dash.summary.outstandingAmount, 0);

  const report = await reports.getReportsData({});
  assert.equal(report.taxSummary.invoiceCount, 1);
  assert.equal(report.taxSummary.igstAmount, 180);
  assert.equal(report.taxSummary.totalInvoicedAmount, 1180);
  assert.equal(mockStore.invoices.some((i) => i.id === issued.id), false, 'nothing is kept on the phone');
});

test('the owner cancels invoices and changes settings; Back Up Data holds everything', async () => {
  await auth.logout();
  await signIn('owner');
  const [issued] = await invoices.listInvoices();
  assert.equal((await invoices.updateInvoice(issued.id, { status: 'CANCELLED', allowStatusTransitionOnly: true })).status, 'CANCELLED');
  assert.equal((await reports.getDashboardSummary()).summary.totalInvoices, 0, 'cancelled is not revenue');

  const saved = await settings.updateSettings({ bank: { accountNumber: '50200012345678' }, invoice: { prefix: 'CR/BEL/' } });
  assert.equal(saved.bank.accountNumber, '50200012345678');
  assert.equal(saved.invoice.nextSequence, 49, 'a save without the counter keeps it');

  await settings.shareBackup().catch(() => {}); // the file is written; the test phone has no share sheet
  const backup = JSON.parse(globalThis.fakeDisk.get(`cache/shree-maruti-backup-${new Date().toISOString().slice(0, 10)}.json`));
  assert.equal(backup.invoices.length, 1);
  assert.equal(backup.customers.length, 1);
  assert.equal(backup.settings.bank.accountNumber, '50200012345678');
});

test('passwords change only with the current one; a switched-off account cannot sign in', async () => {
  await assert.rejects(auth.changePassword({ currentPassword: 'nope', newPassword: 'new-pass-1' }), /current password is wrong/);
  await auth.changePassword({ currentPassword: 'owner-pass', newPassword: 'new-pass-1' });
  await auth.logout();
  await assert.rejects(signIn('owner'), /Wrong email or password/);
  await signIn('owner', 'new-pass-1');

  await fakeDb.query('update public.profiles set active = false where id = $1', [leaverId]);
  await assert.rejects(signIn('leaver'), /switched off/);
});
