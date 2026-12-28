import express from 'express';
import { Customer } from '../models/Customer.js';
import { Invoice } from '../models/Invoice.js';
import { LedgerPayment } from '../models/LedgerPayment.js';
import { MoneyReceipt } from '../models/MoneyReceipt.js';
import { Settings } from '../models/Settings.js';
import { buildInvoicePdfBuffer } from '../utils/invoicePdf.js';
import {
  isMailerConfigured,
  sendInvoicePdfEmail,
  sendMoneyReceiptPdfEmail,
} from '../utils/mailer.js';
import { buildMoneyReceiptPdfBuffer } from '../utils/receiptPdf.js';
import {
  computeClientLedgers,
  computeDashboardSummary,
  computeReportsData,
  formatInvoiceNumber,
  formatReceiptNumber,
  getMonthKey,
  numberToIndianWords,
  parseDDMMYYYY,
  rebuildInvoiceDoc,
} from '../utils/billing.js';

export const v1Router = express.Router();

function stripMongoFields(doc) {
  if (!doc) return doc;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj._id;
  delete obj.__v;
  return obj;
}

/* ---------------- AUTH ---------------- */
v1Router.post('/auth/login', (req, res) => {
  const identifier = String(req.body?.identifier || '').trim();
  const password = String(req.body?.password || '');

  if (!identifier || password.length < 4) {
    return res.status(400).json({
      ok: false,
      error: 'Enter email/username and a password (min 4 characters).',
    });
  }

  const user = {
    id: 'user-1',
    name: identifier.includes('@') ? identifier.split('@')[0] : identifier,
    email: identifier.includes('@')
      ? identifier
      : `${identifier}@shreemaruti.com`,
    role: 'Accounts & Billing',
    branch: 'Beltola Tiniali, Guwahati',
  };

  return res.json({
    ok: true,
    token: `shree-maruti-session-${Date.now()}`,
    user,
  });
});

v1Router.post('/auth/change-password', (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || String(newPassword).length < 6) {
    return res.status(400).json({
      ok: false,
      error: 'Current password and new password (min 6 chars) are required.',
    });
  }
  return res.json({ ok: true, message: 'Password updated successfully.' });
});

/* ---------------- SETTINGS ---------------- */
v1Router.get('/settings', async (_req, res, next) => {
  try {
    let settings = await Settings.findOne({ key: 'default' }).lean();
    if (!settings) {
      settings = await Settings.create({ key: 'default' });
    }
    return res.json({ ok: true, settings: stripMongoFields(settings) });
  } catch (err) {
    return next(err);
  }
});

v1Router.put('/settings', async (req, res, next) => {
  try {
    const current = (await Settings.findOne({ key: 'default' }).lean()) || {};
    const payload = req.body || {};
    const nextDoc = {
      key: 'default',
      company: { ...(current.company || {}), ...(payload.company || {}) },
      bank: { ...(current.bank || {}), ...(payload.bank || {}) },
      invoice: { ...(current.invoice || {}), ...(payload.invoice || {}) },
      receipt: { ...(current.receipt || {}), ...(payload.receipt || {}) },
    };

    const updated = await Settings.findOneAndUpdate(
      { key: 'default' },
      { $set: nextDoc },
      { upsert: true, returnDocument: 'after' }
    ).lean();

    return res.json({ ok: true, settings: stripMongoFields(updated) });
  } catch (err) {
    return next(err);
  }
});

/* ---------------- CUSTOMERS ---------------- */
v1Router.get('/customers', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const includeInactive = req.query.includeInactive !== 'false';

    const docs = await Customer.find(includeInactive ? {} : { isActive: true })
      .sort({ createdAt: -1 })
      .lean();

    const customers = docs
      .map(stripMongoFields)
      .filter((c) => {
        if (!search) return true;
        return (
          c.companyName.toLowerCase().includes(search) ||
          (c.gstin || '').toLowerCase().includes(search) ||
          (c.placeOfSupply || '').toLowerCase().includes(search) ||
          (c.contactPerson || '').toLowerCase().includes(search)
        );
      });

    return res.json({ ok: true, customers });
  } catch (err) {
    return next(err);
  }
});

v1Router.post('/customers', async (req, res, next) => {
  try {
    const payload = req.body || {};
    if (!String(payload.companyName || '').trim()) {
      return res.status(400).json({ ok: false, error: 'Company name is required.' });
    }
    const created = await Customer.create({
      ...payload,
      id: payload.id || `cust-${Date.now()}`,
      isActive: payload.isActive ?? true,
    });
    return res.status(201).json({ ok: true, customer: stripMongoFields(created) });
  } catch (err) {
    return next(err);
  }
});

v1Router.put('/customers/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const payload = { ...(req.body || {}) };
    delete payload._id;
    delete payload.id;

    const updated = await Customer.findOneAndUpdate(
      { id },
      { $set: payload },
      { returnDocument: 'after' }
    ).lean();

    if (!updated) {
      return res.status(404).json({ ok: false, error: 'Customer not found.' });
    }
    return res.json({ ok: true, customer: stripMongoFields(updated) });
  } catch (err) {
    return next(err);
  }
});

/* ---------------- INVOICES ---------------- */
v1Router.get('/invoices', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const status = String(req.query.status || 'ALL').toUpperCase();
    const paymentStatus = String(req.query.paymentStatus || 'ALL').toUpperCase();
    const monthKey = String(req.query.monthKey || 'ALL');

    const docs = await Invoice.find({}).lean();
    const invoices = docs
      .map(stripMongoFields)
      .filter((inv) => {
        if (status !== 'ALL' && inv.status !== status) return false;
        if (
          paymentStatus !== 'ALL' &&
          (inv.paymentStatus || 'UNPAID') !== paymentStatus
        ) {
          return false;
        }
        if (monthKey !== 'ALL' && getMonthKey(inv.invoiceDate) !== monthKey) {
          return false;
        }
        if (search) {
          return (
            inv.invoiceNumber.toLowerCase().includes(search) ||
            (inv.customerName || '').toLowerCase().includes(search)
          );
        }
        return true;
      })
      .sort((a, b) => parseDDMMYYYY(b.invoiceDate) - parseDDMMYYYY(a.invoiceDate));

    return res.json({ ok: true, invoices });
  } catch (err) {
    return next(err);
  }
});

v1Router.get('/invoices/next-number', async (_req, res, next) => {
  try {
    let settings = await Settings.findOne({ key: 'default' }).lean();
    if (!settings) {
      settings = await Settings.create({ key: 'default' });
    }
    const invoiceNumber = formatInvoiceNumber(
      settings.invoice?.prefix || 'CR/BEL/',
      settings.invoice?.nextSequence || 1,
      settings.invoice?.paddingLength || 4
    );
    return res.json({ ok: true, invoiceNumber });
  } catch (err) {
    return next(err);
  }
});

v1Router.get('/invoices/:id', async (req, res, next) => {
  try {
    const found = await Invoice.findOne({ id: req.params.id }).lean();
    if (!found) {
      return res.status(404).json({ ok: false, error: 'Invoice not found.' });
    }
    return res.json({ ok: true, invoice: stripMongoFields(found) });
  } catch (err) {
    return next(err);
  }
});

v1Router.post('/invoices', async (req, res, next) => {
  try {
    const payload = req.body || {};
    const built = rebuildInvoiceDoc({
      ...payload,
      id: payload.id || `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    });

    const created = await Invoice.create(built);

    const settings = await Settings.findOne({ key: 'default' });
    if (settings) {
      const expectedNext = formatInvoiceNumber(
        settings.invoice.prefix,
        settings.invoice.nextSequence,
        settings.invoice.paddingLength
      );
      if (built.invoiceNumber === expectedNext) {
        settings.invoice.nextSequence = Number(settings.invoice.nextSequence || 1) + 1;
        await settings.save();
      }
    }

    return res.status(201).json({ ok: true, invoice: stripMongoFields(created) });
  } catch (err) {
    return next(err);
  }
});

v1Router.put('/invoices/:id', async (req, res, next) => {
  try {
    const existing = await Invoice.findOne({ id: req.params.id }).lean();
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Invoice not found.' });
    }

    const payload = req.body || {};
    if (existing.status !== 'DRAFT' && !payload.allowStatusTransitionOnly) {
      return res.status(400).json({
        ok: false,
        error:
          'Finalized invoices cannot be modified directly. Duplicate the invoice to issue a corrected version.',
      });
    }

    const cleanExisting = stripMongoFields(existing);
    const nextPaymentStatus =
      payload.paymentStatus !== undefined
        ? payload.paymentStatus === 'PAID'
          ? 'PAID'
          : 'UNPAID'
        : cleanExisting.paymentStatus || 'UNPAID';
    const nextPaidAt =
      nextPaymentStatus === 'PAID'
        ? payload.paidAt || cleanExisting.paidAt || new Date().toISOString()
        : null;

    const merged = rebuildInvoiceDoc({
      ...cleanExisting,
      ...payload,
      id: cleanExisting.id,
      paymentStatus: nextPaymentStatus,
      paidAt: nextPaidAt,
    });
    delete merged.allowStatusTransitionOnly;

    const updated = await Invoice.findOneAndUpdate(
      { id: req.params.id },
      { $set: merged },
      { returnDocument: 'after' }
    ).lean();

    return res.json({ ok: true, invoice: stripMongoFields(updated) });
  } catch (err) {
    return next(err);
  }
});

v1Router.get('/invoices/:id/pdf', async (req, res, next) => {
  try {
    const found = await Invoice.findOne({ id: req.params.id }).lean();
    if (!found) {
      return res.status(404).json({ ok: false, error: 'Invoice not found.' });
    }
    const settingsDoc =
      (await Settings.findOne({ key: 'default' }).lean()) ||
      (await Settings.create({ key: 'default' }));
    const invoice = stripMongoFields(found);
    const pdfBuffer = await buildInvoicePdfBuffer(invoice, stripMongoFields(settingsDoc));
    const safeNo = String(invoice.invoiceNumber || 'Invoice').replace(
      /[^a-zA-Z0-9_-]/g,
      '_'
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Tax_Invoice_${safeNo}.pdf"`
    );
    return res.send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
});

v1Router.post('/invoices/:id/send-email', async (req, res, next) => {
  try {
    if (!isMailerConfigured()) {
      return res.status(503).json({
        ok: false,
        error: 'Email service is not configured on the server.',
      });
    }

    const { to, cc = '', subject = '', message = '', invoiceSnapshot = null } =
      req.body || {};

    const existingDoc = await Invoice.findOne({ id: req.params.id });
    if (!existingDoc && !invoiceSnapshot) {
      return res.status(404).json({ ok: false, error: 'Invoice not found.' });
    }

    const invoice = existingDoc
      ? stripMongoFields(existingDoc)
      : rebuildInvoiceDoc({ ...invoiceSnapshot, id: req.params.id });

    let recipientEmail = String(to || '').trim();
    if (!recipientEmail && invoice.customerId) {
      const cust = await Customer.findOne({ id: invoice.customerId }).lean();
      recipientEmail = String(cust?.email || '').trim();
    }
    if (!recipientEmail) {
      return res.status(400).json({
        ok: false,
        error: 'Recipient email address is required.',
      });
    }

    const settingsDoc =
      (await Settings.findOne({ key: 'default' }).lean()) ||
      (await Settings.create({ key: 'default' }));
    const cleanSettings = stripMongoFields(settingsDoc);

    const pdfBuffer = await buildInvoicePdfBuffer(invoice, cleanSettings);
    const mailResult = await sendInvoicePdfEmail({
      to: recipientEmail,
      cc,
      subject,
      message,
      invoice,
      settings: cleanSettings,
      pdfBuffer,
    });

    const emailedAt = new Date().toISOString();
    let updatedInvoice = {
      ...invoice,
      lastEmailedAt: emailedAt,
      lastEmailedTo: mailResult.to,
      status: invoice.status === 'FINALIZED' ? 'SENT' : invoice.status,
    };

    if (existingDoc) {
      existingDoc.lastEmailedAt = emailedAt;
      existingDoc.lastEmailedTo = mailResult.to;
      if (existingDoc.status === 'FINALIZED') {
        existingDoc.status = 'SENT';
      }
      await existingDoc.save();
      updatedInvoice = stripMongoFields(existingDoc);
    }

    return res.json({
      ok: true,
      messageId: mailResult.messageId,
      emailedTo: mailResult.to,
      emailedAt,
      invoice: updatedInvoice,
    });
  } catch (err) {
    return next(err);
  }
});

/* ---------------- CLIENT LEDGER & PAYMENTS ---------------- */
v1Router.get('/ledger', async (_req, res, next) => {
  try {
    const [customers, invoices, payments] = await Promise.all([
      Customer.find({}).lean(),
      Invoice.find({}).lean(),
      LedgerPayment.find({}).sort({ createdAt: -1 }).lean(),
    ]);

    const result = computeClientLedgers(
      customers.map(stripMongoFields),
      invoices.map(stripMongoFields),
      payments.map(stripMongoFields)
    );

    return res.json({ ok: true, ...result });
  } catch (err) {
    return next(err);
  }
});

v1Router.get('/ledger/payments', async (_req, res, next) => {
  try {
    const docs = await LedgerPayment.find({}).sort({ createdAt: -1 }).lean();
    return res.json({ ok: true, payments: docs.map(stripMongoFields) });
  } catch (err) {
    return next(err);
  }
});

v1Router.post('/ledger/payments', async (req, res, next) => {
  try {
    const payload = req.body || {};
    const amt = Number(payload.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      return res.status(400).json({
        ok: false,
        error: 'Enter a valid payment amount greater than 0.',
      });
    }
    const created = await LedgerPayment.create({
      id: payload.id || `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      customerId: payload.customerId || null,
      customerName: String(payload.customerName || '').trim(),
      date: payload.date,
      amount: amt.toFixed(2),
      mode: String(payload.mode || 'UPI').trim().toUpperCase(),
      reference: String(payload.reference || '').trim(),
      note: String(payload.note || '').trim(),
    });
    return res.status(201).json({ ok: true, payment: stripMongoFields(created) });
  } catch (err) {
    return next(err);
  }
});

v1Router.delete('/ledger/payments/:id', async (req, res, next) => {
  try {
    const removed = await LedgerPayment.findOneAndDelete({
      id: req.params.id,
    }).lean();
    if (!removed) {
      return res.status(404).json({ ok: false, error: 'Payment entry not found.' });
    }
    return res.json({ ok: true, removed: stripMongoFields(removed) });
  } catch (err) {
    return next(err);
  }
});

/* ---------------- DASHBOARD & REPORTS ---------------- */
v1Router.get('/dashboard', async (_req, res, next) => {
  try {
    const [invoices, customers] = await Promise.all([
      Invoice.find({}).lean(),
      Customer.find({}).lean(),
    ]);
    const summary = computeDashboardSummary(
      invoices.map(stripMongoFields),
      customers.map(stripMongoFields)
    );
    return res.json({ ok: true, ...summary });
  } catch (err) {
    return next(err);
  }
});

v1Router.get('/reports/revenue', async (req, res, next) => {
  try {
    const fromDate = req.query.fromDate ? new Date(req.query.fromDate) : null;
    const toDate = req.query.toDate ? new Date(req.query.toDate) : null;

    const [invoices, customers] = await Promise.all([
      Invoice.find({}).lean(),
      Customer.find({}).lean(),
    ]);
    const cleanInv = invoices.map(stripMongoFields);
    const dash = computeDashboardSummary(cleanInv, customers.map(stripMongoFields));
    const report = computeReportsData(cleanInv, fromDate, toDate);

    return res.json({
      ok: true,
      monthlyTrend: dash.monthlyTrend,
      yearlyRevenue: report.yearlyRevenue,
      customerRevenue: report.customerRevenue,
      invoices: report.invoices,
    });
  } catch (err) {
    return next(err);
  }
});

v1Router.get('/reports/tax', async (req, res, next) => {
  try {
    const fromDate = req.query.fromDate ? new Date(req.query.fromDate) : null;
    const toDate = req.query.toDate ? new Date(req.query.toDate) : null;
    const invoices = await Invoice.find({}).lean();
    const report = computeReportsData(
      invoices.map(stripMongoFields),
      fromDate,
      toDate
    );
    return res.json({ ok: true, ...report.taxSummary });
  } catch (err) {
    return next(err);
  }
});

/* ---------------- MONEY RECEIPTS ---------------- */
const VALID_RECEIPT_MODES = ['UPI', 'CASH', 'BANK_TRANSFER', 'CHEQUE', 'OTHER'];

function normalizeReceiptPayload(payload = {}, fallbackNumber = '') {
  const amt = Number(payload.amount);
  const mode = String(payload.paymentMode || 'UPI').trim().toUpperCase();
  const normalizedMode = VALID_RECEIPT_MODES.includes(mode) ? mode : 'UPI';
  const amountVal = Number.isFinite(amt) ? Number(amt.toFixed(2)) : 0;
  const words =
    String(payload.amountInWords || '').trim() ||
    (amountVal > 0 ? numberToIndianWords(amountVal) : '');

  return {
    receiptNumber: String(payload.receiptNumber || fallbackNumber || '').trim(),
    receiptDate: String(payload.receiptDate || '').trim(),
    customerId: payload.customerId || null,
    receivedFrom: String(payload.receivedFrom || '').trim(),
    amount: amountVal,
    amountInWords: words,
    towards: String(payload.towards || '').trim(),
    paymentMode: normalizedMode,
    referenceNo: String(payload.referenceNo || '').trim(),
    copyLabel: String(payload.copyLabel || 'CUSTOMER COPY').trim() || 'CUSTOMER COPY',
    customerEmail: String(payload.customerEmail || '').trim(),
    customerPhone: String(payload.customerPhone || '').trim(),
    remarks: String(payload.remarks || '').trim(),
  };
}

v1Router.get('/receipts', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const mode = String(req.query.mode || 'ALL').trim().toUpperCase();

    const docs = await MoneyReceipt.find({}).sort({ createdAt: -1 }).lean();
    const receipts = docs
      .map(stripMongoFields)
      .filter((r) => {
        if (mode !== 'ALL' && r.paymentMode !== mode) return false;
        if (search) {
          return (
            String(r.receiptNumber || '').toLowerCase().includes(search) ||
            String(r.receivedFrom || '').toLowerCase().includes(search) ||
            String(r.towards || '').toLowerCase().includes(search) ||
            String(r.referenceNo || '').toLowerCase().includes(search)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const dDiff = parseDDMMYYYY(b.receiptDate) - parseDDMMYYYY(a.receiptDate);
        if (dDiff !== 0) return dDiff;
        return String(b.receiptNumber || '').localeCompare(String(a.receiptNumber || ''));
      });

    return res.json({ ok: true, receipts });
  } catch (err) {
    return next(err);
  }
});

v1Router.get('/receipts/next-number', async (_req, res, next) => {
  try {
    let settings = await Settings.findOne({ key: 'default' }).lean();
    if (!settings) {
      settings = await Settings.create({ key: 'default' });
    }
    const receiptCfg = settings.receipt || {};
    const receiptNumber = formatReceiptNumber(
      receiptCfg.prefix ?? '',
      receiptCfg.nextSequence ?? 16,
      receiptCfg.paddingLength ?? 3
    );
    return res.json({ ok: true, receiptNumber });
  } catch (err) {
    return next(err);
  }
});

v1Router.get('/receipts/:id', async (req, res, next) => {
  try {
    const found = await MoneyReceipt.findOne({ id: req.params.id }).lean();
    if (!found) {
      return res.status(404).json({ ok: false, error: 'Money receipt not found.' });
    }
    return res.json({ ok: true, receipt: stripMongoFields(found) });
  } catch (err) {
    return next(err);
  }
});

v1Router.post('/receipts', async (req, res, next) => {
  try {
    let settings = await Settings.findOne({ key: 'default' });
    if (!settings) {
      settings = await Settings.create({ key: 'default' });
    }
    const receiptCfg = settings.receipt || {};
    const expectedNext = formatReceiptNumber(
      receiptCfg.prefix ?? '',
      receiptCfg.nextSequence ?? 16,
      receiptCfg.paddingLength ?? 3
    );

    const payload = normalizeReceiptPayload(req.body || {}, expectedNext);
    if (!payload.receivedFrom) {
      return res.status(400).json({
        ok: false,
        error: 'Party / Customer name (Received With Thanks From) is required.',
      });
    }
    if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
      return res.status(400).json({
        ok: false,
        error: 'Enter a valid amount greater than 0.',
      });
    }
    if (!payload.receiptDate) {
      return res.status(400).json({
        ok: false,
        error: 'Receipt date is required.',
      });
    }

    const created = await MoneyReceipt.create({
      id:
        req.body?.id ||
        `rcpt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...payload,
    });

    if (payload.receiptNumber === expectedNext) {
      if (!settings.receipt) settings.receipt = {};
      settings.receipt.nextSequence = Number(receiptCfg.nextSequence ?? 16) + 1;
      await settings.save();
    }

    return res.status(201).json({ ok: true, receipt: stripMongoFields(created) });
  } catch (err) {
    return next(err);
  }
});

v1Router.put('/receipts/:id', async (req, res, next) => {
  try {
    const existing = await MoneyReceipt.findOne({ id: req.params.id }).lean();
    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Money receipt not found.' });
    }
    const cleanExisting = stripMongoFields(existing);
    const payload = normalizeReceiptPayload(
      { ...cleanExisting, ...(req.body || {}) },
      cleanExisting.receiptNumber
    );
    if (!payload.receivedFrom) {
      return res.status(400).json({
        ok: false,
        error: 'Party / Customer name is required.',
      });
    }
    if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
      return res.status(400).json({
        ok: false,
        error: 'Enter a valid amount greater than 0.',
      });
    }

    const updated = await MoneyReceipt.findOneAndUpdate(
      { id: req.params.id },
      { $set: payload },
      { returnDocument: 'after' }
    ).lean();

    return res.json({ ok: true, receipt: stripMongoFields(updated) });
  } catch (err) {
    return next(err);
  }
});

v1Router.delete('/receipts/:id', async (req, res, next) => {
  try {
    const removed = await MoneyReceipt.findOneAndDelete({
      id: req.params.id,
    }).lean();
    if (!removed) {
      return res.status(404).json({ ok: false, error: 'Money receipt not found.' });
    }
    return res.json({ ok: true, removed: stripMongoFields(removed) });
  } catch (err) {
    return next(err);
  }
});

v1Router.get('/receipts/:id/pdf', async (req, res, next) => {
  try {
    const found = await MoneyReceipt.findOne({ id: req.params.id }).lean();
    if (!found) {
      return res.status(404).json({ ok: false, error: 'Money receipt not found.' });
    }
    const settingsDoc =
      (await Settings.findOne({ key: 'default' }).lean()) ||
      (await Settings.create({ key: 'default' }));
    const receipt = stripMongoFields(found);
    const pdfBuffer = await buildMoneyReceiptPdfBuffer(
      receipt,
      stripMongoFields(settingsDoc)
    );
    const safeNo = String(receipt.receiptNumber || 'Receipt').replace(
      /[^a-zA-Z0-9_-]/g,
      '_'
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Money_Receipt_${safeNo}.pdf"`
    );
    return res.send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
});

v1Router.post('/receipts/:id/send-email', async (req, res, next) => {
  try {
    if (!isMailerConfigured()) {
      return res.status(503).json({
        ok: false,
        error: 'Email service is not configured on the server.',
      });
    }

    const { to, cc = '', subject = '', message = '', receiptSnapshot = null } =
      req.body || {};

    const existingDoc = await MoneyReceipt.findOne({ id: req.params.id });
    if (!existingDoc && !receiptSnapshot) {
      return res.status(404).json({ ok: false, error: 'Money receipt not found.' });
    }

    const receipt = existingDoc
      ? stripMongoFields(existingDoc)
      : normalizeReceiptPayload(receiptSnapshot, receiptSnapshot?.receiptNumber);

    let recipientEmail = String(to || receipt.customerEmail || '').trim();
    if (!recipientEmail && receipt.customerId) {
      const cust = await Customer.findOne({ id: receipt.customerId }).lean();
      recipientEmail = String(cust?.email || '').trim();
    }
    if (!recipientEmail) {
      return res.status(400).json({
        ok: false,
        error: 'Recipient email address is required.',
      });
    }

    const settingsDoc =
      (await Settings.findOne({ key: 'default' }).lean()) ||
      (await Settings.create({ key: 'default' }));
    const cleanSettings = stripMongoFields(settingsDoc);

    const pdfBuffer = await buildMoneyReceiptPdfBuffer(receipt, cleanSettings);
    const mailResult = await sendMoneyReceiptPdfEmail({
      to: recipientEmail,
      cc,
      subject,
      message,
      receipt,
      settings: cleanSettings,
      pdfBuffer,
    });

    const emailedAt = new Date().toISOString();
    let updatedReceipt = {
      ...receipt,
      lastEmailedAt: emailedAt,
      lastEmailedTo: mailResult.to,
    };

    if (existingDoc) {
      existingDoc.lastEmailedAt = emailedAt;
      existingDoc.lastEmailedTo = mailResult.to;
      await existingDoc.save();
      updatedReceipt = stripMongoFields(existingDoc);
    }

    return res.json({
      ok: true,
      messageId: mailResult.messageId,
      emailedTo: mailResult.to,
      emailedAt,
      receipt: updatedReceipt,
    });
  } catch (err) {
    return next(err);
  }
});
