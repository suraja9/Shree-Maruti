// Run with: npm test
import assert from 'node:assert/strict';
import test from 'node:test';
import { getFinancialYear, getPresetRange } from '../src/utils/date.js';
import { calculateInvoiceTotals, toPaise } from '../src/utils/money.js';
import { placeFromAddress, stateFromGstin } from '../src/utils/validators.js';

test('toPaise reads typed amounts exactly', () => {
  assert.equal(toPaise('1,234.565'), 123457);
  assert.equal(toPaise('₹ 99.99'), 9999);
  assert.equal(toPaise(0.1 + 0.2), 30);
  assert.equal(toPaise(''), 0);
});

test('CGST + SGST: each half rounded, total adds up', () => {
  const t = calculateInvoiceTotals([{ amount: '1001' }, { amount: '0.55' }], {
    taxMode: 'CGST_SGST',
    cgstRate: 9,
    sgstRate: 9,
  });
  assert.equal(t.taxablePaise, 100155);
  assert.equal(t.cgstPaise, 9014);
  assert.equal(t.sgstPaise, 9014);
  assert.equal(t.igstPaise, 0);
  assert.equal(t.grandTotalPaise, 118183);
  assert.equal(t.grandTotal, 1181.83);
});

test('IGST charges only IGST', () => {
  const t = calculateInvoiceTotals([{ amount: '500' }], { taxMode: 'IGST', igstRate: 18 });
  assert.equal(t.cgstPaise + t.sgstPaise, 0);
  assert.equal(t.igstPaise, 9000);
  assert.equal(t.grandTotalPaise, 59000);
});

test('financial year runs April to March', () => {
  assert.equal(getFinancialYear('15/02/2027'), '2026-27');
  assert.equal(getFinancialYear('01/04/2026'), '2026-27');
  assert.equal(getFinancialYear('31/03/2026'), '2025-26');
});

test('place of supply comes from the GSTIN state code', () => {
  assert.equal(stateFromGstin('19AAECE7741P1Z5'), 'West Bengal (19)');
  assert.equal(stateFromGstin(' 18AAECS2980A1ZI '), 'Assam (18)');
  assert.equal(stateFromGstin('18AAECS2980'), '', 'incomplete GSTIN');
  assert.equal(stateFromGstin(''), '');
});

test('short place is the city and state from an address', () => {
  assert.equal(placeFromAddress('Below Bank of India, MM Market, Beltola Tiniali, Guwahati, Assam - 781028'), 'Guwahati, Assam');
  assert.equal(placeFromAddress('Opposite Paradise Hotel, GNB Road, Guwahati, Assam'), 'Guwahati, Assam');
  assert.equal(placeFromAddress('Salt Lake Sector V, KOLKATA, WEST BENGAL 700091'), 'KOLKATA, West Bengal');
  assert.equal(placeFromAddress('AT Road\nJorhat - 785001'), 'Jorhat', 'no state written');
  assert.equal(placeFromAddress(''), '');
});

test('report shortcuts cover whole months and the April-March year', () => {
  const jan15 = new Date(2026, 0, 15);
  assert.deepEqual(getPresetRange('THIS_MONTH', jan15), { from: '01/01/2026', to: '31/01/2026' });
  assert.deepEqual(getPresetRange('LAST_MONTH', jan15), { from: '01/12/2025', to: '31/12/2025' });
  assert.deepEqual(getPresetRange('THIS_FY', jan15), { from: '01/04/2025', to: '31/03/2026' });
  assert.deepEqual(getPresetRange('THIS_FY', new Date(2026, 3, 1)), { from: '01/04/2026', to: '31/03/2027' });
  assert.deepEqual(getPresetRange('LAST_MONTH', new Date(2026, 2, 31)).to, '28/02/2026');
});
