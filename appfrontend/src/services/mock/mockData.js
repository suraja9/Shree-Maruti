import {
  DEFAULT_BANK_SETTINGS,
  DEFAULT_COMPANY_SETTINGS,
  DEFAULT_INVOICE_SETTINGS,
  DEFAULT_RECEIPT_SETTINGS,
} from '../../constants/branding';

export const INITIAL_SETTINGS = {
  company: { ...DEFAULT_COMPANY_SETTINGS },
  bank: { ...DEFAULT_BANK_SETTINGS },
  invoice: { ...DEFAULT_INVOICE_SETTINGS },
  receipt: { ...DEFAULT_RECEIPT_SETTINGS },
  apiConfig: {
    baseUrl:
      process.env.EXPO_PUBLIC_API_URL?.trim() ||
      'https://perky-cyan-tiger-71.hostingersite.com',
    useMockMode: process.env.EXPO_PUBLIC_USE_MOCK === 'true',
  },
};

export const INITIAL_CUSTOMERS = [];

export const INITIAL_INVOICES = [];

export const INITIAL_LEDGER_PAYMENTS = [];

export const INITIAL_RECEIPTS = [];
