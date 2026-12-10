import { fromPaise } from '../../utils/money';

// Database rows use snake_case names, the app uses camelCase. Only top-level names change:
// shipments are stored as the app writes them.
const camel = (row) =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), v]));
const snake = (obj) =>
  Object.fromEntries(Object.entries(obj).map(([k, v]) => [k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), v]));
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => k in obj).map((k) => [k, obj[k]]));

// The app writes dates as DD/MM/YYYY; the database keeps real dates (YYYY-MM-DD).
const toDbDate = (d) => d.split('/').reverse().join('-');
const fromDbDate = (d) => d.split('-').reverse().join('/');

const CUSTOMER_FIELDS = [
  'companyName', 'billingAddress', 'gstin', 'placeOfSupply', 'stateCode',
  'contactPerson', 'phone', 'email', 'isActive',
];
export const customerToRow = (customer) => snake(pick(customer, CUSTOMER_FIELDS));
export const customerFromRow = camel;

// Totals are left out: the database works them out from the shipments and tax rates.
const INVOICE_FIELDS = [
  'status', 'customerId', 'customerName', 'customerGstin', 'customerAddress',
  'placeOfSupply', 'hsnSac', 'shipments',
];
export function invoiceToRow(invoice) {
  const { taxMode = 'CGST_SGST', cgstRate = 0, sgstRate = 0, igstRate = 0 } = invoice.taxConfig || {};
  return {
    ...snake(pick(invoice, INVOICE_FIELDS)),
    invoice_date: toDbDate(invoice.invoiceDate),
    tax_mode: taxMode,
    cgst_rate: cgstRate,
    sgst_rate: sgstRate,
    igst_rate: igstRate,
  };
}

// The same shape rebuildInvoiceWithTotals gives on-phone invoices, from the totals the database
// stored when the invoice was saved.
export function invoiceFromRow(row) {
  const { tax_mode: taxMode, cgst_rate, sgst_rate, igst_rate, ...rest } = row;
  const taxConfig = { taxMode, cgstRate: Number(cgst_rate), sgstRate: Number(sgst_rate), igstRate: Number(igst_rate) };
  const sameState = taxMode === 'CGST_SGST';
  return {
    ...camel(rest),
    invoiceDate: fromDbDate(row.invoice_date),
    taxConfig,
    taxMode,
    cgstRate: sameState ? taxConfig.cgstRate : 0,
    sgstRate: sameState ? taxConfig.sgstRate : 0,
    igstRate: sameState ? 0 : taxConfig.igstRate,
    taxableValue: fromPaise(row.taxable_paise),
    cgstAmount: fromPaise(row.cgst_paise),
    sgstAmount: fromPaise(row.sgst_paise),
    igstAmount: fromPaise(row.igst_paise),
    totalTaxAmount: fromPaise(row.total_tax_paise),
    grandTotal: fromPaise(row.grand_total_paise),
    shipmentCount: row.shipments.length,
  };
}
