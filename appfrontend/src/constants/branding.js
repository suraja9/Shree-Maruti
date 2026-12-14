export const DEFAULT_COMPANY_SETTINGS = {
  businessName: 'SHREE MARUTI',
  channelPartner: 'SHREE MARUTI INTEGRATED LOGISTICS LIMITED',
  address: 'Below Bank of India, MM Market, Beltola Tiniali, Guwahati, Assam - 781028',
  gstin: '18BDNPK9885Q1Z4',
  pan: 'BDNPK9885Q',
  stateCode: '18',
  stateName: 'Assam',
  phone: '+91 98640 00000',
  email: 'billing@shreemaruti.example',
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
