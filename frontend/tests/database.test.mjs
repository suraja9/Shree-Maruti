// The Supabase database (backend/schema.sql) on a real Postgres engine (PGlite), with the few
// Supabase pieces it relies on (auth.users, auth.uid(), the anon/authenticated roles) stood in.
// Each request runs the way Supabase runs it: as the signed-in person, under row-level security.
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import test from 'node:test';

register('./stubs.mjs', import.meta.url);
const load = (path) => import(new URL(`../src/${path}`, import.meta.url).href);
const { calculateInvoiceTotals } = await load('utils/money.js');
const { INITIAL_CUSTOMERS, INITIAL_INVOICES } = await load('services/mock/mockData.js');
const rows = await load('services/api/rows.js');

const db = new PGlite();
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  -- Supabase grants both roles everything in public by default; the schema must take it back.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
`);
await db.exec(readFileSync(new URL('../../backend/schema.sql', import.meta.url), 'utf8'));

const addUser = async (email) =>
  (await db.query('insert into auth.users (email) values ($1) returning id', [email])).rows[0].id;
const owner = await addUser('owner@shreemaruti.example'); // the first account is the owner
const staff = await addUser('staff@shreemaruti.example');
const leaver = await addUser('leaver@shreemaruti.example');
const ANON = null;

// One request, as Supabase runs it. Rows come back as JSON, the way the app receives them.
async function as(user, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify(user ? { sub: user, role: 'authenticated' } : { role: 'anon' }),
    ]);
    return (await tx.query(sql, params)).rows.map((r) => r.row ?? r);
  });
}
const param = (v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v);
const insert = async (user, table, row) => {
  const keys = Object.keys(row);
  const sql = `insert into public.${table} (${keys}) values (${keys.map((_, i) => `$${i + 1}`)}) returning to_jsonb(${table}) as row`;
  return (await as(user, sql, keys.map((k) => param(row[k]))))[0];
};
const update = async (user, table, id, patch) => {
  const keys = Object.keys(patch);
  const sets = keys.map((k, i) => `${k} = $${i + 2}`).join(', ');
  const sql = `update public.${table} set ${sets} where id = $1 returning to_jsonb(${table}) as row`;
  return (await as(user, sql, [id, ...keys.map((k) => param(patch[k]))]))[0];
};
const nextSequence = async () =>
  Number((await db.query(`select invoice ->> 'nextSequence' as n from public.settings`)).rows[0].n);

const customer = await insert(staff, 'customers', rows.customerToRow(INITIAL_CUSTOMERS[0]));
const base = {
  invoiceDate: '10/12/2026',
  customerId: customer.id,
  customerName: customer.company_name,
  shipments: [{ docketNumber: 'AWB1', amount: '100.00' }],
  taxConfig: { taxMode: 'IGST', cgstRate: 9, sgstRate: 9, igstRate: 18 },
};
const newInvoice = async (status, extra = {}, user = staff) =>
  insert(user, 'invoices', rows.invoiceToRow({ ...base, status, ...extra }));

test('the database works out the same totals as the app, to the paisa', async () => {
  const MONEY_KEYS = ['taxablePaise', 'cgstPaise', 'sgstPaise', 'igstPaise', 'totalTaxPaise', 'grandTotalPaise',
    'taxableValue', 'cgstAmount', 'sgstAmount', 'igstAmount', 'totalTaxAmount', 'grandTotal',
    'cgstRate', 'sgstRate', 'igstRate', 'taxMode'];
  const check = async (invoice) => {
    const saved = rows.invoiceFromRow(await newInvoice('DRAFT', invoice));
    const expected = calculateInvoiceTotals(invoice.shipments, invoice.taxConfig);
    for (const k of MONEY_KEYS) assert.equal(saved[k], expected[k], `${k} for ${JSON.stringify(invoice)}`);
  };

  for (const inv of INITIAL_INVOICES) {
    await check({ shipments: inv.shipments, taxConfig: inv.taxConfig });
  }
  // Random invoices, including odd rates where rounding could differ.
  const RATES = [0, 0.1, 0.25, 1.5, 2.5, 3, 5, 6, 9, 12, 12.75, 14, 18, 28, 33.33];
  const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
  for (let i = 0; i < 300; i++) {
    const shipments = Array.from({ length: 1 + Math.floor(Math.random() * 6) }, () => ({
      amount: (Math.floor(Math.random() * 9999999) / 100 + 0.01).toFixed(2),
    }));
    const taxConfig = { taxMode: pickOne(['CGST_SGST', 'IGST']), cgstRate: pickOne(RATES), sgstRate: pickOne(RATES), igstRate: pickOne(RATES) };
    await check({ shipments, taxConfig });
  }
});

test('an invoice comes back from the database as the app wrote it', async () => {
  const sent = { ...INITIAL_INVOICES[0], customerId: customer.id, status: 'DRAFT' };
  const back = rows.invoiceFromRow(await insert(staff, 'invoices', rows.invoiceToRow(sent)));
  for (const k of ['invoiceDate', 'customerName', 'customerGstin', 'customerAddress', 'placeOfSupply', 'hsnSac', 'shipments', 'taxConfig']) {
    assert.deepEqual(back[k], sent[k], k);
  }
  assert.equal(back.invoiceNumber, '');
  assert.equal(back.shipmentCount, sent.shipments.length);
  assert.equal(back.createdBy, staff);

  const c = rows.customerFromRow(customer);
  for (const k of ['companyName', 'billingAddress', 'gstin', 'placeOfSupply', 'stateCode', 'contactPerson', 'phone', 'email', 'isActive']) {
    assert.deepEqual(c[k], INITIAL_CUSTOMERS[0][k], k);
  }
});

test('invoice numbers are given on finalize, in order, never twice', async () => {
  const start = await nextSequence();
  const draft = await newInvoice('DRAFT', { invoiceNumber: 'CR/BEL/9999' });
  assert.equal(draft.invoice_number, '', 'a draft has no number, whatever the app sends');

  const a = await newInvoice('FINALIZED');
  const b = await update(staff, 'invoices', draft.id, { status: 'FINALIZED' });
  assert.equal(a.invoice_number, `CR/BEL/${String(start).padStart(4, '0')}`);
  assert.equal(b.invoice_number, `CR/BEL/${String(start + 1).padStart(4, '0')}`);
  assert.equal(await nextSequence(), start + 2);

  // The owner sets the counter back: used numbers are skipped, never given again.
  await update(owner, 'settings', 1, { invoice: { nextSequence: start } });
  const c = await newInvoice('FINALIZED');
  assert.equal(c.invoice_number, `CR/BEL/${String(start + 2).padStart(4, '0')}`);

  const renumbered = await update(staff, 'invoices', c.id, { invoice_number: 'X' });
  assert.equal(renumbered.invoice_number, c.invoice_number, 'the number of an issued invoice never changes');
  await assert.rejects(as(staff, 'select public.take_invoice_number()'), /permission denied/);
});

test('an issued invoice is never edited, only sent, cancelled by the owner, or paid', async () => {
  const inv = await newInvoice('FINALIZED');
  const edited = await update(staff, 'invoices', inv.id, {
    customer_name: 'SOMEONE ELSE',
    shipments: [{ amount: '1.00' }],
    grand_total_paise: 1,
  });
  assert.equal(edited.customer_name, inv.customer_name);
  assert.deepEqual(edited.shipments, inv.shipments);
  assert.equal(edited.grand_total_paise, inv.grand_total_paise);

  await assert.rejects(update(staff, 'invoices', inv.id, { status: 'DRAFT' }), /FINALIZED invoice cannot be changed to DRAFT/);
  await assert.rejects(update(staff, 'invoices', inv.id, { status: 'CANCELLED' }), /Only the owner can cancel/);
  assert.equal((await update(staff, 'invoices', inv.id, { status: 'SENT' })).status, 'SENT');
  assert.equal((await update(owner, 'invoices', inv.id, { status: 'CANCELLED' })).status, 'CANCELLED');
  await assert.rejects(update(owner, 'invoices', inv.id, { status: 'SENT' }), /CANCELLED invoice cannot be changed/);

  const draft = await newInvoice('DRAFT');
  await assert.rejects(newInvoice('SENT'), /must be a draft or finalized/);
  await assert.rejects(update(staff, 'invoices', draft.id, { paid_at: new Date().toISOString() }), /Only finalized or sent/);

  const issued = await newInvoice('FINALIZED');
  const paid = await update(staff, 'invoices', issued.id, { paid_at: '2001-01-01T00:00:00Z' });
  assert.ok(Date.now() - Date.parse(paid.paid_at) < 60000, 'the database writes the time it was marked paid');
  assert.equal((await update(staff, 'invoices', issued.id, { paid_at: null })).paid_at, null);
});

test('bad shipments are refused', async () => {
  await assert.rejects(newInvoice('DRAFT', { shipments: [] }), /at least one shipment/);
  await assert.rejects(newInvoice('DRAFT', { shipments: [{ amount: 'abc' }] }), /amount like 1250.00/);
  await assert.rejects(newInvoice('DRAFT', { shipments: [{ amount: '-5.00' }] }), /amount like 1250.00/);
  await assert.rejects(newInvoice('DRAFT', { taxConfig: { taxMode: 'IGST', igstRate: 150 } }), /check constraint/);
});

test('only drafts can be deleted', async () => {
  const draft = await newInvoice('DRAFT');
  const issued = await newInvoice('FINALIZED');
  assert.equal((await as(staff, 'delete from public.invoices where id = $1 returning id', [issued.id])).length, 0);
  assert.equal((await as(staff, 'delete from public.invoices where id = $1 returning id', [draft.id])).length, 1);
});

test('who can see and change what', async () => {
  // Signed out: nothing.
  await assert.rejects(as(ANON, 'select * from public.invoices'), /permission denied/);
  await assert.rejects(as(ANON, 'select * from public.settings'), /permission denied/);
  await assert.rejects(newInvoice('DRAFT', {}, ANON), /permission denied/);

  // Staff read settings but cannot change them; customers cannot be deleted by anyone.
  assert.equal((await as(staff, 'select * from public.settings')).length, 1);
  assert.equal(await update(staff, 'settings', 1, { bank: { accountNumber: '111' } }), undefined);
  await assert.rejects(as(staff, 'delete from public.customers'), /permission denied/);
  await assert.rejects(as(staff, `update public.profiles set role = 'owner'`), /permission denied/);

  // The owner's save keeps what it leaves out, and refuses a bad counter.
  const before = await nextSequence();
  const saved = await update(owner, 'settings', 1, { bank: { accountNumber: '50200012345678' }, invoice: { prefix: 'CR/BEL/' } });
  assert.equal(saved.bank.accountNumber, '50200012345678');
  assert.equal(saved.bank.ifsc, 'HDFC0002930');
  assert.equal(await nextSequence(), before);
  await assert.rejects(update(owner, 'settings', 1, { invoice: { nextSequence: 0 } }), /whole number of 1 or more/);

  // A switched-off account sees and changes nothing.
  assert.ok((await as(leaver, 'select id from public.invoices')).length > 0);
  await db.query('update public.profiles set active = false where id = $1', [leaver]);
  assert.equal((await as(leaver, 'select id from public.invoices')).length, 0);
  await assert.rejects(newInvoice('DRAFT', {}, leaver), /not active|row-level security/);

  const roles = await db.query('select id, role from public.profiles');
  assert.deepEqual(Object.fromEntries(roles.rows.map((r) => [r.id, r.role])), { [owner]: 'owner', [staff]: 'staff', [leaver]: 'staff' });
});

test('the change log says who did what, and only the owner reads it', async () => {
  const inv = await newInvoice('FINALIZED');
  await update(staff, 'invoices', inv.id, { status: 'SENT' });
  assert.equal((await as(staff, 'select * from public.audit_log')).length, 0);
  const log = await as(owner, `select user_id, action, new_row ->> 'status' as status from public.audit_log where row_id = $1 order by id`, [inv.id]);
  assert.deepEqual(log, [
    { user_id: staff, action: 'INSERT', status: 'FINALIZED' },
    { user_id: staff, action: 'UPDATE', status: 'SENT' },
  ]);
});
