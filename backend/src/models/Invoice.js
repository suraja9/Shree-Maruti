import mongoose from 'mongoose';

const shipmentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    serialNumber: { type: Number, required: true },
    date: { type: String, required: true },
    docketNumber: { type: String, required: true },
    weight: { type: String, required: true },
    destination: { type: String, required: true },
    mode: { type: String, enum: ['AIR', 'SURFACE'], default: 'SURFACE' },
    remarks: { type: String, enum: ['DOX', 'NON DOX'], default: 'NON DOX' },
    amount: { type: String, required: true },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    invoiceNumber: { type: String, required: true, unique: true },
    invoiceDate: { type: String, required: true },
    billingPeriodFrom: { type: String, default: '' },
    billingPeriodTo: { type: String, default: '' },
    customerId: { type: String, default: null },
    customerName: { type: String, required: true },
    customerGstin: { type: String, default: '' },
    customerAddress: { type: String, default: '' },
    placeOfSupply: { type: String, default: '' },
    hsnSac: { type: String, default: '996812' },
    status: {
      type: String,
      enum: ['DRAFT', 'FINALIZED', 'SENT', 'CANCELLED'],
      default: 'FINALIZED',
    },
    paymentStatus: {
      type: String,
      enum: ['PAID', 'UNPAID'],
      default: 'UNPAID',
    },
    paidAt: { type: String, default: null },
    lastEmailedAt: { type: String, default: null },
    lastEmailedTo: { type: String, default: '' },
    taxConfig: {
      taxMode: { type: String, enum: ['CGST_SGST', 'IGST'], default: 'CGST_SGST' },
      cgstRate: { type: Number, default: 9 },
      sgstRate: { type: Number, default: 9 },
      igstRate: { type: Number, default: 18 },
      fuelChargeEnabled: { type: Boolean, default: false },
      fuelChargeType: { type: String, enum: ['AMOUNT', 'PERCENT'], default: 'AMOUNT' },
      fuelChargeRate: { type: Number, default: 0 },
      fuelCharges: { type: Number, default: 0 },
    },
    shipments: { type: [shipmentSchema], default: [] },
    shipmentCount: { type: Number, default: 0 },
    freightPaise: { type: Number, default: 0 },
    fuelChargesPaise: { type: Number, default: 0 },
    taxablePaise: { type: Number, default: 0 },
    cgstPaise: { type: Number, default: 0 },
    sgstPaise: { type: Number, default: 0 },
    igstPaise: { type: Number, default: 0 },
    totalTaxPaise: { type: Number, default: 0 },
    grandTotalPaise: { type: Number, default: 0 },
    freightAmount: { type: Number, default: 0 },
    fuelCharges: { type: Number, default: 0 },
    fuelChargeEnabled: { type: Boolean, default: false },
    fuelChargeType: { type: String, enum: ['AMOUNT', 'PERCENT'], default: 'AMOUNT' },
    fuelChargeRate: { type: Number, default: 0 },
    taxableValue: { type: Number, default: 0 },
    cgstAmount: { type: Number, default: 0 },
    sgstAmount: { type: Number, default: 0 },
    igstAmount: { type: Number, default: 0 },
    totalTaxAmount: { type: Number, default: 0 },
    grandTotal: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Invoice =
  mongoose.models.Invoice || mongoose.model('Invoice', invoiceSchema);
