import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    companyName: { type: String, required: true, trim: true },
    billingAddress: { type: String, required: true, trim: true },
    gstin: { type: String, default: '', trim: true, uppercase: true },
    placeOfSupply: { type: String, required: true, trim: true, uppercase: true },
    stateCode: { type: String, default: '18', trim: true },
    contactPerson: { type: String, default: '', trim: true },
    phone: { type: String, default: '', trim: true },
    email: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Customer =
  mongoose.models.Customer || mongoose.model('Customer', customerSchema);
