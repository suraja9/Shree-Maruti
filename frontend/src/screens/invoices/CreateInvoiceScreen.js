import { MaterialCommunityIcons } from '@expo/vector-icons';
import { usePreventRemove } from '@react-navigation/native';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  LayoutAnimation,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppButton } from '../../components/common/AppButton';
import { useToast } from '../../components/common/Toast';
import { AppInput } from '../../components/common/AppInput';
import { DatePickerField } from '../../components/forms/DatePickerField';
import { SelectModalField } from '../../components/forms/SelectModalField';
import { InvoicePreviewDocument } from '../../components/invoice/InvoicePreviewDocument';
import { InvoiceTotalSummary } from '../../components/invoice/InvoiceTotalSummary';
import { ShipmentCard } from '../../components/invoice/ShipmentCard';
import { useApp } from '../../hooks/useApp';
import { listCustomers } from '../../services/customer/customerService';
import {
  createInvoice,
  findBilledDockets,
  getNextInvoiceNumber,
  updateInvoice,
} from '../../services/invoice/invoiceService';
import { colors, radii, shadows, spacing, fonts, motion } from '../../theme/tokens';
import { formatDateDDMMYYYY } from '../../utils/date';
import { calculateInvoiceTotals, formatINR } from '../../utils/money';
import { isPositiveNumber, isValidGstin, stateFromGstin } from '../../utils/validators';
import { Touchable } from '../../components/common/Touchable';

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
  const toast = useToast();
  const editInvoice = route?.params?.editInvoice || null;
  const duplicateFrom = route?.params?.duplicateFrom || null;
  const isEditingDraft = Boolean(editInvoice && editInvoice.status === 'DRAFT');

  const todayStr = formatDateDDMMYYYY(new Date());
  const defaultInvCfg = settings?.invoice || {};
  const companyStateCode = settings?.company?.stateCode || '18';

  const [step, setStep] = useState('FORM'); // 'FORM' | 'PREVIEW'
  const [billedDockets, setBilledDockets] = useState([]);
  const [customers, setCustomers] = useState([]);
  // Shown only: the number is given when the invoice is finalized.
  const [numberPreview, setNumberPreview] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(
    editInvoice?.invoiceDate || todayStr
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

  // Leaving with typed work asks first (Android back, header back). After a save it does not.
  const formKey = JSON.stringify([
    invoiceDate, customerId, customerName, customerGstin, customerAddress, placeOfSupply,
    hsnSac, taxMode, cgstRate, sgstRate, igstRate, shipments,
  ]);
  const [startKey] = useState(formKey);
  const [savedId, setSavedId] = useState(null);
  // On the preview step, back returns to the form instead.
  usePreventRemove((formKey !== startKey || step === 'PREVIEW') && !savedId, ({ data }) => {
    if (step === 'PREVIEW') {
      setStep('FORM');
      return;
    }
    const leave = () => navigation.dispatch(data.action);
    if (Platform.OS === 'web') {
      if (window.confirm('Discard this invoice? What you typed will be lost.')) leave();
      return;
    }
    Alert.alert('Discard this invoice?', 'What you typed will be lost.', [
      { text: 'Keep Editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: leave },
    ]);
  });
  useEffect(() => {
    if (savedId) navigation.replace('InvoiceDetails', { invoiceId: savedId });
  }, [savedId, navigation]);

  const scrollRef = useRef(null);
  const rowY = useRef({});

  const [errors, setErrors] = useState({});
  const [shipmentErrors, setShipmentErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const list = await listCustomers({ includeInactive: false });
        if (mounted) setCustomers(list);
      } catch {
        // handled when user opens customer picker
      }
      const nextNum = await getNextInvoiceNumber();
      if (mounted) setNumberPreview(nextNum);
    })();
    return () => {
      mounted = false;
    };
  }, [dataVersion]);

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
    // A registered customer's place of supply is their GSTIN state, even if a city was saved.
    setPlaceOfSupply((stateFromGstin(cust.gstin) || cust.placeOfSupply || '').toUpperCase());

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

  // A new row repeats the date, mode and remarks of the row above: shipments come in batches.
  const handleAddShipment = () => {
    if (!motion.reduced) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setShipments((prev) => {
      const last = prev[prev.length - 1];
      const row = createEmptyShipment(last?.date || invoiceDate || todayStr, prev.length);
      return [...prev, last ? { ...row, mode: last.mode, remarks: last.remarks } : row];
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
    if (!motion.reduced) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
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

  const validateAll = () => {
    const nextErrors = {};
    if (!invoiceDate.trim()) nextErrors.invoiceDate = 'Invoice date is required.';
    if (!customerName.trim()) nextErrors.customerName = 'Please select or enter a customer.';
    if (!customerAddress.trim()) nextErrors.customerAddress = 'Customer address is required.';
    if (!placeOfSupply.trim()) nextErrors.placeOfSupply = 'Place of supply is required.';
    if (!hsnSac.trim()) nextErrors.hsnSac = 'HSN/SAC code is required.';
    if (customerGstin.trim() && !isValidGstin(customerGstin)) {
      nextErrors.customerGstin = 'Enter a valid 15-character GSTIN.';
    }

    const nextShpErrors = {};
    const docketRow = {};
    shipments.forEach((s, idx) => {
      const rowErr = {};
      const docket = String(s.docketNumber || '').trim().toUpperCase();
      if (!String(s.date || '').trim()) rowErr.date = 'Required';
      if (!docket) rowErr.docketNumber = 'Required';
      else if (docket in docketRow) rowErr.docketNumber = `Same as entry #${docketRow[docket] + 1}`;
      else docketRow[docket] = idx;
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

    // Where the first problem is, so the form can scroll to it; null when all is fine.
    if (Object.keys(nextErrors).length > 0) return 'top';
    const firstRow = Object.keys(nextShpErrors)[0];
    return firstRow === undefined ? null : Number(firstRow);
  };

  const buildPayload = (statusValue) => ({
    invoiceDate: invoiceDate.trim(),
    customerId: customerId || null,
    customerName: customerName.trim(),
    customerGstin: customerGstin.trim().toUpperCase(),
    customerAddress: customerAddress.trim(),
    placeOfSupply: placeOfSupply.trim().toUpperCase(),
    hsnSac: hsnSac.trim(),
    status: statusValue,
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
    const problem = validateAll();
    if (problem !== null) {
      toast('Fix the fields marked in red', 'warning');
      const y = problem === 'top' ? 0 : (rowY.current[problem] || 0) - spacing.md;
      scrollRef.current?.scrollTo({ y: Math.max(0, y), animated: true });
      return;
    }
    setStep('PREVIEW');
    // Warn, not block: a docket already on another invoice is usually billed twice by mistake.
    setBilledDockets([]);
    findBilledDockets(shipments.map((s) => s.docketNumber), editInvoice?.id)
      .then(setBilledDockets)
      .catch(() => {});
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
      toast(
        targetStatus === 'DRAFT'
          ? 'Draft saved. It gets a number when you finalize it.'
          : `Invoice ${saved.invoiceNumber} finalized`
      );
      setSavedId(saved.id);
    } catch (err) {
      Alert.alert('Save Failed', err.message || 'Could not save invoice.');
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'PREVIEW') {
    const previewInvoice = { ...buildPayload('FINALIZED'), invoiceNumber: numberPreview };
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

        {billedDockets.length > 0 ? (
          <View style={styles.billedWarning}>
            <MaterialCommunityIcons name="alert-outline" size={18} color={colors.warning} />
            <Text style={styles.billedWarningText}>
              Already billed:{' '}
              {billedDockets.map((d) => `${d.docketNumber} on ${d.invoiceNumber}`).join(', ')}.
              Go back and remove {billedDockets.length > 1 ? 'them' : 'it'} unless you mean to bill
              again.
            </Text>
          </View>
        ) : null}

        <InvoiceTotalSummary invoice={previewInvoice} />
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
        ref={scrollRef}
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* SECTION A: INVOICE INFORMATION */}
        <View style={[styles.sectionCard, shadows.card]}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionBadge}>SECTION A</Text>
            <Text style={styles.sectionTitle}>Invoice Information</Text>
          </View>

          <View style={styles.twoCol}>
            <View style={styles.col}>
              <AppInput
                label="Invoice No. (on finalize)"
                value={numberPreview}
                placeholder="Given on finalize"
                editable={false}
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
            onChangeText={(val) => {
              setCustomerGstin(val.toUpperCase());
              const state = stateFromGstin(val);
              if (state) setPlaceOfSupply(state.toUpperCase());
            }}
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
                placeholder="ASSAM (18)"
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
            onLayout={(e) => {
              rowY.current[idx] = e.nativeEvent.layout.y;
            }}
          />
        ))}

        <Touchable style={styles.addMoreRowBtn} onPress={handleAddShipment}>
          <MaterialCommunityIcons
            name="plus-circle-outline"
            size={18}
            color={colors.primary}
          />
          <Text style={styles.addMoreText}>Add Another Shipment Entry</Text>
        </Touchable>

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
    fontSize: fonts.caption,
    fontWeight: fonts.bold,
    color: colors.brandRed,
    letterSpacing: 0.6,
  },
  sectionTitle: {
    fontSize: fonts.title,
    fontWeight: fonts.bold,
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
    fontSize: fonts.body,
    fontWeight: fonts.bold,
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
    fontSize: fonts.body,
    color: colors.secondaryText,
  },
  calcVal: {
    fontSize: fonts.body,
    fontWeight: fonts.semibold,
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
    fontSize: fonts.body,
    fontWeight: fonts.bold,
    color: colors.surface,
  },
  calcTotalVal: {
    fontSize: fonts.title,
    fontWeight: fonts.bold,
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
    fontSize: fonts.body,
    fontWeight: fonts.semibold,
    color: colors.primary,
  },
  previewActions: {
    gap: spacing.sm,
  },
  billedWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.warningSoft,
    borderRadius: radii.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  billedWarningText: {
    flex: 1,
    fontSize: fonts.body,
    fontWeight: fonts.semibold,
    color: colors.warning,
  },
});
