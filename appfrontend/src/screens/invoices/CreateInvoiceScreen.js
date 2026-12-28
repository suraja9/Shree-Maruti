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
  Switch,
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
import { SendInvoiceEmailModal } from '../../components/invoice/SendInvoiceEmailModal';
import { ShipmentCard } from '../../components/invoice/ShipmentCard';
import { useApp } from '../../hooks/useApp';
import { listCustomers } from '../../services/customer/customerService';
import {
  createInvoice,
  getNextInvoiceNumber,
  sendInvoiceEmail,
  updateInvoice,
} from '../../services/invoice/invoiceService';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatDateDDMMYYYY, parseDDMMYYYY } from '../../utils/date';
import { parseShipmentExcelWorkbook } from '../../utils/excelImport';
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
  const [fuelChargeEnabled, setFuelChargeEnabled] = useState(() => {
    const existingFuel = Number(
      editInvoice?.fuelCharges ??
        duplicateFrom?.fuelCharges ??
        editInvoice?.taxConfig?.fuelCharges ??
        duplicateFrom?.taxConfig?.fuelCharges ??
        0
    );
    return (
      Boolean(
        editInvoice?.fuelChargeEnabled ??
          duplicateFrom?.fuelChargeEnabled ??
          editInvoice?.taxConfig?.fuelChargeEnabled ??
          duplicateFrom?.taxConfig?.fuelChargeEnabled
      ) || existingFuel > 0
    );
  });
  const [fuelChargeType, setFuelChargeType] = useState(
    editInvoice?.fuelChargeType ||
      duplicateFrom?.fuelChargeType ||
      editInvoice?.taxConfig?.fuelChargeType ||
      duplicateFrom?.taxConfig?.fuelChargeType ||
      'AMOUNT'
  );
  const [fuelChargeInput, setFuelChargeInput] = useState(() => {
    const src = editInvoice || duplicateFrom;
    if (!src) return '';
    const mode = src.fuelChargeType || src.taxConfig?.fuelChargeType || 'AMOUNT';
    const rawVal =
      mode === 'PERCENT'
        ? src.fuelChargeRate ?? src.taxConfig?.fuelChargeRate ?? 0
        : src.fuelCharges ?? src.taxConfig?.fuelCharges ?? 0;
    return Number(rawVal) > 0 ? String(rawVal) : '';
  });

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
  const [shipmentPage, setShipmentPage] = useState(1);
  const [emailModalVisible, setEmailModalVisible] = useState(false);
  const [savedForEmail, setSavedForEmail] = useState(null);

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
      const parsed = parseShipmentExcelWorkbook(workbook);
      setExcelImportState({ parsed, fileName: asset.name || 'Consignment Sheet' });
    } catch (err) {
      Alert.alert(
        'Consignment Import Error',
        err.message || 'Could not read the selected Excel file.'
      );
    }
  };

  const handleApplyExcelToForm = ({
    customerId: nextCustId,
    billingPeriodFrom: nextFrom,
    billingPeriodTo: nextTo,
    shipments: nextShipments,
    insertMode = 'REPLACE',
  }) => {
    if (nextCustId) {
      const cust = customers.find((c) => c.id === nextCustId);
      if (cust) applyCustomerDetails(cust);
    }
    let totalCount = nextShipments?.length || 0;
    if (Array.isArray(nextShipments) && nextShipments.length > 0) {
      if (insertMode === 'APPEND') {
        const keptExisting = shipments.filter(
          (s) => String(s.docketNumber || '').trim() || Number(s.amount) > 0
        );
        const merged = [...keptExisting, ...nextShipments].map((s, idx) => ({
          ...s,
          serialNumber: idx + 1,
        }));
        totalCount = merged.length;
        setShipments(merged);
        const dates = merged
          .map((s) => s.date)
          .filter(Boolean)
          .sort((a, b) => parseDDMMYYYY(a) - parseDDMMYYYY(b));
        if (dates.length > 0) {
          setBillingPeriodFrom(dates[0]);
          setBillingPeriodTo(dates[dates.length - 1]);
        }
      } else {
        setShipments(nextShipments);
        if (nextFrom) setBillingPeriodFrom(nextFrom);
        if (nextTo) setBillingPeriodTo(nextTo);
      }
      setShipmentPage(1);
    }
    setExcelImportState(null);
    Alert.alert(
      'Consignments Loaded',
      `Filled ${nextShipments?.length || 0} row(s) (${totalCount} total in invoice). Review GST & tap Preview Invoice.`
    );
  };

  const handleAddShipment = () => {
    setShipments((prev) => {
      const next = [
        ...prev,
        createEmptyShipment(invoiceDate || todayStr, prev.length),
      ];
      setShipmentPage(Math.max(1, Math.ceil(next.length / 20)));
      return next;
    });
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
        fuelChargeEnabled,
        fuelChargeType,
        fuelChargeRate: fuelChargeType === 'PERCENT' ? Number(fuelChargeInput) || 0 : 0,
        fuelCharges: fuelChargeType === 'AMOUNT' ? Number(fuelChargeInput) || 0 : 0,
      }),
    [shipments, taxMode, cgstRate, sgstRate, igstRate, fuelChargeEnabled, fuelChargeType, fuelChargeInput]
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
    if (
      fuelChargeEnabled &&
      fuelChargeInput.trim() !== '' &&
      (!Number.isFinite(Number(fuelChargeInput)) || Number(fuelChargeInput) < 0)
    ) {
      nextErrors.fuelChargeInput = 'Enter a valid fuel charge >= 0.';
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
      fuelChargeEnabled: Boolean(fuelChargeEnabled && totals.fuelCharges > 0),
      fuelChargeType,
      fuelChargeRate: fuelChargeEnabled && fuelChargeType === 'PERCENT' ? Number(fuelChargeInput) || 0 : 0,
      fuelCharges: totals.fuelCharges || 0,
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
        targetStatus === 'DRAFT'
          ? `Invoice ${saved.invoiceNumber} has been saved as draft.`
          : `Invoice ${saved.invoiceNumber} saved and automatically added to Client Ledger.`,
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
    const selectedCustomerObj = customers.find((c) => c.id === customerId);
    const defaultRecipient = selectedCustomerObj?.email || '';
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
          <AppButton
            title="Finalize & Email PDF"
            icon="email-fast-outline"
            variant="success"
            onPress={() => setEmailModalVisible(true)}
            disabled={submitting}
          />
        </View>

        <SendInvoiceEmailModal
          visible={emailModalVisible}
          invoice={previewInvoice}
          defaultRecipient={defaultRecipient}
          confirmLabel="Finalize & Email PDF"
          onClose={() => {
            setEmailModalVisible(false);
            if (savedForEmail) {
              navigation.replace('InvoiceDetails', { invoiceId: savedForEmail.id });
            }
          }}
          onSend={async (emailPayload) => {
            const payload = buildPayload('FINALIZED');
            let targetInvoice = savedForEmail;
            if (!targetInvoice) {
              targetInvoice =
                isEditingDraft && editInvoice?.id
                  ? await updateInvoice(editInvoice.id, payload)
                  : await createInvoice(payload);
              setSavedForEmail(targetInvoice);
              bumpDataVersion();
            }
            const res = await sendInvoiceEmail(targetInvoice, emailPayload);
            setEmailModalVisible(false);
            bumpDataVersion();
            const finalInv = res?.invoice || targetInvoice;
            Alert.alert(
              'Invoice Finalized & Emailed',
              `Invoice ${finalInv.invoiceNumber} has been saved and emailed to ${emailPayload.to}.`,
              [
                {
                  text: 'View Invoice',
                  onPress: () =>
                    navigation.replace('InvoiceDetails', { invoiceId: finalInv.id }),
                },
              ]
            );
          }}
        />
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
              <Text style={styles.bulkTitle}>Bulk Upload Client Consignments</Text>
              <Text style={styles.bulkSub}>
                Have 100+ consignments? Upload this client&apos;s Excel sheet (Date, Docket No, Weight, Destination, Mode, Remarks, Amount) to fill all rows at once.
              </Text>
            </View>
            <AppButton
              title="Upload Sheet"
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
              Shipment Details ({shipments.length}) • {formatINR(totals.freightAmount)}
            </Text>
          </View>
          <AppButton
            title="Add Row"
            icon="plus"
            size="sm"
            onPress={handleAddShipment}
          />
        </View>

        {shipments.length > 20 ? (
          <View style={styles.pagerBar}>
            <Pressable
              disabled={shipmentPage <= 1}
              onPress={() => setShipmentPage((p) => Math.max(1, p - 1))}
              style={[styles.pagerBtn, shipmentPage <= 1 && styles.pagerBtnDisabled]}
            >
              <Text style={styles.pagerBtnText}>‹ Prev</Text>
            </Pressable>
            <Text style={styles.pagerInfo}>
              Showing {Math.min(shipments.length, (shipmentPage - 1) * 20 + 1)}–
              {Math.min(shipments.length, shipmentPage * 20)} of {shipments.length}
            </Text>
            <Pressable
              disabled={shipmentPage >= Math.ceil(shipments.length / 20)}
              onPress={() =>
                setShipmentPage((p) =>
                  Math.min(Math.ceil(shipments.length / 20), p + 1)
                )
              }
              style={[
                styles.pagerBtn,
                shipmentPage >= Math.ceil(shipments.length / 20) &&
                  styles.pagerBtnDisabled,
              ]}
            >
              <Text style={styles.pagerBtnText}>Next ›</Text>
            </Pressable>
          </View>
        ) : null}

        {shipments
          .slice(
            shipments.length > 20 ? (shipmentPage - 1) * 20 : 0,
            shipments.length > 20 ? shipmentPage * 20 : shipments.length
          )
          .map((shipment, localIdx) => {
            const idx = (shipments.length > 20 ? (shipmentPage - 1) * 20 : 0) + localIdx;
            return (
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
            );
          })}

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

          <View style={styles.fuelCard}>
            <View style={styles.fuelHeaderRow}>
              <View style={{ flex: 1, paddingRight: spacing.sm }}>
                <Text style={styles.fuelTitle}>Add Fuel Charges (Optional)</Text>
                <Text style={styles.fuelSub}>
                  Keep off for invoices without fuel surcharge.
                </Text>
              </View>
              <Switch
                value={fuelChargeEnabled}
                onValueChange={setFuelChargeEnabled}
                trackColor={{ false: '#CBD5E1', true: colors.primary }}
                thumbColor={colors.surface}
              />
            </View>

            {fuelChargeEnabled ? (
              <View style={styles.fuelControls}>
                <View style={styles.fuelModeRow}>
                  <Pressable
                    onPress={() => setFuelChargeType('AMOUNT')}
                    style={[
                      styles.fuelModeBtn,
                      fuelChargeType === 'AMOUNT' && styles.fuelModeBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.fuelModeText,
                        fuelChargeType === 'AMOUNT' && styles.fuelModeTextActive,
                      ]}
                    >
                      Flat Amount (₹)
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setFuelChargeType('PERCENT')}
                    style={[
                      styles.fuelModeBtn,
                      fuelChargeType === 'PERCENT' && styles.fuelModeBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.fuelModeText,
                        fuelChargeType === 'PERCENT' && styles.fuelModeTextActive,
                      ]}
                    >
                      % of Freight
                    </Text>
                  </Pressable>
                </View>
                <AppInput
                  label={
                    fuelChargeType === 'PERCENT' ? 'Fuel Charge (%)' : 'Fuel Amount (₹)'
                  }
                  value={fuelChargeInput}
                  onChangeText={setFuelChargeInput}
                  placeholder={fuelChargeType === 'PERCENT' ? 'e.g. 10' : 'e.g. 250'}
                  keyboardType="decimal-pad"
                  error={errors.fuelChargeInput}
                />
              </View>
            ) : null}
          </View>

          <View style={styles.calcBox}>
            {totals.fuelCharges > 0 ? (
              <>
                <View style={styles.calcRow}>
                  <Text style={styles.calcLabel}>Shipment Freight</Text>
                  <Text style={styles.calcVal}>{formatINR(totals.freightAmount)}</Text>
                </View>
                <View style={styles.calcRow}>
                  <Text style={styles.calcLabel}>
                    Add Fuel Charges
                    {totals.fuelChargeType === 'PERCENT' && totals.fuelChargeRate > 0
                      ? ` (${totals.fuelChargeRate}%)`
                      : ''}
                  </Text>
                  <Text style={styles.calcVal}>{formatINR(totals.fuelCharges)}</Text>
                </View>
              </>
            ) : null}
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

      {excelImportState ? (
        <BulkExcelImportModal
          parsed={excelImportState.parsed}
          fileName={excelImportState.fileName}
          customers={customers}
          initialCustomerId={customerId}
          onClose={() => setExcelImportState(null)}
          onFillCurrentInvoice={handleApplyExcelToForm}
        />
      ) : null}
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
  fuelCard: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  fuelHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fuelTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  fuelSub: {
    fontSize: 11,
    color: colors.secondaryText,
    marginTop: 2,
  },
  fuelControls: {
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  fuelModeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  fuelModeBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  fuelModeBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  fuelModeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  fuelModeTextActive: {
    color: colors.surface,
  },
  pagerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    marginBottom: spacing.sm,
  },
  pagerBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
  },
  pagerBtnDisabled: {
    opacity: 0.4,
  },
  pagerBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  pagerInfo: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryText,
  },
});
