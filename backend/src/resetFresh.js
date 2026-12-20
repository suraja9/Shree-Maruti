import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from './db.js';
import { Customer } from './models/Customer.js';
import { Invoice } from './models/Invoice.js';
import { LedgerPayment } from './models/LedgerPayment.js';
import { Settings } from './models/Settings.js';

async function resetFresh() {
  const connected = await connectDatabase();
  if (!connected) {
    throw new Error('Could not connect to MongoDB. Check MONGODB_URI.');
  }

  await mongoose.connection.db.admin().ping();

  const [delCust, delInv, delPay] = await Promise.all([
    Customer.deleteMany({}),
    Invoice.deleteMany({}),
    LedgerPayment.deleteMany({}),
  ]);

  await Settings.findOneAndUpdate(
    { key: 'default' },
    {
      $set: {
        key: 'default',
        'company.email': 'accounts@shreemaruti.com',
        'invoice.nextSequence': 1,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  const [customerCount, invoiceCount, paymentCount, settingsDoc] =
    await Promise.all([
      Customer.countDocuments(),
      Invoice.countDocuments(),
      LedgerPayment.countDocuments(),
      Settings.findOne({ key: 'default' }).lean(),
    ]);

  console.log(
    JSON.stringify(
      {
        database: mongoose.connection.name,
        deleted: {
          customers: delCust.deletedCount,
          invoices: delInv.deletedCount,
          ledgerPayments: delPay.deletedCount,
        },
        remaining: {
          customers: customerCount,
          invoices: invoiceCount,
          ledgerPayments: paymentCount,
          nextInvoiceSequence: settingsDoc?.invoice?.nextSequence ?? null,
        },
      },
      null,
      2
    )
  );

  await mongoose.disconnect();
}

resetFresh().catch((err) => {
  console.error('[RESET] Failed:', err.message);
  process.exit(1);
});
