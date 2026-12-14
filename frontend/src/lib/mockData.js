export const DEFAULT_SETTINGS = {
  company: {
    businessName: 'SHREE MARUTI',
    channelPartner: 'SHREE MARUTI INTEGRATED LOGISTICS LIMITED',
    address: 'Below Bank of India, MM Market, Beltola Tiniali, Guwahati, Assam - 781028',
    gstin: '18BDNPK9885Q1Z4',
    pan: 'BDNPK9885Q',
    stateCode: '18',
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
    nextSequence: 1,
    paddingLength: 4,
    defaultHsnSac: '996812',
    defaultTaxMode: 'CGST_SGST',
    defaultCgstRate: 9,
    defaultSgstRate: 9,
    defaultIgstRate: 18,
    termsNote: 'Subject to Guwahati Jurisdiction. E. & O.E.',
  },
  apiConfig: {
    baseUrl: process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:3000',
    useMockMode: true,
  },
};

export const INITIAL_CUSTOMERS = [];

export const INITIAL_INVOICES = [];

export const INITIAL_LEDGER_PAYMENTS = [];
