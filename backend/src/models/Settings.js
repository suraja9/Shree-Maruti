import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    company: {
      businessName: { type: String, default: 'SHREE MARUTI' },
      channelPartner: {
        type: String,
        default: 'SHREE MARUTI INTEGRATED LOGISTICS LIMITED',
      },
      address: {
        type: String,
        default:
          'Below Bank of India, MM Market, Beltola Tiniali, Guwahati, Assam - 781028',
      },
      gstin: { type: String, default: '18BDNPK9885Q1Z4' },
      pan: { type: String, default: 'BDNPK9885Q' },
      stateCode: { type: String, default: '18' },
      stateName: { type: String, default: 'Assam' },
      phone: { type: String, default: '+91 98640 00000' },
      email: { type: String, default: 'accounts@shreemaruti.com' },
    },
    bank: {
      accountName: { type: String, default: 'Shree Maruti' },
      bankName: { type: String, default: 'HDFC BANK' },
      branch: { type: String, default: 'BELTOLA' },
      accountNumber: { type: String, default: '502000XXXXXX2930' },
      ifsc: { type: String, default: 'HDFC0002930' },
    },
    invoice: {
      prefix: { type: String, default: 'CR/BEL/' },
      nextSequence: { type: Number, default: 1 },
      paddingLength: { type: Number, default: 4 },
      defaultHsnSac: { type: String, default: '996812' },
      defaultTaxMode: { type: String, default: 'CGST_SGST' },
      defaultCgstRate: { type: Number, default: 9 },
      defaultSgstRate: { type: Number, default: 9 },
      defaultIgstRate: { type: Number, default: 18 },
      termsNote: {
        type: String,
        default: 'Subject to Guwahati Jurisdiction. E. & O.E.',
      },
    },
    receipt: {
      prefix: { type: String, default: '' },
      nextSequence: { type: Number, default: 16 },
      paddingLength: { type: Number, default: 3 },
      issuerName: { type: String, default: 'URBEE ASSOCIATES' },
      channelPartnerLine: {
        type: String,
        default: 'Authorized Channel Partner of Shree Maruti Courier',
      },
      address: {
        type: String,
        default:
          'MM Market, Beltola Tiniali, Below Bank of India, Guwahati, Pin - 781028',
      },
      copyLabel: { type: String, default: 'CUSTOMER COPY' },
      footerNote: {
        type: String,
        default: '* Subject to realization of payment. Thank you for your business.',
      },
    },
  },
  { timestamps: true }
);

export const Settings =
  mongoose.models.Settings || mongoose.model('Settings', settingsSchema);
