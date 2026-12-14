'use client';

import { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { useWebApp } from '@/context/WebAppContext';
import {
  formatDateDDMMYYYY,
  fromInputDateValue,
  parseDDMMYYYY,
  toInputDateValue,
} from '@/lib/date';
import {
  downloadSampleTallyExcel,
  parseBulkExcelWorkbook,
} from '@/lib/excelImport';
import { calculateInvoiceTotals, formatINR } from '@/lib/money';
import { isPositiveNumber, isValidGstin } from '@/lib/validators';
import { BulkExcelImportModal } from './BulkExcelImportModal';
import { InvoiceDocument } from './InvoiceDocument';

function createEmptyRow(defaultDate, index) {
  return {
    id: `shp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    serialNumber: index + 1,
    date: defaultDate,
    docketNumber: '',
    weight: '',
    destination: '',
    mode: 'SURFACE',
    remarks: 'NON DOX',
    amount: '',
  };
}

export function CreateInvoiceView({
  editInvoice = null,
  duplicateFrom = null,
  onSaved,
  onBulkImported,
  onCancel,
}) {
  const {
    settings,
    customers,
    saveCustomer,
    saveInvoice,
    addLedgerPayment,
    getNextInvoiceNumber,
  } = useWebApp();
  const fileInputRef = useRef(null);

  const isEditingDraft = Boolean(editInvoice && editInvoice.status === 'DRAFT');
  const todayStr = formatDateDDMMYYYY(new Date());
  const companyStateCode = settings.company.stateCode || '18';

  const [step, setStep] = useState('FORM'); // 'FORM' | 'PREVIEW'
  const [invoiceNumber, setInvoiceNumber] = useState(
    editInvoice?.invoiceNumber || getNextInvoiceNumber()
  );
  const [invoiceDate, setInvoiceDate] = useState(
    editInvoice?.invoiceDate || todayStr
  );
  const [billingPeriodFrom, setBillingPeriodFrom] = useState(
    editInvoice?.billingPeriodFrom || duplicateFrom?.billingPeriodFrom || ''
  );
  const [billingPeriodTo, setBillingPeriodTo] = useState(
    editInvoice?.billingPeriodTo || duplicateFrom?.billingPeriodTo || ''
  );
  const [customerId, setCustomerId] = useState(
    editInvoice?.customerId || duplicateFrom?.customerId || ''
  );
  const [customerName, setCustomerName] = useState(
    editInvoice?.customerName || duplicateFrom?.customerName || ''
  );
  const [customerGstin, setCustomerGstin] = useState(
    editInvoice?.customerGstin || duplicateFrom?.customerGstin || ''
  );
  const [customerAddress, setCustomerAddress] = useState(
    editInvoice?.customerAddress || duplicateFrom?.customerAddress || ''
  );
  const [placeOfSupply, setPlaceOfSupply] = useState(
    editInvoice?.placeOfSupply || duplicateFrom?.placeOfSupply || ''
  );
  const [hsnSac, setHsnSac] = useState(
    editInvoice?.hsnSac ||
      duplicateFrom?.hsnSac ||
      settings.invoice.defaultHsnSac ||
      '996812'
  );

  const [taxMode, setTaxMode] = useState(
    editInvoice?.taxMode ||
      duplicateFrom?.taxMode ||
      settings.invoice.defaultTaxMode ||
      'CGST_SGST'
  );
  const [cgstRate, setCgstRate] = useState(
    String(
      editInvoice?.cgstRate ??
        duplicateFrom?.cgstRate ??
        settings.invoice.defaultCgstRate ??
        9
    )
  );
  const [sgstRate, setSgstRate] = useState(
    String(
      editInvoice?.sgstRate ??
        duplicateFrom?.sgstRate ??
        settings.invoice.defaultSgstRate ??
        9
    )
  );
  const [igstRate, setIgstRate] = useState(
    String(
      editInvoice?.igstRate ??
        duplicateFrom?.igstRate ??
        settings.invoice.defaultIgstRate ??
        18
    )
  );

  const [shipments, setShipments] = useState(() => {
    const src = editInvoice?.shipments || duplicateFrom?.shipments;
    if (Array.isArray(src) && src.length > 0) {
      return src.map((s, idx) => ({
        ...s,
        id: `shp-${Date.now()}-${idx}`,
        serialNumber: idx + 1,
      }));
    }
    return [createEmptyRow(todayStr, 0)];
  });

  const [showQuickCust, setShowQuickCust] = useState(false);
  const [quickCust, setQuickCust] = useState({
    companyName: '',
    billingAddress: '',
    gstin: '',
    placeOfSupply: '',
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [bulkSuccessMsg, setBulkSuccessMsg] = useState('');
  const [excelImportState, setExcelImportState] = useState(null); // { parsed, fileName }

  const activeCustomers = useMemo(
    () => customers.filter((c) => c.isActive),
    [customers]
  );

  const totals = useMemo(
    () =>
      calculateInvoiceTotals(shipments, {
        taxMode,
        cgstRate: Number(cgstRate) || 0,
        sgstRate: Number(sgstRate) || 0,
        igstRate: Number(igstRate) || 0,
      }),
    [shipments, taxMode, cgstRate, sgstRate, igstRate]
  );

  const handleSelectCustomer = (selectedId) => {
    const cust = customers.find((c) => c.id === selectedId);
    setCustomerId(selectedId);
    if (!cust) return;
    setCustomerName(cust.companyName);
    setCustomerGstin(cust.gstin || '');
    setCustomerAddress(cust.billingAddress || '');
    setPlaceOfSupply(cust.placeOfSupply || '');
    const custState =
      cust.stateCode || (cust.gstin ? cust.gstin.slice(0, 2) : companyStateCode);
    setTaxMode(custState && custState !== companyStateCode ? 'IGST' : 'CGST_SGST');
  };

  const handleCreateQuickCustomer = (e) => {
    e.preventDefault();
    if (!quickCust.companyName.trim() || !quickCust.billingAddress.trim()) return;
    const cleanGstin = quickCust.gstin.trim().toUpperCase();
    const created = saveCustomer({
      companyName: quickCust.companyName.trim(),
      billingAddress: quickCust.billingAddress.trim(),
      gstin: cleanGstin,
      placeOfSupply: (quickCust.placeOfSupply || 'GUWAHATI').trim().toUpperCase(),
      stateCode: cleanGstin.length >= 2 ? cleanGstin.slice(0, 2) : companyStateCode,
      isActive: true,
    });
    handleSelectCustomer(created.id);
    setQuickCust({ companyName: '', billingAddress: '', gstin: '', placeOfSupply: '' });
    setShowQuickCust(false);
  };

  const handleUpdateRow = (index, field, value) => {
    setShipments((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveRow = (index) => {
    if (shipments.length <= 1) return;
    setShipments((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((row, idx) => ({ ...row, serialNumber: idx + 1 }))
    );
  };

  const handleAutoBillingPeriod = () => {
    const validDates = shipments
      .map((s) => String(s.date || '').trim())
      .filter(Boolean)
      .map((str) => ({ str: formatDateDDMMYYYY(str), ts: parseDDMMYYYY(str).getTime() }))
      .filter((d) => !Number.isNaN(d.ts))
      .sort((a, b) => a.ts - b.ts);
    if (validDates.length === 0) return;
    setBillingPeriodFrom(validDates[0].str);
    setBillingPeriodTo(validDates[validDates.length - 1].str);
  };

  const validateAll = () => {
    if (!invoiceNumber.trim() || !invoiceDate.trim()) {
      return 'Invoice number and invoice date are required.';
    }
    if (
      billingPeriodFrom.trim() &&
      billingPeriodTo.trim() &&
      parseDDMMYYYY(billingPeriodFrom) > parseDDMMYYYY(billingPeriodTo)
    ) {
      return 'Billing period "From" date cannot be after "To" date.';
    }
    if (!customerName.trim() || !customerAddress.trim() || !placeOfSupply.trim()) {
      return 'Customer name, billing address, and place of supply are required.';
    }
    if (customerGstin.trim() && !isValidGstin(customerGstin)) {
      return 'Please enter a valid 15-character Customer GSTIN.';
    }
    if (!hsnSac.trim()) return 'HSN/SAC code is required.';

    for (let i = 0; i < shipments.length; i += 1) {
      const s = shipments[i];
      if (
        !String(s.date || '').trim() ||
        !String(s.docketNumber || '').trim() ||
        !isPositiveNumber(s.weight) ||
        !String(s.destination || '').trim() ||
        !isPositiveNumber(s.amount)
      ) {
        return `Shipment row #${i + 1} has missing or invalid fields (docket, weight > 0, destination, amount > 0).`;
      }
    }
    return '';
  };

  const buildPayload = (status) => ({
    invoiceNumber: invoiceNumber.trim(),
    invoiceDate: invoiceDate.trim(),
    billingPeriodFrom: billingPeriodFrom.trim(),
    billingPeriodTo: billingPeriodTo.trim(),
    customerId: customerId || null,
    customerName: customerName.trim(),
    customerGstin: customerGstin.trim().toUpperCase(),
    customerAddress: customerAddress.trim(),
    placeOfSupply: placeOfSupply.trim().toUpperCase(),
    hsnSac: hsnSac.trim(),
    status,
    paymentStatus: isEditingDraft ? editInvoice?.paymentStatus || 'UNPAID' : 'UNPAID',
    paidAt: isEditingDraft ? editInvoice?.paidAt || null : null,
    taxConfig: {
      taxMode,
      cgstRate: Number(cgstRate) || 0,
      sgstRate: Number(sgstRate) || 0,
      igstRate: Number(igstRate) || 0,
    },
    shipments: shipments.map((s, idx) => ({
      ...s,
      serialNumber: idx + 1,
      docketNumber: String(s.docketNumber).trim().toUpperCase(),
      destination: String(s.destination).trim().toUpperCase(),
      weight: String(Number(s.weight)),
      amount: Number(s.amount).toFixed(2),
    })),
    ...totals,
  });

  const handlePreview = () => {
    const err = validateAll();
    if (err) {
      setErrorMsg(err);
      return;
    }
    setErrorMsg('');
    setStep('PREVIEW');
  };

  const handleExcelFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setBulkSuccessMsg('');
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
      const parsed = parseBulkExcelWorkbook(workbook);
      setExcelImportState({ parsed, fileName: file.name });
    } catch (err) {
      setErrorMsg(err.message || 'Could not read the Excel file.');
    }
  };

  const handleApplyExcelToForm = ({
    customerId: nextCustId,
    invoiceNumber: nextInvNo,
    invoiceDate: nextInvDate,
    billingPeriodFrom: nextFrom,
    billingPeriodTo: nextTo,
    shipments: nextShipments,
  }) => {
    if (nextCustId) handleSelectCustomer(nextCustId);
    if (nextInvNo) setInvoiceNumber(nextInvNo);
    if (nextInvDate) setInvoiceDate(nextInvDate);
    if (nextFrom) setBillingPeriodFrom(nextFrom);
    if (nextTo) setBillingPeriodTo(nextTo);
    if (Array.isArray(nextShipments) && nextShipments.length > 0) {
      setShipments(nextShipments);
    }
    setExcelImportState(null);
    setBulkSuccessMsg(
      `Loaded ${nextShipments?.length || 0} row(s) into the invoice form. Verify details and click Preview Invoice.`
    );
  };

  const handleBulkCreateFromExcel = ({ invoices: invList, receipts }) => {
    try {
      for (const invPayload of invList) {
        saveInvoice(invPayload);
      }
      for (const recPayload of receipts) {
        addLedgerPayment(recPayload);
      }
      setExcelImportState(null);
      if (onBulkImported) {
        onBulkImported({
          invoiceCount: invList.length,
          receiptCount: receipts.length,
        });
      } else {
        setBulkSuccessMsg(
          `Successfully imported ${invList.length} invoice(s) and ${receipts.length} payment receipt(s).`
        );
      }
    } catch (err) {
      setErrorMsg(err.message || 'Bulk import failed.');
      setExcelImportState(null);
    }
  };

  const handleSave = (status) => {
    try {
      const saved = saveInvoice(
        buildPayload(status),
        isEditingDraft ? editInvoice.id : null
      );
      if (onSaved) onSaved(saved);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to save invoice.');
    }
  };

  if (step === 'PREVIEW') {
    const previewInvoice = buildPayload(isEditingDraft ? 'DRAFT' : 'FINALIZED');
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#EBF0F8] px-4 py-3">
          <p className="text-sm font-semibold text-[#173B78]">
            Section D: Invoice Preview — Verify all shipment entries &amp; GST totals before saving
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setStep('FORM')}
              className="rounded-lg border border-[#173B78] bg-white px-4 py-2 text-xs font-semibold text-[#173B78] hover:bg-slate-50"
            >
              Back &amp; Edit
            </button>
            <button
              type="button"
              onClick={() => handleSave('DRAFT')}
              className="rounded-lg bg-amber-100 px-4 py-2 text-xs font-bold text-amber-900 hover:bg-amber-200"
            >
              Save as Draft
            </button>
            <button
              type="button"
              onClick={() => handleSave('FINALIZED')}
              className="rounded-lg bg-[#173B78] px-5 py-2 text-xs font-bold text-white hover:bg-[#102A56]"
            >
              Finalize &amp; Save Invoice
            </button>
          </div>
        </div>

        <InvoiceDocument invoice={previewInvoice} settings={settings} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-[#173B78]">
            {isEditingDraft
              ? `Edit Draft (${editInvoice.invoiceNumber})`
              : duplicateFrom
                ? `Duplicate from ${duplicateFrom.invoiceNumber}`
                : 'Create New Tax Invoice'}
          </h2>
          <p className="text-xs text-slate-500">
            Complete Sections A–C, then preview and finalize
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#173B78] px-3 py-1 text-[11px] font-bold text-white">
            1. Details &amp; Shipments
          </span>
          <span className="text-slate-300">→</span>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-500">
            2. Preview &amp; Save
          </span>
          {onCancel ? (
            <button
              type="button"
              onClick={onCancel}
              className="ml-2 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          ) : null}
        </div>
      </div>

      {errorMsg ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-[#D7192D]">
          {errorMsg}
        </div>
      ) : null}

      {bulkSuccessMsg ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-[#16804A]">
          {bulkSuccessMsg}
        </div>
      ) : null}

      {/* BULK EXCEL UPLOAD BAR */}
      {!isEditingDraft ? (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#173B78]/20 bg-[#EBF0F8]/70 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold text-[#173B78]">
              Bulk Upload from Excel (.xlsx / .xls / .csv)
            </p>
            <p className="mt-0.5 text-[11px] text-slate-600">
              Upload your Tally sheet (Date, Particulars, Vch Type, Vch No., Debit, Credit) or shipment sheet to auto-fill or bulk-create invoices.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={downloadSampleTallyExcel}
              className="rounded-xl border border-[#173B78] bg-white px-3.5 py-2 text-xs font-bold text-[#173B78] transition hover:bg-slate-50"
            >
              Sample Format
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl bg-[#173B78] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#102A56]"
            >
              Upload Excel
            </button>
          </div>
        </div>
      ) : null}

      {/* SECTION A */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#D7192D]">
          Section A
        </p>
        <h3 className="mb-4 text-base font-bold text-[#173B78]">
          Invoice Information
        </h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Invoice Number *
            </label>
            <input
              type="text"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Invoice Date *
            </label>
            <input
              type="date"
              value={toInputDateValue(invoiceDate)}
              onChange={(e) => setInvoiceDate(fromInputDateValue(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              HSN / SAC Code *
            </label>
            <input
              type="text"
              value={hsnSac}
              onChange={(e) => setHsnSac(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Select Customer *
              </label>
              <button
                type="button"
                onClick={() => setShowQuickCust((p) => !p)}
                className="text-xs font-bold text-[#173B78] hover:underline"
              >
                {showQuickCust ? 'Close Quick Add' : '+ Add New Customer'}
              </button>
            </div>
            <select
              value={customerId}
              onChange={(e) => handleSelectCustomer(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
            >
              <option value="">-- Choose Customer --</option>
              {activeCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.companyName} ({c.placeOfSupply})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Customer GSTIN
            </label>
            <input
              type="text"
              value={customerGstin}
              maxLength={15}
              onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
              placeholder="e.g. 18AAECS2980A1ZI"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm uppercase text-slate-900"
            />
          </div>
        </div>

        {showQuickCust ? (
          <form
            onSubmit={handleCreateQuickCustomer}
            className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-[#173B78]/20 bg-[#EBF0F8]/50 p-4 md:grid-cols-4"
          >
            <input
              type="text"
              placeholder="Company Name *"
              value={quickCust.companyName}
              onChange={(e) =>
                setQuickCust((p) => ({ ...p, companyName: e.target.value }))
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Billing Address *"
              value={quickCust.billingAddress}
              onChange={(e) =>
                setQuickCust((p) => ({ ...p, billingAddress: e.target.value }))
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="GSTIN (optional)"
              value={quickCust.gstin}
              onChange={(e) =>
                setQuickCust((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs uppercase"
            />
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Place of Supply"
                value={quickCust.placeOfSupply}
                onChange={(e) =>
                  setQuickCust((p) => ({
                    ...p,
                    placeOfSupply: e.target.value.toUpperCase(),
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs uppercase"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-[#173B78] px-3 py-2 text-xs font-bold text-white"
              >
                Save
              </button>
            </div>
          </form>
        ) : null}

        <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Billing Period From
              </label>
              <button
                type="button"
                onClick={handleAutoBillingPeriod}
                className="text-[11px] font-bold text-[#173B78] hover:underline"
              >
                Auto-fill from Shipments
              </button>
            </div>
            <input
              type="date"
              value={billingPeriodFrom ? toInputDateValue(billingPeriodFrom) : ''}
              onChange={(e) =>
                setBillingPeriodFrom(
                  e.target.value ? fromInputDateValue(e.target.value) : ''
                )
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Billing Period To
            </label>
            <input
              type="date"
              value={billingPeriodTo ? toInputDateValue(billingPeriodTo) : ''}
              onChange={(e) =>
                setBillingPeriodTo(
                  e.target.value ? fromInputDateValue(e.target.value) : ''
                )
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Customer Address *
            </label>
            <input
              type="text"
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Place of Supply *
            </label>
            <input
              type="text"
              value={placeOfSupply}
              onChange={(e) => setPlaceOfSupply(e.target.value.toUpperCase())}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm uppercase text-slate-900"
            />
          </div>
        </div>
      </section>

      {/* SECTION B */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#D7192D]">
              Section B
            </p>
            <h3 className="text-base font-bold text-[#173B78]">
              Shipment Details ({shipments.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={() =>
              setShipments((prev) => [
                ...prev,
                createEmptyRow(invoiceDate || todayStr, prev.length),
              ])
            }
            className="rounded-lg bg-[#173B78] px-4 py-2 text-xs font-bold text-white hover:bg-[#102A56]"
          >
            + Add Shipment Row
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-slate-600">
                <th className="px-2 py-2 text-center">#</th>
                <th className="px-2 py-2">Date</th>
                <th className="px-2 py-2">Docket No.</th>
                <th className="px-2 py-2">Weight</th>
                <th className="px-2 py-2">Destination</th>
                <th className="px-2 py-2">Mode</th>
                <th className="px-2 py-2">Remarks</th>
                <th className="px-2 py-2">Amount (₹)</th>
                <th className="px-2 py-2 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shipments.map((s, idx) => (
                <tr key={s.id}>
                  <td className="px-2 py-2 text-center font-bold text-[#173B78]">
                    {idx + 1}
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="date"
                      value={toInputDateValue(s.date)}
                      onChange={(e) =>
                        handleUpdateRow(idx, 'date', fromInputDateValue(e.target.value))
                      }
                      className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      value={s.docketNumber}
                      onChange={(e) =>
                        handleUpdateRow(idx, 'docketNumber', e.target.value.toUpperCase())
                      }
                      placeholder="Docket No."
                      className="w-32 rounded border border-slate-300 px-2 py-1.5 text-xs uppercase"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      step="0.01"
                      value={s.weight}
                      onChange={(e) => handleUpdateRow(idx, 'weight', e.target.value)}
                      placeholder="0.5"
                      className="w-20 rounded border border-slate-300 px-2 py-1.5 text-xs"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      value={s.destination}
                      onChange={(e) =>
                        handleUpdateRow(idx, 'destination', e.target.value.toUpperCase())
                      }
                      placeholder="NOIDA"
                      className="w-28 rounded border border-slate-300 px-2 py-1.5 text-xs uppercase"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <select
                      value={s.mode}
                      onChange={(e) => handleUpdateRow(idx, 'mode', e.target.value)}
                      className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                    >
                      <option value="AIR">AIR</option>
                      <option value="SURFACE">SURFACE</option>
                    </select>
                  </td>
                  <td className="px-2 py-2">
                    <select
                      value={s.remarks}
                      onChange={(e) => handleUpdateRow(idx, 'remarks', e.target.value)}
                      className="rounded border border-slate-300 px-2 py-1.5 text-xs"
                    >
                      <option value="DOX">DOX</option>
                      <option value="NON DOX">NON DOX</option>
                    </select>
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      step="0.01"
                      value={s.amount}
                      onChange={(e) => handleUpdateRow(idx, 'amount', e.target.value)}
                      placeholder="0.00"
                      className="w-24 rounded border border-slate-300 px-2 py-1.5 text-right text-xs"
                    />
                  </td>
                  <td className="px-2 py-2 text-center">
                    <button
                      type="button"
                      disabled={shipments.length <= 1}
                      onClick={() => handleRemoveRow(idx)}
                      className="rounded bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-[#D7192D] disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION C */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#D7192D]">
          Section C
        </p>
        <h3 className="mb-4 text-base font-bold text-[#173B78]">GST Calculation</h3>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Tax Treatment (Configurable)
              </label>
              <select
                value={taxMode}
                onChange={(e) => setTaxMode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
              >
                <option value="CGST_SGST">Intra-State (CGST + SGST)</option>
                <option value="IGST">Inter-State (IGST)</option>
              </select>
            </div>

            {taxMode === 'CGST_SGST' ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    CGST Rate (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={cgstRate}
                    onChange={(e) => setCgstRate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    SGST Rate (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={sgstRate}
                    onChange={(e) => setSgstRate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  IGST Rate (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={igstRate}
                  onChange={(e) => setIgstRate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 text-sm">
            <div className="flex justify-between border-b border-slate-200 px-4 py-2.5">
              <span className="text-slate-600">Taxable Value</span>
              <span className="font-bold text-slate-900">
                {formatINR(totals.taxableValue)}
              </span>
            </div>
            {taxMode === 'CGST_SGST' ? (
              <>
                <div className="flex justify-between border-b border-slate-200 px-4 py-2.5">
                  <span className="text-slate-600">CGST ({totals.cgstRate}%)</span>
                  <span className="font-bold text-slate-900">
                    {formatINR(totals.cgstAmount)}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-200 px-4 py-2.5">
                  <span className="text-slate-600">SGST ({totals.sgstRate}%)</span>
                  <span className="font-bold text-slate-900">
                    {formatINR(totals.sgstAmount)}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex justify-between border-b border-slate-200 px-4 py-2.5">
                <span className="text-slate-600">IGST ({totals.igstRate}%)</span>
                <span className="font-bold text-slate-900">
                  {formatINR(totals.igstAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between bg-[#173B78] px-4 py-3 text-white">
              <span className="font-bold">Final Total</span>
              <span className="text-base font-extrabold">
                {formatINR(totals.grandTotal)}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handlePreview}
          className="rounded-xl bg-[#173B78] px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-[#102A56]"
        >
          Preview Invoice →
        </button>
      </div>

      <BulkExcelImportModal
        parsed={excelImportState?.parsed}
        fileName={excelImportState?.fileName}
        customers={activeCustomers.length > 0 ? activeCustomers : customers}
        initialCustomerId={customerId}
        taxConfig={{
          taxMode,
          cgstRate: Number(cgstRate) || 0,
          sgstRate: Number(sgstRate) || 0,
          igstRate: Number(igstRate) || 0,
        }}
        onClose={() => setExcelImportState(null)}
        onFillCurrentInvoice={handleApplyExcelToForm}
        onBulkCreateInvoices={handleBulkCreateFromExcel}
      />
    </div>
  );
}
