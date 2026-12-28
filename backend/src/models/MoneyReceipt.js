import mongoose from 'mongoose';

const moneyReceiptSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    receiptNumber: { type: String, required: true, index: true },
    receiptDate: { type: String, required: true },
    customerId: { type: String, default: null },
    receivedFrom: { type: String, required: true },
    amount: { type: Number, required: true },
    amountInWords: { type: String, default: '' },
    towards: { type: String, default: '' },
    paymentMode: {
      type: String,
      enum: ['UPI', 'CASH', 'BANK_TRANSFER', 'CHEQUE', 'OTHER'],
      default: 'UPI',
    },
    referenceNo: { type: String, default: '' },
    copyLabel: { type: String, default: 'CUSTOMER COPY' },
    customerEmail: { type: String, default: '' },
    customerPhone: { type: String, default: '' },
    remarks: { type: String, default: '' },
    lastEmailedAt: { type: String, default: null },
    lastEmailedTo: { type: String, default: null },
  },
  { timestamps: true }
);

export const MoneyReceipt =
  mongoose.models.MoneyReceipt ||
  mongoose.model('MoneyReceipt', moneyReceiptSchema);
