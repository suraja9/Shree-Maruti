export const DEFAULT_COMPANY_SETTINGS = {
  businessName: 'SHREE MARUTI',
  channelPartner: 'SHREE MARUTI INTEGRATED LOGISTICS LIMITED',
  address: 'Below Bank of India, MM Market, Beltola Tiniali, Guwahati, Assam - 781028',
  gstin: '18BDNPK9885Q1Z4',
  pan: 'BDNPK9885Q',
  stateCode: '18',
  stateName: 'Assam',
  phone: '+91 98640 00000',
  email: 'accounts@shreemaruti.com',
};

export const DEFAULT_BANK_SETTINGS = {
  accountName: 'Shree Maruti',
  bankName: 'HDFC BANK',
  branch: 'BELTOLA',
  accountNumber: '502000XXXXXX2930',
  ifsc: 'HDFC0002930',
};

export const DEFAULT_INVOICE_SETTINGS = {
  prefix: 'CR/BEL/',
  nextSequence: 1,
  paddingLength: 4,
  defaultHsnSac: '996812',
  defaultTaxMode: 'CGST_SGST', // 'CGST_SGST' | 'IGST'
  defaultCgstRate: 9,
  defaultSgstRate: 9,
  defaultIgstRate: 18,
  termsNote: 'Subject to Guwahati Jurisdiction. E. & O.E.',
};

export const SHIPMENT_MODES = ['AIR', 'SURFACE'];
export const SHIPMENT_REMARKS = ['DOX', 'NON DOX'];
export const INVOICE_STATUSES = ['DRAFT', 'FINALIZED', 'SENT', 'CANCELLED'];
export const PAYMENT_STATUSES = ['PAID', 'UNPAID'];

export const DEFAULT_RECEIPT_SETTINGS = {
  prefix: '',
  nextSequence: 16,
  paddingLength: 3,
  issuerName: 'URBEE ASSOCIATES',
  channelPartnerLine: 'Authorized Channel Partner of Shree Maruti Courier',
  address: 'MM Market, Beltola Tiniali, Below Bank of India, Guwahati, Pin - 781028',
  copyLabel: 'CUSTOMER COPY',
  footerNote: '* Subject to realization of payment. Thank you for your business.',
};

export const RECEIPT_PAYMENT_MODES = [
  { label: 'UPI', value: 'UPI' },
  { label: 'Cash', value: 'CASH' },
  { label: 'Bank Transfer', value: 'BANK_TRANSFER' },
  { label: 'Cheque', value: 'CHEQUE' },
  { label: 'Other', value: 'OTHER' },
];
