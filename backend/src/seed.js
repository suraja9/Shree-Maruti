import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from './db.js';
import { Customer } from './models/Customer.js';
import { Invoice } from './models/Invoice.js';
import { LedgerPayment } from './models/LedgerPayment.js';
import { Settings } from './models/Settings.js';
import { rebuildInvoiceDoc } from './utils/billing.js';

export const SEED_SETTINGS = {
  key: 'default',
  company: {
    businessName: 'SHREE MARUTI',
    channelPartner: 'SHREE MARUTI INTEGRATED LOGISTICS LIMITED',
    address:
      'Below Bank of India, MM Market, Beltola Tiniali, Guwahati, Assam - 781028',
    gstin: '18BDNPK9885Q1Z4',
    pan: 'BDNPK9885Q',
    stateCode: '18',
    stateName: 'Assam',
    phone: '+91 98640 00000',
    email: 'billing@shreemaruti.example',
  },
  bank: {
    accountName: 'Shree Maruti',
    bankName: 'HDFC BANK',
    branch: 'BELTOLA',
    accountNumber: '502000XXXXXX2930',
    ifsc: 'HDFC0002930',
  },
  invoice: {
    prefix: 'CR/BEL/',
    nextSequence: 48,
    paddingLength: 4,
    defaultHsnSac: '996812',
    defaultTaxMode: 'CGST_SGST',
    defaultCgstRate: 9,
    defaultSgstRate: 9,
    defaultIgstRate: 18,
    termsNote: 'Subject to Guwahati Jurisdiction. E. & O.E.',
  },
};

export const SEED_CUSTOMERS = [
  {
    id: 'cust-1',
    companyName: 'SHARP BUSINESS SYSTEMS INDIA PVT LTD',
    billingAddress: 'Opposite Paradise Hotel, GNB Road, Guwahati, Assam',
    gstin: '18AAECS2980A1ZI',
    placeOfSupply: 'GUWAHATI',
    stateCode: '18',
    contactPerson: 'Rajesh Sharma',
    phone: '+91 98640 11223',
    email: 'billing.ghy@sharpindia.example',
    isActive: true,
  },
  {
    id: 'cust-2',
    companyName: 'BRAHMAPUTRA DIAGNOSTICS & LABS',
    billingAddress: 'GS Road, Christian Basti, Guwahati, Assam - 781005',
    gstin: '18AABCB4512K1Z9',
    placeOfSupply: 'GUWAHATI',
    stateCode: '18',
    contactPerson: 'Ananya Bora',
    phone: '+91 94350 22334',
    email: 'accounts@brahmaputralabs.example',
    isActive: true,
  },
  {
    id: 'cust-3',
    companyName: 'NORTHEAST AGRO TECH LLP',
    billingAddress: 'Zoo Road Tiniali, Guwahati, Assam - 781024',
    gstin: '18AAECN8821M1Z2',
    placeOfSupply: 'GUWAHATI',
    stateCode: '18',
    contactPerson: 'Dipankar Das',
    phone: '+91 97060 33445',
    email: 'finance@neagrotech.example',
    isActive: true,
  },
  {
    id: 'cust-4',
    companyName: 'EASTERN PHARMA DISTRIBUTORS',
    billingAddress: 'Salt Lake Sector V, Kolkata, West Bengal - 700091',
    gstin: '19AAECE7741P1Z5',
    placeOfSupply: 'KOLKATA',
    stateCode: '19',
    contactPerson: 'Subhajit Roy',
    phone: '+91 98300 55667',
    email: 'ap@easternpharma.example',
    isActive: true,
  },
  {
    id: 'cust-5',
    companyName: 'ASSAM TEA WAREHOUSING CO',
    billingAddress: 'AT Road, Jorhat, Assam - 785001',
    gstin: '18AAACA6190R1Z7',
    placeOfSupply: 'JORHAT',
    stateCode: '18',
    contactPerson: 'Pranab Hazarika',
    phone: '+91 94351 77889',
    email: 'accounts@assamteawh.example',
    isActive: false,
  },
];

export const SEED_INVOICES = [
  rebuildInvoiceDoc({
    id: 'inv-47',
    invoiceNumber: 'CR/BEL/0047',
    invoiceDate: '01/12/2026',
    billingPeriodFrom: '01/11/2026',
    billingPeriodTo: '30/11/2026',
    customerId: 'cust-1',
    customerName: 'SHARP BUSINESS SYSTEMS INDIA PVT LTD',
    customerGstin: '18AAECS2980A1ZI',
    customerAddress: 'Opposite Paradise Hotel, GNB Road, Guwahati, Assam',
    placeOfSupply: 'GUWAHATI',
    hsnSac: '996812',
    status: 'FINALIZED',
    paymentStatus: 'UNPAID',
    paidAt: null,
    taxConfig: { taxMode: 'CGST_SGST', cgstRate: 9, sgstRate: 9, igstRate: 18 },
    shipments: [
      { id: 'shp-47-1', serialNumber: 1, date: '02-11-2026', docketNumber: '26056100140793', weight: '0.1', destination: 'NOIDA', mode: 'AIR', remarks: 'NON DOX', amount: '120.00' },
      { id: 'shp-47-2', serialNumber: 2, date: '02-11-2026', docketNumber: '26056100140792', weight: '5', destination: 'SICHAR', mode: 'SURFACE', remarks: 'NON DOX', amount: '500.00' },
      { id: 'shp-47-3', serialNumber: 3, date: '05-11-2026', docketNumber: '26056100165401', weight: '0.1', destination: 'KOLKATA', mode: 'AIR', remarks: 'DOX', amount: '120.00' },
      { id: 'shp-47-4', serialNumber: 4, date: '05-11-2026', docketNumber: '26056100165402', weight: '12', destination: 'CHENNAI', mode: 'SURFACE', remarks: 'NON DOX', amount: '1440.00' },
      { id: 'shp-47-5', serialNumber: 5, date: '10-11-2026', docketNumber: '26056100165448', weight: '0.1', destination: 'NOIDA', mode: 'AIR', remarks: 'DOX', amount: '120.00' },
      { id: 'shp-47-6', serialNumber: 6, date: '12-11-2026', docketNumber: '26056100140795', weight: '5', destination: 'AIZAWL', mode: 'SURFACE', remarks: 'NON DOX', amount: '500.00' },
      { id: 'shp-47-7', serialNumber: 7, date: '12-11-2026', docketNumber: '26056100140796', weight: '5', destination: 'NAHARLUGUN', mode: 'SURFACE', remarks: 'NON DOX', amount: '500.00' },
      { id: 'shp-47-8', serialNumber: 8, date: '13-11-2026', docketNumber: '26056100165465', weight: '0.5', destination: 'HARYANA', mode: 'AIR', remarks: 'DOX', amount: '170.00' },
      { id: 'shp-47-9', serialNumber: 9, date: '18-11-2026', docketNumber: '26056100140797', weight: '2', destination: 'JORHAT', mode: 'SURFACE', remarks: 'NON DOX', amount: '120.00' },
      { id: 'shp-47-10', serialNumber: 10, date: '18-11-2026', docketNumber: '26056100140798', weight: '0.1', destination: 'NOIDA', mode: 'AIR', remarks: 'DOX', amount: '120.00' },
      { id: 'shp-47-11', serialNumber: 11, date: '20-11-2026', docketNumber: '26056100165494', weight: '0.1', destination: 'DELHI', mode: 'AIR', remarks: 'DOX', amount: '120.00' },
      { id: 'shp-47-12', serialNumber: 12, date: '20-11-2026', docketNumber: '26056100165495', weight: '2', destination: 'AGARTALA', mode: 'AIR', remarks: 'NON DOX', amount: '320.00' },
    ],
  }),
  rebuildInvoiceDoc({
    id: 'inv-46',
    invoiceNumber: 'CR/BEL/0046',
    invoiceDate: '28/11/2026',
    billingPeriodFrom: '16/11/2026',
    billingPeriodTo: '27/11/2026',
    customerId: 'cust-2',
    customerName: 'BRAHMAPUTRA DIAGNOSTICS & LABS',
    customerGstin: '18AABCB4512K1Z9',
    customerAddress: 'GS Road, Christian Basti, Guwahati, Assam - 781005',
    placeOfSupply: 'GUWAHATI',
    hsnSac: '996812',
    status: 'SENT',
    paymentStatus: 'UNPAID',
    paidAt: null,
    taxConfig: { taxMode: 'CGST_SGST', cgstRate: 9, sgstRate: 9, igstRate: 18 },
    shipments: [
      { id: 'shp-46-1', serialNumber: 1, date: '22/11/2026', docketNumber: 'AWB8821041', weight: '1.40', destination: 'KOLKATA', mode: 'AIR', remarks: 'NON DOX', amount: '1250.00' },
      { id: 'shp-46-2', serialNumber: 2, date: '24/11/2026', docketNumber: 'AWB8821098', weight: '0.50', destination: 'DELHI', mode: 'AIR', remarks: 'DOX', amount: '850.00' },
      { id: 'shp-46-3', serialNumber: 3, date: '26/11/2026', docketNumber: 'AWB8821152', weight: '6.20', destination: 'SILIGURI', mode: 'SURFACE', remarks: 'NON DOX', amount: '1400.00' },
    ],
  }),
  rebuildInvoiceDoc({
    id: 'inv-45',
    invoiceNumber: 'CR/BEL/0045',
    invoiceDate: '19/11/2026',
    billingPeriodFrom: '01/11/2026',
    billingPeriodTo: '18/11/2026',
    customerId: 'cust-4',
    customerName: 'EASTERN PHARMA DISTRIBUTORS',
    customerGstin: '19AAECE7741P1Z5',
    customerAddress: 'Salt Lake Sector V, Kolkata, West Bengal - 700091',
    placeOfSupply: 'KOLKATA',
    hsnSac: '996812',
    status: 'FINALIZED',
    paymentStatus: 'PAID',
    paidAt: '2026-11-24T10:15:00.000Z',
    taxConfig: { taxMode: 'IGST', cgstRate: 0, sgstRate: 0, igstRate: 18 },
    shipments: [
      { id: 'shp-45-1', serialNumber: 1, date: '14/11/2026', docketNumber: 'AWB8819401', weight: '12.50', destination: 'KOLKATA', mode: 'SURFACE', remarks: 'NON DOX', amount: '3200.00' },
      { id: 'shp-45-2', serialNumber: 2, date: '16/11/2026', docketNumber: 'AWB8819512', weight: '4.00', destination: 'HOWRAH', mode: 'AIR', remarks: 'NON DOX', amount: '2400.00' },
    ],
  }),
  rebuildInvoiceDoc({
    id: 'inv-44',
    invoiceNumber: 'CR/BEL/0044',
    invoiceDate: '04/12/2026',
    billingPeriodFrom: '01/12/2026',
    billingPeriodTo: '03/12/2026',
    customerId: 'cust-3',
    customerName: 'NORTHEAST AGRO TECH LLP',
    customerGstin: '18AAECN8821M1Z2',
    customerAddress: 'Zoo Road Tiniali, Guwahati, Assam - 781024',
    placeOfSupply: 'GUWAHATI',
    hsnSac: '996812',
    status: 'DRAFT',
    paymentStatus: 'UNPAID',
    paidAt: null,
    taxConfig: { taxMode: 'CGST_SGST', cgstRate: 9, sgstRate: 9, igstRate: 18 },
    shipments: [
      { id: 'shp-44-1', serialNumber: 1, date: '02/12/2026', docketNumber: 'AWB8824010', weight: '2.50', destination: 'DIBRUGARH', mode: 'SURFACE', remarks: 'NON DOX', amount: '950.00' },
      { id: 'shp-44-2', serialNumber: 2, date: '03/12/2026', docketNumber: 'AWB8824055', weight: '0.30', destination: 'SHILLONG', mode: 'SURFACE', remarks: 'DOX', amount: '450.00' },
    ],
  }),
  rebuildInvoiceDoc({
    id: 'inv-43',
    invoiceNumber: 'CR/BEL/0043',
    invoiceDate: '18/10/2026',
    billingPeriodFrom: '01/10/2026',
    billingPeriodTo: '17/10/2026',
    customerId: 'cust-1',
    customerName: 'SHARP BUSINESS SYSTEMS INDIA PVT LTD',
    customerGstin: '18AAECS2980A1ZI',
    customerAddress: 'Opposite Paradise Hotel, GNB Road, Guwahati, Assam',
    placeOfSupply: 'GUWAHATI',
    hsnSac: '996812',
    status: 'FINALIZED',
    paymentStatus: 'PAID',
    paidAt: '2026-10-25T14:30:00.000Z',
    taxConfig: { taxMode: 'CGST_SGST', cgstRate: 9, sgstRate: 9, igstRate: 18 },
    shipments: [
      { id: 'shp-43-1', serialNumber: 1, date: '10/10/2026', docketNumber: 'AWB8809211', weight: '8.00', destination: 'JORHAT', mode: 'SURFACE', remarks: 'NON DOX', amount: '2150.00' },
      { id: 'shp-43-2', serialNumber: 2, date: '14/10/2026', docketNumber: 'AWB8809304', weight: '1.10', destination: 'AGARTALA', mode: 'AIR', remarks: 'DOX', amount: '1650.00' },
    ],
  }),
  rebuildInvoiceDoc({
    id: 'inv-42',
    invoiceNumber: 'CR/BEL/0042',
    invoiceDate: '22/09/2026',
    billingPeriodFrom: '01/09/2026',
    billingPeriodTo: '21/09/2026',
    customerId: 'cust-3',
    customerName: 'NORTHEAST AGRO TECH LLP',
    customerGstin: '18AAECN8821M1Z2',
    customerAddress: 'Zoo Road Tiniali, Guwahati, Assam - 781024',
    placeOfSupply: 'GUWAHATI',
    hsnSac: '996812',
    status: 'FINALIZED',
    paymentStatus: 'PAID',
    paidAt: '2026-09-29T09:00:00.000Z',
    taxConfig: { taxMode: 'CGST_SGST', cgstRate: 9, sgstRate: 9, igstRate: 18 },
    shipments: [
      { id: 'shp-42-1', serialNumber: 1, date: '19/09/2026', docketNumber: 'AWB8801105', weight: '15.00', destination: 'TINSUKIA', mode: 'SURFACE', remarks: 'NON DOX', amount: '4400.00' },
    ],
  }),
];

export const SEED_LEDGER_PAYMENTS = [
  {
    id: 'pay-42',
    customerId: 'cust-3',
    customerName: 'NORTHEAST AGRO TECH LLP',
    date: '29/09/2026',
    amount: '5192.00',
    mode: 'UPI',
    reference: 'UPI/6272108841',
    note: 'Payment received against CR/BEL/0042',
  },
  {
    id: 'pay-43',
    customerId: 'cust-1',
    customerName: 'SHARP BUSINESS SYSTEMS INDIA PVT LTD',
    date: '25/10/2026',
    amount: '4484.00',
    mode: 'BANK TRANSFER',
    reference: 'NEFT/HDFC882901',
    note: 'Payment received against CR/BEL/0043',
  },
  {
    id: 'pay-45',
    customerId: 'cust-4',
    customerName: 'EASTERN PHARMA DISTRIBUTORS',
    date: '24/11/2026',
    amount: '6608.00',
    mode: 'BANK TRANSFER',
    reference: 'RTGS/ICIC441092',
    note: 'Payment received against CR/BEL/0045',
  },
];

async function runSeed() {
  const connected = await connectDatabase();
  if (!connected) {
    console.error('Cannot seed database: MongoDB connection failed.');
    process.exit(1);
  }

  await Settings.findOneAndUpdate(
    { key: 'default' },
    { $set: SEED_SETTINGS },
    { upsert: true, returnDocument: 'after' }
  );

  for (const cust of SEED_CUSTOMERS) {
    await Customer.findOneAndUpdate(
      { id: cust.id },
      { $set: cust },
      { upsert: true, returnDocument: 'after' }
    );
  }

  for (const inv of SEED_INVOICES) {
    await Invoice.findOneAndUpdate(
      { id: inv.id },
      { $set: inv },
      { upsert: true, returnDocument: 'after' }
    );
  }

  for (const pay of SEED_LEDGER_PAYMENTS) {
    await LedgerPayment.findOneAndUpdate(
      { id: pay.id },
      { $set: pay },
      { upsert: true, returnDocument: 'after' }
    );
  }

  const [customerCount, invoiceCount, paymentCount, settingsCount] =
    await Promise.all([
      Customer.countDocuments(),
      Invoice.countDocuments(),
      LedgerPayment.countDocuments(),
      Settings.countDocuments(),
    ]);

  console.log(
    `[SEED] Completed in database "${mongoose.connection.name}": ` +
      `${settingsCount} settings, ${customerCount} customers, ${invoiceCount} invoices, ${paymentCount} ledger payments.`
  );

  await mongoose.disconnect();
}

const isDirectRun =
  process.argv[1] &&
  process.argv[1].replace(/\\/g, '/').endsWith('/src/seed.js');

if (isDirectRun) {
  runSeed().catch((err) => {
    console.error('[SEED] Failed:', err);
    process.exit(1);
  });
}
