import mongoose from 'mongoose';

const ledgerPaymentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    customerId: { type: String, default: null },
    customerName: { type: String, required: true, trim: true },
    date: { type: String, required: true },
    amount: { type: String, required: true },
    mode: { type: String, default: 'UPI', trim: true, uppercase: true },
    reference: { type: String, default: '', trim: true },
    note: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

export const LedgerPayment =
  mongoose.models.LedgerPayment ||
  mongoose.model('LedgerPayment', ledgerPaymentSchema);
