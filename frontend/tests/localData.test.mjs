// Without a backend, the app keeps all data in one file on the phone.
import assert from 'node:assert/strict';
import { register } from 'node:module';
import test from 'node:test';

register('./stubs.mjs', import.meta.url);
const load = (path) => import(new URL(`../src/${path}`, import.meta.url).href);
const svc = await load('services/invoice/invoiceService.js');
const store = await load('services/mock/mockStore.js');
const disk = globalThis.fakeDisk;
const FILE = 'doc/shree-maruti-data.json';

const base = {
  invoiceDate: '10/12/2026',
  customerName: 'SAVED CUSTOMER',
  shipments: [{ amount: '100' }],
  taxConfig: { taxMode: 'IGST', igstRate: 18 },
};

test('a new invoice is saved and comes back after a restart', async () => {
  const created = await svc.createInvoice({ ...base, status: 'FINALIZED' });
  assert.ok(disk.get(FILE).includes(created.id));
  assert.ok(!disk.has(`${FILE}.tmp`), 'temp file is swapped in, not left behind');

  store.mockStore.invoices = []; // what a restart looks like: memory is empty
  store.loadLocalData();
  assert.ok(store.mockStore.invoices.some((inv) => inv.id === created.id));
});

test('a save cut off half-way still loads from the temp copy', () => {
  const saved = disk.get(FILE);
  disk.delete(FILE);
  disk.set(`${FILE}.tmp`, saved);
  store.mockStore.invoices = [];
  store.loadLocalData();
  assert.ok(store.mockStore.invoices.length > 0);
  disk.set(FILE, saved);
  disk.delete(`${FILE}.tmp`);
});

test('an unreadable file is kept aside, not overwritten', () => {
  const before = store.mockStore.invoices.length;
  disk.set(FILE, '{"broken');
  store.loadLocalData();
  assert.equal(store.mockStore.invoices.length, before, 'keeps what it had');
  const kept = [...disk.keys()].find((k) => k.includes('unreadable-'));
  assert.equal(disk.get(kept), '{"broken');
});
