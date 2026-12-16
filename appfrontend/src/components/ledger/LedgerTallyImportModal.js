import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatDateDDMMYYYY } from '../../utils/date';
import { computeTaxableFromGross } from '../../utils/excelImport';
import { calculateInvoiceTotals, formatINR } from '../../utils/money';
import { AppButton } from '../common/AppButton';
import { SelectModalField } from '../forms/SelectModalField';

const AMOUNT_MODE_OPTIONS = [
  {
    label: 'Debit includes GST (Gross Total)',
    value: 'GROSS',
    subtitle: 'Auto back-calculates Taxable + GST',
  },
  {
    label: 'Debit is Pre-GST Taxable (+ Add GST)',
    value: 'TAXABLE',
    subtitle: 'Adds GST on top of Debit amount',
  },
];

export function LedgerTallyImportModal({
  parsed,
  fileName,
  accounts = [],
  customers = [],
  initialCustomerId = '',
  defaultTaxConfig = {},
  busy = false,
  onClose,
  onImportToLedger,
}) {
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    initialCustomerId || accounts[0]?.customerId || customers[0]?.id || ''
  );
  const [amountMode, setAmountMode] = useState('GROSS');
  const [importReceipts, setImportReceipts] = useState(true);
  const [importMissingDebits, setImportMissingDebits] = useState(true);
  const [importError, setImportError] = useState('');

  const selectedCustomer = useMemo(() => {
    const fromCust = customers.find((c) => c.id === selectedCustomerId);
    if (fromCust) return fromCust;
    const fromAcc = accounts.find((a) => a.customerId === selectedCustomerId);
    if (!fromAcc) return null;
    return {
      id: fromAcc.customerId,
      companyName: fromAcc.customerName,
      gstin: fromAcc.gstin || '',
      billingAddress: '',
      placeOfSupply: fromAcc.placeOfSupply || '',
    };
  }, [customers, accounts, selectedCustomerId]);

  const effectiveTaxConfig = useMemo(() => {
    if (!selectedCustomer) return defaultTaxConfig;
    const stateCode =
      selectedCustomer.stateCode ||
      (selectedCustomer.gstin ? selectedCustomer.gstin.slice(0, 2) : '18');
    return {
      ...defaultTaxConfig,
      taxMode: stateCode && stateCode !== '18' ? 'IGST' : 'CGST_SGST',
    };
  }, [selectedCustomer, defaultTaxConfig]);

  const existingEntries = useMemo(() => {
    const acc = accounts.find((a) => a.customerId === selectedCustomerId);
    const vouchers = new Set();
    const receipts = new Set();
    for (const e of acc?.entries || []) {
      if (e.entryType === 'BILL' && e.reference) {
        vouchers.add(String(e.reference).trim().toUpperCase());
      } else if (e.entryType === 'PAYMENT') {
        receipts.add(
          `${String(e.reference || '').trim().toUpperCase()}|${e.date}|${Number(e.credit || 0).toFixed(2)}`
        );
      }
    }
    return { vouchers, receipts };
  }, [accounts, selectedCustomerId]);

  if (!parsed) return null;

  const salesRows = parsed.salesInvoices || [];
  const receiptRows = parsed.receipts || [];

  const annotatedSales = salesRows.map((r) => {
    const vch = String(r.voucherNo || '').trim().toUpperCase();
    return {
      ...r,
      alreadyExists: Boolean(vch && existingEntries.vouchers.has(vch)),
    };
  });

  const annotatedReceipts = receiptRows.map((r) => {
    const key = `${String(r.reference || '').trim().toUpperCase()}|${r.date}|${Number(r.amount || 0).toFixed(2)}`;
    return {
      ...r,
      alreadyExists: existingEntries.receipts.has(key),
    };
  });

  const customerOptions = accounts.map((a) => ({
    label: a.customerName,
    value: a.customerId,
    subtitle: `Due: ${formatINR(a.balance)} • Billed: ${formatINR(a.totalBilled)}`,
  }));

  const computeRowAmounts = (rawAmount) => {
    const preTaxStr =
      amountMode === 'GROSS'
        ? computeTaxableFromGross(rawAmount, effectiveTaxConfig)
        : Number(rawAmount).toFixed(2);
    const totals = calculateInvoiceTotals(
      [{ amount: preTaxStr }],
      effectiveTaxConfig
    );
    return { preTaxStr, totals };
  };

  const handleConfirm = () => {
    setImportError('');
    if (!selectedCustomer) {
      setImportError('Please select a Client / Party first.');
      return;
    }

    const salesToCreate = importMissingDebits
      ? annotatedSales.filter((r) => !r.alreadyExists)
      : [];
    const receiptsToCreate = importReceipts
      ? annotatedReceipts.filter((r) => !r.alreadyExists)
      : [];

    if (salesToCreate.length === 0 && receiptsToCreate.length === 0) {
      setImportError(
        'Nothing new to import (all rows are either toggled off or already in this party ledger).'
      );
      return;
    }

    const invoicesPayload = salesToCreate.map((row, idx) => {
      const { preTaxStr, totals } = computeRowAmounts(row.amount);
      const rowDate = row.date || formatDateDDMMYYYY(new Date());
      return {
        invoiceNumber:
          row.voucherNo || `LDG/${Date.now().toString().slice(-4)}-${idx + 1}`,
        invoiceDate: rowDate,
        billingPeriodFrom: rowDate,
        billingPeriodTo: rowDate,
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.companyName,
        customerGstin: selectedCustomer.gstin || '',
        customerAddress: selectedCustomer.billingAddress || '—',
        placeOfSupply: selectedCustomer.placeOfSupply || 'GUWAHATI',
        hsnSac: defaultTaxConfig.defaultHsnSac || '996812',
        status: 'FINALIZED',
        paymentStatus: 'UNPAID',
        paidAt: null,
        taxConfig: {
          taxMode: effectiveTaxConfig.taxMode || 'CGST_SGST',
          cgstRate: Number(effectiveTaxConfig.cgstRate ?? 9),
          sgstRate: Number(effectiveTaxConfig.sgstRate ?? 9),
          igstRate: Number(effectiveTaxConfig.igstRate ?? 18),
        },
        shipments: [
          {
            id: `shp-ldg-${Date.now()}-${idx}`,
            serialNumber: 1,
            date: rowDate,
            docketNumber: row.voucherNo || `VCH-${idx + 1}`,
            weight: '1.00',
            destination: String(row.subLabel || row.particulars || 'CONSOLIDATED')
              .trim()
              .toUpperCase(),
            mode: 'SURFACE',
            remarks: 'NON DOX',
            amount: preTaxStr,
          },
        ],
        ...totals,
      };
    });

    const paymentsPayload = receiptsToCreate.map((r) => ({
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.companyName,
      date: r.date || formatDateDDMMYYYY(new Date()),
      amount: r.amount,
      mode: r.modeHint || 'BANK TRANSFER',
      reference: r.reference || '',
      note: r.particulars || 'Imported from Tally Excel',
    }));

    onImportToLedger({
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.companyName,
      invoices: invoicesPayload,
      receipts: paymentsPayload,
    });
  };

  return (
    <Modal
      visible={Boolean(parsed)}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!busy) onClose?.();
      }}
    >
      <View style={styles.backdrop}>
        <View style={[styles.card, shadows.card]}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>CLIENT LEDGER • TALLY IMPORT</Text>
              <Text style={styles.title} numberOfLines={1}>
                {fileName || 'Tally Sheet'}
              </Text>
            </View>
            <Pressable onPress={() => !busy && onClose?.()}>
              <MaterialCommunityIcons name="close" size={22} color={colors.surface} />
            </Pressable>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {importError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{importError}</Text>
              </View>
            ) : null}

            <SelectModalField
              label="Target Client / Party Ledger"
              required
              searchable
              value={selectedCustomerId}
              options={customerOptions}
              onSelect={setSelectedCustomerId}
            />

            <SelectModalField
              label="Debit Column GST Treatment"
              value={amountMode}
              options={AMOUNT_MODE_OPTIONS}
              onSelect={setAmountMode}
            />

            {annotatedReceipts.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.switchRow}>
                  <Text style={[styles.sectionHeading, { color: colors.success }]}>
                    Payment Receipts ({annotatedReceipts.length})
                  </Text>
                  <View style={styles.switchWrap}>
                    <Text style={styles.switchLabel}>Post New</Text>
                    <Switch
                      value={importReceipts}
                      onValueChange={setImportReceipts}
                      trackColor={{ true: colors.success }}
                    />
                  </View>
                </View>
                {annotatedReceipts.map((r, idx) => (
                  <View
                    key={`${r.reference}-${idx}`}
                    style={[styles.rowCard, styles.receiptCard]}
                  >
                    <View style={styles.rowTop}>
                      <Text style={styles.rowRef}>{r.reference || 'RECEIPT'}</Text>
                      <Text style={styles.rowDate}>
                        {r.date} {r.alreadyExists ? '• EXISTS' : '• NEW'}
                      </Text>
                    </View>
                    <View style={styles.rowBottom}>
                      <Text style={styles.rowDesc}>{r.particulars}</Text>
                      <Text style={[styles.rowAmt, { color: colors.success }]}>
                        {formatINR(r.amount)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}

            {annotatedSales.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.switchRow}>
                  <Text style={styles.sectionHeading}>
                    Sales / Debit Rows ({annotatedSales.length})
                  </Text>
                  <View style={styles.switchWrap}>
                    <Text style={styles.switchLabel}>Add Missing</Text>
                    <Switch
                      value={importMissingDebits}
                      onValueChange={setImportMissingDebits}
                      trackColor={{ true: colors.primary }}
                    />
                  </View>
                </View>
                {annotatedSales.map((r, idx) => {
                  const { totals } = computeRowAmounts(r.amount);
                  return (
                    <View key={`${r.voucherNo}-${idx}`} style={styles.rowCard}>
                      <View style={styles.rowTop}>
                        <Text style={styles.rowRef}>{r.voucherNo || '—'}</Text>
                        <Text style={styles.rowDate}>
                          {r.date} {r.alreadyExists ? '• IN LEDGER' : '• NEW'}
                        </Text>
                      </View>
                      <View style={styles.rowBottom}>
                        <Text style={styles.rowDesc}>{r.particulars}</Text>
                        <Text style={styles.rowAmt}>{formatINR(totals.grandTotal)}</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <AppButton
              title="Post to Client Ledger"
              icon="database-import-outline"
              variant="success"
              onPress={handleConfirm}
              loading={busy}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  card: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: '#CBD5E1',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.surface,
    marginTop: 2,
  },
  body: {
    padding: spacing.lg,
  },
  errorBox: {
    backgroundColor: colors.brandRedSoft,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.brandRed,
  },
  section: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  switchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  switchLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  rowCard: {
    backgroundColor: colors.background,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginBottom: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  receiptCard: {
    backgroundColor: colors.successSoft,
    borderColor: '#BBF7D0',
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowRef: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  rowDate: {
    fontSize: 11,
    color: colors.secondaryText,
  },
  rowDesc: {
    flex: 1,
    fontSize: 12,
    color: colors.text,
    marginVertical: 3,
  },
  rowBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowAmt: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  footer: {
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
});
