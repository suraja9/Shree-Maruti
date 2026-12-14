import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as XLSX from 'xlsx';
import { AppButton } from '../../components/common/AppButton';
import { AppInput } from '../../components/common/AppInput';
import { DatePickerField } from '../../components/forms/DatePickerField';
import { SelectModalField } from '../../components/forms/SelectModalField';
import { BulkExcelImportModal } from '../../components/invoice/BulkExcelImportModal';
import { InvoicePreviewDocument } from '../../components/invoice/InvoicePreviewDocument';
import { ShipmentCard } from '../../components/invoice/ShipmentCard';
import { useApp } from '../../hooks/useApp';
import { listCustomers } from '../../services/customer/customerService';
import {
  createInvoice,
  getNextInvoiceNumber,
  updateInvoice,
} from '../../services/invoice/invoiceService';
import { addLedgerPayment } from '../../services/ledger/ledgerService';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatDateDDMMYYYY, parseDDMMYYYY } from '../../utils/date';
import { parseBulkExcelWorkbook } from '../../utils/excelImport';
import { calculateInvoiceTotals, formatINR } from '../../utils/money';
import { isPositiveNumber, isValidGstin } from '../../utils/validators';

const TAX_MODE_OPTIONS = [
  { label: 'Intra-State (CGST + SGST)', value: 'CGST_SGST', subtitle: 'Same state supply' },
  { label: 'Inter-State (IGST)', value: 'IGST', subtitle: 'Outside home state supply' },
];

function createEmptyShipment(defaultDate, index) {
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

export function CreateInvoiceScreen({ route, navigation }) {
  const { settings, bumpDataVersion, dataVersion } = useApp();
  const editInvoice = route?.params?.editInvoice || null;
  const duplicateFrom = route?.params?.duplicateFrom || null;
  const isEditingDraft = Boolean(editInvoice && editInvoice.status === 'DRAFT');

  const todayStr = formatDateDDMMYYYY(new Date());
  const defaultInvCfg = settings?.invoice || {};
  const companyStateCode = settings?.company?.stateCode || '18';

  const [step, setStep] = useState('FORM'); // 'FORM' | 'PREVIEW'
  const [customers, setCustomers] = useState([]);
  const [invoiceNumber, setInvoiceNumber] = useState(
    editInvoice?.invoiceNumber || ''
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
      defaultInvCfg.defaultHsnSac ||
      '996812'
  );

  const [taxMode, setTaxMode] = useState(
    editInvoice?.taxMode ||
      duplicateFrom?.taxMode ||
      defaultInvCfg.defaultTaxMode ||
      'CGST_SGST'
  );
  const [cgstRate, setCgstRate] = useState(
    String(
      editInvoice?.cgstRate ??
        duplicateFrom?.cgstRate ??
        defaultInvCfg.defaultCgstRate ??
        9
    )
  );
  const [sgstRate, setSgstRate] = useState(
    String(
      editInvoice?.sgstRate ??
        duplicateFrom?.sgstRate ??
        defaultInvCfg.defaultSgstRate ??
        9
    )
  );
  const [igstRate, setIgstRate] = useState(
    String(
      editInvoice?.igstRate ??
        duplicateFrom?.igstRate ??
        defaultInvCfg.defaultIgstRate ??
        18
    )
  );

  const [shipments, setShipments] = useState(() => {
    const source = editInvoice?.shipments || duplicateFrom?.shipments;
    if (Array.isArray(source) && source.length > 0) {
      return source.map((s, idx) => ({
        ...s,
        id: `shp-${Date.now()}-${idx}`,
        serialNumber: idx + 1,
      }));
    }
    return [createEmptyShipment(todayStr, 0)];
  });

  const [errors, setErrors] = useState({});
  const [shipmentErrors, setShipmentErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [excelImportState, setExcelImportState] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const list = await listCustomers({ includeInactive: false });
        if (mounted) setCustomers(list);
      } catch {
        // handled when user opens customer picker
      }
      if (!isEditingDraft) {
        const nextNum = await getNextInvoiceNumber();
        if (mounted) setInvoiceNumber(nextNum);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [isEditingDraft, dataVersion]);

  const customerOptions = useMemo(
    () =>
      customers.map((c) => ({
        label: c.companyName,
        value: c.id,
        subtitle: `${c.gstin || 'No GSTIN'} • ${c.placeOfSupply}`,
        raw: c,
      })),
    [customers]
  );

  const applyCustomerDetails = (cust) => {
    if (!cust) return;
    setCustomerId(cust.id);
    setCustomerName(cust.companyName);
    setCustomerGstin(cust.gstin || '');
    setCustomerAddress(cust.billingAddress || '');
    setPlaceOfSupply(cust.placeOfSupply || '');

    // Automatically align tax treatment with customer's state code while keeping it configurable
    const custStateCode =
      cust.stateCode || (cust.gstin ? cust.gstin.slice(0, 2) : companyStateCode);
    if (custStateCode && custStateCode !== companyStateCode) {
      setTaxMode('IGST');
    } else {
      setTaxMode('CGST_SGST');
    }

    setErrors((prev) => ({
      ...prev,
      customerName: undefined,
      customerAddress: undefined,
      placeOfSupply: undefined,
    }));
  };

  const handleSelectCustomer = (selectedId, option) => {
    applyCustomerDetails(option?.raw);
  };

  const handlePickExcelFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          'text/csv',
        ],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const asset = res.assets[0];
      let workbook;
      if (Platform.OS === 'web') {
        const buffer = asset.file
          ? await asset.file.arrayBuffer()
          : await (await fetch(asset.uri)).arrayBuffer();
        workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
      } else {
        const pickedFile = new File(asset.uri);
        const base64 = await pickedFile.base64();
        workbook = XLSX.read(base64, { type: 'base64', cellDates: true });
      }
      const parsed = parseBulkExcelWorkbook(workbook);
      setExcelImportState({ parsed, fileName: asset.name || 'Excel Sheet' });
    } catch (err) {
      Alert.alert(
        'Excel Import Error',
        err.message || 'Could not read the selected Excel file.'
      );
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
    if (nextCustId) {
      const cust = customers.find((c) => c.id === nextCustId);
      if (cust) applyCustomerDetails(cust);
    }
    if (nextInvNo) setInvoiceNumber(nextInvNo);
    if (nextInvDate) setInvoiceDate(nextInvDate);
    if (nextFrom) setBillingPeriodFrom(nextFrom);
    if (nextTo) setBillingPeriodTo(nextTo);
    if (Array.isArray(nextShipments) && nextShipments.length > 0) {
      setShipments(nextShipments);
    }
    setExcelImportState(null);
    Alert.alert(
      'Rows Loaded',
      `Filled ${nextShipments?.length || 0} row(s) into this invoice. Review details and tap Preview Invoice.`
    );
  };

  const handleBulkCreateFromExcel = async ({ invoices: invList, receipts }) => {
    setBulkBusy(true);
    try {
      for (const invPayload of invList) {
        await createInvoice(invPayload);
      }
      for (const recPayload of receipts) {
        await addLedgerPayment(recPayload);
      }
      bumpDataVersion();
      setExcelImportState(null);
      Alert.alert(
        'Bulk Import Complete',
        `Imported ${invList.length} invoice(s) and ${receipts.length} payment receipt(s).`,
        [{ text: 'View Invoices', onPress: () => navigation.navigate('Invoices') }]
      );
    } catch (err) {
      Alert.alert('Bulk Import Failed', err.message || 'Unable to import invoices.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleAddShipment = () => {
    setShipments((prev) => [
      ...prev,
      createEmptyShipment(invoiceDate || todayStr, prev.length),
    ]);
  };

  const handleUpdateShipment = (index, field, value) => {
    setShipments((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      )
    );
    setShipmentErrors((prev) => {
      if (!prev[index]?.[field]) return prev;
      const copy = { ...prev };
      copy[index] = { ...copy[index], [field]: undefined };
      return copy;
    });
  };

  const handleRemoveShipment = (index) => {
    if (shipments.length <= 1) return;
    setShipments((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((item, idx) => ({ ...item, serialNumber: idx + 1 }))
    );
    setShipmentErrors({});
  };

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
    const nextErrors = {};
    if (!invoiceNumber.trim()) nextErrors.invoiceNumber = 'Invoice number is required.';
    if (!invoiceDate.trim()) nextErrors.invoiceDate = 'Invoice date is required.';
    if (
      billingPeriodFrom.trim() &&
      billingPeriodTo.trim() &&
      parseDDMMYYYY(billingPeriodFrom) > parseDDMMYYYY(billingPeriodTo)
    ) {
      nextErrors.billingPeriodTo = 'To date cannot be before From date.';
    }
    if (!customerName.trim()) nextErrors.customerName = 'Please select or enter a customer.';
    if (!customerAddress.trim()) nextErrors.customerAddress = 'Customer address is required.';
    if (!placeOfSupply.trim()) nextErrors.placeOfSupply = 'Place of supply is required.';
    if (!hsnSac.trim()) nextErrors.hsnSac = 'HSN/SAC code is required.';
    if (customerGstin.trim() && !isValidGstin(customerGstin)) {
      nextErrors.customerGstin = 'Enter a valid 15-character GSTIN.';
    }

    const nextShpErrors = {};
    shipments.forEach((s, idx) => {
      const rowErr = {};
      if (!String(s.date || '').trim()) rowErr.date = 'Required';
      if (!String(s.docketNumber || '').trim()) rowErr.docketNumber = 'Required';
      if (!isPositiveNumber(s.weight)) rowErr.weight = 'Enter weight > 0';
      if (!String(s.destination || '').trim()) rowErr.destination = 'Required';
      if (!s.mode) rowErr.mode = 'Required';
      if (!s.remarks) rowErr.remarks = 'Required';
      if (!isPositiveNumber(s.amount)) rowErr.amount = 'Enter amount > 0';
      if (Object.keys(rowErr).length > 0) {
        nextShpErrors[idx] = rowErr;
      }
    });

    setErrors(nextErrors);
    setShipmentErrors(nextShpErrors);

    return (
      Object.keys(nextErrors).length === 0 &&
      Object.keys(nextShpErrors).length === 0
    );
  };

  const buildPayload = (statusValue) => ({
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
    status: statusValue,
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
      weight: Number(s.weight).toFixed(2),
      amount: Number(s.amount).toFixed(2),
    })),
    ...totals,
  });

  const handleGoToPreview = () => {
    if (!validateAll()) {
      Alert.alert(
        'Incomplete Details',
        'Please fix the highlighted invoice or shipment fields before previewing.'
      );
      return;
    }
    setStep('PREVIEW');
  };

  const handleSubmitInvoice = async (targetStatus) => {
    setSubmitting(true);
    try {
      const payload = buildPayload(targetStatus);
      let saved;
      if (isEditingDraft && editInvoice?.id) {
        saved = await updateInvoice(editInvoice.id, payload);
      } else {
        saved = await createInvoice(payload);
      }
      bumpDataVersion();
      Alert.alert(
        targetStatus === 'DRAFT' ? 'Draft Saved' : 'Invoice Finalized',
        `Invoice ${saved.invoiceNumber} has been saved.`,
        [
          {
            text: 'View Invoice',
            onPress: () =>
              navigation.replace('InvoiceDetails', { invoiceId: saved.id }),
          },
        ]
      );
    } catch (err) {
      Alert.alert('Save Failed', err.message || 'Could not save invoice.');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'PREVIEW') {
    const previewInvoice = buildPayload(isEditingDraft ? 'DRAFT' : 'FINALIZED');
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.previewBanner}>
          <MaterialCommunityIcons
            name="eye-check-outline"
            size={18}
            color={colors.primary}
          />
          <Text style={styles.previewBannerText}>
            Section D: Invoice Preview — Verify details before saving
          </Text>
        </View>

        <InvoicePreviewDocument invoice={previewInvoice} settings={settings} />

        <View style={styles.previewActions}>
          <AppButton
            title="Back & Edit"
            icon="pencil-outline"
            variant="outline"
            onPress={() => setStep('FORM')}
            disabled={submitting}
          />
          <AppButton
            title="Save as Draft"
            icon="content-save-edit-outline"
            variant="subtle"
            onPress={() => handleSubmitInvoice('DRAFT')}
            loading={submitting}
          />
          <AppButton
            title="Finalize & Save Invoice"
            icon="check-circle-outline"
            onPress={() => handleSubmitInvoice('FINALIZED')}
            loading={submitting}
          />
        </View>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {!isEditingDraft ? (
          <View style={[styles.bulkCard, shadows.card]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bulkTitle}>Bulk Upload from Excel</Text>
              <Text style={styles.bulkSub}>
                Import Tally sheet (Date, Particulars, Vch Type, Vch No., Debit, Credit) or Shipment rows.
              </Text>
            </View>
            <AppButton
              title="Upload Excel"
              icon="file-excel-outline"
              size="sm"
              onPress={handlePickExcelFile}
            />
          </View>
        ) : null}

        {/* SECTION A: INVOICE INFORMATION */}
        <View style={[styles.sectionCard, shadows.card]}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionBadge}>SECTION A</Text>
            <Text style={styles.sectionTitle}>Invoice Information</Text>
          </View>

          <View style={styles.twoCol}>
            <View style={styles.col}>
              <AppInput
                label="Invoice Number"
                required
                value={invoiceNumber}
                onChangeText={setInvoiceNumber}
                placeholder="CR/BEL/0048"
                error={errors.invoiceNumber}
              />
            </View>
            <View style={styles.col}>
              <DatePickerField
                label="Invoice Date"
                required
                value={invoiceDate}
                onChange={setInvoiceDate}
                error={errors.invoiceDate}
              />
            </View>
          </View>

          <View style={styles.periodHeaderRow}>
            <Text style={styles.periodHeading}>Billing Period (Optional)</Text>
            <Pressable onPress={handleAutoBillingPeriod}>
              <Text style={styles.periodAutoText}>Auto-fill from Shipments</Text>
            </Pressable>
          </View>

          <View style={styles.twoCol}>
            <View style={styles.col}>
              <DatePickerField
                label="Period From"
                value={billingPeriodFrom}
                onChange={setBillingPeriodFrom}
              />
            </View>
            <View style={styles.col}>
              <DatePickerField
                label="Period To"
                value={billingPeriodTo}
                onChange={setBillingPeriodTo}
                error={errors.billingPeriodTo}
              />
            </View>
          </View>

          <SelectModalField
            label="Select Customer"
            required
            placeholder="Choose saved customer..."
            value={customerId}
            options={customerOptions}
            onSelect={handleSelectCustomer}
            searchable
            footerActionLabel="+ Add New Customer"
            onFooterAction={() =>
              navigation.navigate('CustomerForm', {
                mode: 'create',
                onCustomerCreated: (newCust) => {
                  setCustomers((prev) => [newCust, ...prev]);
                  applyCustomerDetails(newCust);
                },
              })
            }
            error={errors.customerName}
          />

          <AppInput
            label="Customer GSTIN"
            value={customerGstin}
            onChangeText={(val) => setCustomerGstin(val.toUpperCase())}
            placeholder="e.g. 18AAECS2980A1ZI"
            autoCapitalize="characters"
            maxLength={15}
            error={errors.customerGstin}
          />

          <AppInput
            label="Customer Billing Address"
            required
            value={customerAddress}
            onChangeText={setCustomerAddress}
            placeholder="Registered customer address"
            multiline
            error={errors.customerAddress}
          />

          <View style={styles.twoCol}>
            <View style={styles.col}>
              <AppInput
                label="Place of Supply"
                required
                value={placeOfSupply}
                onChangeText={(val) => setPlaceOfSupply(val.toUpperCase())}
                placeholder="GUWAHATI"
                autoCapitalize="characters"
                error={errors.placeOfSupply}
              />
            </View>
            <View style={styles.col}>
              <AppInput
                label="HSN / SAC Code"
                required
                value={hsnSac}
                onChangeText={setHsnSac}
                placeholder="996812"
                keyboardType="number-pad"
                error={errors.hsnSac}
              />
            </View>
          </View>
        </View>

        {/* SECTION B: SHIPMENT DETAILS */}
        <View style={styles.shipmentsSectionHeader}>
          <View>
            <Text style={styles.sectionBadge}>SECTION B</Text>
            <Text style={styles.sectionTitle}>
              Shipment Details ({shipments.length})
            </Text>
          </View>
          <AppButton
            title="Add Row"
            icon="plus"
            size="sm"
            onPress={handleAddShipment}
          />
        </View>

        {shipments.map((shipment, idx) => (
          <ShipmentCard
            key={shipment.id}
            shipment={shipment}
            index={idx}
            errors={shipmentErrors[idx] || {}}
            onChangeField={(field, value) =>
              handleUpdateShipment(idx, field, value)
            }
            onRemove={() => handleRemoveShipment(idx)}
            canRemove={shipments.length > 1}
          />
        ))}

        <Pressable style={styles.addMoreRowBtn} onPress={handleAddShipment}>
          <MaterialCommunityIcons
            name="plus-circle-outline"
            size={18}
            color={colors.primary}
          />
          <Text style={styles.addMoreText}>Add Another Shipment Entry</Text>
        </Pressable>

        {/* SECTION C: GST CALCULATION */}
        <View style={[styles.sectionCard, shadows.card]}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionBadge}>SECTION C</Text>
            <Text style={styles.sectionTitle}>GST Calculation</Text>
          </View>

          <SelectModalField
            label="Tax Treatment (Configurable)"
            value={taxMode}
            options={TAX_MODE_OPTIONS}
            onSelect={(val) => setTaxMode(val)}
          />

          {taxMode === 'CGST_SGST' ? (
            <View style={styles.twoCol}>
              <View style={styles.col}>
                <AppInput
                  label="CGST Rate (%)"
                  value={cgstRate}
                  onChangeText={setCgstRate}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.col}>
                <AppInput
                  label="SGST Rate (%)"
                  value={sgstRate}
                  onChangeText={setSgstRate}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
          ) : (
            <AppInput
              label="IGST Rate (%)"
              value={igstRate}
              onChangeText={setIgstRate}
              keyboardType="decimal-pad"
            />
          )}

          <View style={styles.calcBox}>
            <View style={styles.calcRow}>
              <Text style={styles.calcLabel}>Taxable Value</Text>
              <Text style={styles.calcVal}>{formatINR(totals.taxableValue)}</Text>
            </View>
            {taxMode === 'CGST_SGST' ? (
              <>
                <View style={styles.calcRow}>
                  <Text style={styles.calcLabel}>CGST ({totals.cgstRate}%)</Text>
                  <Text style={styles.calcVal}>{formatINR(totals.cgstAmount)}</Text>
                </View>
                <View style={styles.calcRow}>
                  <Text style={styles.calcLabel}>SGST ({totals.sgstRate}%)</Text>
                  <Text style={styles.calcVal}>{formatINR(totals.sgstAmount)}</Text>
                </View>
              </>
            ) : (
              <View style={styles.calcRow}>
                <Text style={styles.calcLabel}>IGST ({totals.igstRate}%)</Text>
                <Text style={styles.calcVal}>{formatINR(totals.igstAmount)}</Text>
              </View>
            )}
            <View style={styles.calcTotalRow}>
              <Text style={styles.calcTotalLabel}>Final Total</Text>
              <Text style={styles.calcTotalVal}>{formatINR(totals.grandTotal)}</Text>
            </View>
          </View>
        </View>

        <AppButton
          title="Preview Invoice"
          icon="file-eye-outline"
          onPress={handleGoToPreview}
        />
      </ScrollView>

      <BulkExcelImportModal
        parsed={excelImportState?.parsed}
        fileName={excelImportState?.fileName}
        customers={customers}
        initialCustomerId={customerId}
        taxConfig={{
          taxMode,
          cgstRate: Number(cgstRate) || 0,
          sgstRate: Number(sgstRate) || 0,
          igstRate: Number(igstRate) || 0,
        }}
        busy={bulkBusy}
        onClose={() => setExcelImportState(null)}
        onFillCurrentInvoice={handleApplyExcelToForm}
        onBulkCreateInvoices={handleBulkCreateFromExcel}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    marginBottom: spacing.md,
  },
  sectionBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.brandRed,
    letterSpacing: 0.6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 2,
  },
  twoCol: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  col: {
    flex: 1,
  },
  shipmentsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  addMoreRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: '#C5D5EE',
    borderStyle: 'dashed',
    paddingVertical: 12,
    marginBottom: spacing.lg,
  },
  addMoreText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  calcBox: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  calcRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  calcLabel: {
    fontSize: 13,
    color: colors.secondaryText,
  },
  calcVal: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  calcTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    backgroundColor: colors.primary,
  },
  calcTotalLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.surface,
  },
  calcTotalVal: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.surface,
  },
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  previewBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  previewActions: {
    gap: spacing.sm,
  },
  periodHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  periodHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondaryText,
  },
  periodAutoText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  bulkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  bulkTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  bulkSub: {
    fontSize: 11,
    color: colors.secondaryText,
    marginTop: 2,
    lineHeight: 15,
  },
});
