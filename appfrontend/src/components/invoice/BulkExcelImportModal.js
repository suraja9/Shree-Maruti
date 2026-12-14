import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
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
import { formatDateDDMMYYYY, parseDDMMYYYY } from '../../utils/date';
import { computeTaxableFromGross } from '../../utils/excelImport';
import { calculateInvoiceTotals, formatINR } from '../../utils/money';
import { AppButton } from '../common/AppButton';
import { SelectModalField } from '../forms/SelectModalField';

const AMOUNT_MODE_OPTIONS = [
  {
    label: 'Debit is Grand Total (incl. GST)',
    value: 'GROSS',
    subtitle: 'Auto back-calculates Taxable + GST',
  },
  {
    label: 'Debit is Taxable Value (+ Add GST)',
    value: 'TAXABLE',
    subtitle: 'Adds GST on top of Debit amount',
  },
];

export function BulkExcelImportModal({
  parsed,
  fileName,
  customers = [],
  initialCustomerId = '',
  taxConfig,
  busy = false,
  onClose,
  onFillCurrentInvoice,
  onBulkCreateInvoices,
}) {
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    initialCustomerId || customers[0]?.id || ''
  );
  const [amountMode, setAmountMode] = useState('GROSS');
  const [includeReceipts, setIncludeReceipts] = useState(true);
  const [importError, setImportError] = useState('');

  if (!parsed) return null;

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId) || null;
  const effectiveTaxConfig = selectedCustomer
    ? {
        ...taxConfig,
        taxMode:
          (selectedCustomer.stateCode ||
            (selectedCustomer.gstin ? selectedCustomer.gstin.slice(0, 2) : '18')) !==
          '18'
            ? 'IGST'
            : 'CGST_SGST',
      }
    : taxConfig;

  const salesRows = parsed.salesInvoices || [];
  const receiptRows = parsed.receipts || [];
  const shipmentRows = parsed.shipments || [];

  const customerOptions = customers.map((c) => ({
    label: c.companyName,
    value: c.id,
    subtitle: `${c.gstin || 'No GSTIN'} • ${c.placeOfSupply}`,
  }));

  const computeRowAmounts = (rawAmount) => {
    const preTaxStr =
      amountMode === 'GROSS'
        ? computeTaxableFromGross(rawAmount, effectiveTaxConfig)
        : Number(rawAmount).toFixed(2);
    const totals = calculateInvoiceTotals([{ amount: preTaxStr }], effectiveTaxConfig);
    return { preTaxStr, totals };
  };

  const handleFillForm = () => {
    setImportError('');
    if (parsed.format === 'SHIPMENTS') {
      const dates = shipmentRows
        .map((s) => s.date)
        .filter(Boolean)
        .sort((a, b) => parseDDMMYYYY(a) - parseDDMMYYYY(b));
      onFillCurrentInvoice({
        customerId: selectedCustomerId || null,
        shipments: shipmentRows,
        billingPeriodFrom: dates[0] || '',
        billingPeriodTo: dates[dates.length - 1] || '',
      });
      return;
    }

    if (salesRows.length === 0) {
      setImportError('No Sales / Debit rows found to fill into invoice.');
      return;
    }

    const mappedShipments = salesRows.map((row, idx) => {
      const { preTaxStr } = computeRowAmounts(row.amount);
      return {
        id: `shp-xls-${Date.now()}-${idx}`,
        serialNumber: idx + 1,
        date: row.date || formatDateDDMMYYYY(new Date()),
        docketNumber: row.voucherNo || `VCH-${idx + 1}`,
        weight: '1.00',
        destination: String(row.subLabel || row.particulars || 'CONSOLIDATED')
          .trim()
          .toUpperCase(),
        mode: 'SURFACE',
        remarks: 'NON DOX',
        amount: preTaxStr,
      };
    });

    const dates = salesRows
      .map((s) => s.date)
      .filter(Boolean)
      .sort((a, b) => parseDDMMYYYY(a) - parseDDMMYYYY(b));

    onFillCurrentInvoice({
      customerId: selectedCustomerId || null,
      invoiceNumber:
        salesRows.length === 1 && salesRows[0].voucherNo ? salesRows[0].voucherNo : '',
      invoiceDate: salesRows.length === 1 && salesRows[0].date ? salesRows[0].date : '',
      billingPeriodFrom: dates[0] || '',
      billingPeriodTo: dates[dates.length - 1] || '',
      shipments: mappedShipments,
    });
  };

  const handleBulkCreate = () => {
    setImportError('');
    if (!selectedCustomer) {
      setImportError('Please select a Customer / Party before bulk importing.');
      return;
    }
    if (salesRows.length === 0 && (!includeReceipts || receiptRows.length === 0)) {
      setImportError('Nothing to import from this sheet.');
      return;
    }

    const invoicesToCreate = salesRows.map((row, idx) => {
      const { preTaxStr, totals } = computeRowAmounts(row.amount);
      const rowDate = row.date || formatDateDDMMYYYY(new Date());
      return {
        invoiceNumber:
          row.voucherNo || `IMP/${Date.now().toString().slice(-4)}-${idx + 1}`,
        invoiceDate: rowDate,
        billingPeriodFrom: rowDate,
        billingPeriodTo: rowDate,
        customerId: selectedCustomer.id,
        customerName: selectedCustomer.companyName,
        customerGstin: selectedCustomer.gstin || '',
        customerAddress: selectedCustomer.billingAddress || '',
        placeOfSupply: selectedCustomer.placeOfSupply || '',
        hsnSac: '996812',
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
            id: `shp-bulk-${Date.now()}-${idx}`,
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

    const receiptsToCreate =
      includeReceipts && receiptRows.length > 0
        ? receiptRows.map((r) => ({
            customerId: selectedCustomer.id,
            customerName: selectedCustomer.companyName,
            date: r.date || formatDateDDMMYYYY(new Date()),
            amount: r.amount,
            mode: r.modeHint || 'BANK TRANSFER',
            reference: r.reference || '',
            note: r.particulars || 'Imported from Excel',
          }))
        : [];

    onBulkCreateInvoices({
      invoices: invoicesToCreate,
      receipts: receiptsToCreate,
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
              <Text style={styles.eyebrow}>EXCEL IMPORT PREVIEW</Text>
              <Text style={styles.title} numberOfLines={1}>
                {fileName || 'Spreadsheet'}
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

            {parsed.format === 'TALLY_VOUCHER' ? (
              <>
                <SelectModalField
                  label="Assign to Customer / Party"
                  required
                  searchable
                  value={selectedCustomerId}
                  options={customerOptions}
                  onSelect={setSelectedCustomerId}
                />

                <SelectModalField
                  label="Debit Amount Treatment"
                  value={amountMode}
                  options={AMOUNT_MODE_OPTIONS}
                  onSelect={setAmountMode}
                />

                {salesRows.length > 0 ? (
                  <View style={styles.section}>
                    <Text style={styles.sectionHeading}>
                      Sales / Invoice Rows ({salesRows.length})
                    </Text>
                    {salesRows.map((r, idx) => {
                      const { totals } = computeRowAmounts(r.amount);
                      return (
                        <View key={`${r.voucherNo}-${idx}`} style={styles.rowCard}>
                          <View style={styles.rowTop}>
                            <Text style={styles.rowRef}>{r.voucherNo || '—'}</Text>
                            <Text style={styles.rowDate}>{r.date}</Text>
                          </View>
                          <Text style={styles.rowDesc}>{r.particulars}</Text>
                          <View style={styles.rowBottom}>
                            <Text style={styles.rowSub}>
                              Taxable: {formatINR(totals.taxableValue)}
                            </Text>
                            <Text style={styles.rowAmt}>
                              Total: {formatINR(totals.grandTotal)}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ) : null}

                {receiptRows.length > 0 ? (
                  <View style={styles.section}>
                    <View style={styles.switchRow}>
                      <Text style={styles.sectionHeading}>
                        Payment Receipts ({receiptRows.length})
                      </Text>
                      <View style={styles.switchWrap}>
                        <Text style={styles.switchLabel}>Add to Ledger</Text>
                        <Switch
                          value={includeReceipts}
                          onValueChange={setIncludeReceipts}
                          trackColor={{ true: colors.success }}
                        />
                      </View>
                    </View>
                    {receiptRows.map((r, idx) => (
                      <View
                        key={`${r.reference}-${idx}`}
                        style={[styles.rowCard, styles.receiptCard]}
                      >
                        <View style={styles.rowTop}>
                          <Text style={styles.rowRef}>{r.reference || 'RECEIPT'}</Text>
                          <Text style={styles.rowDate}>{r.date}</Text>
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
              </>
            ) : (
              <View style={styles.section}>
                <Text style={styles.sectionHeading}>
                  Shipment Rows Detected ({shipmentRows.length})
                </Text>
                {shipmentRows.map((s) => (
                  <View key={s.id} style={styles.rowCard}>
                    <View style={styles.rowTop}>
                      <Text style={styles.rowRef}>{s.docketNumber}</Text>
                      <Text style={styles.rowDate}>{s.date}</Text>
                    </View>
                    <View style={styles.rowBottom}>
                      <Text style={styles.rowSub}>
                        {s.destination} • {s.mode} • {s.weight} kg
                      </Text>
                      <Text style={styles.rowAmt}>{formatINR(s.amount)}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          <View style={styles.footer}>
            <AppButton
              title="Fill Current Form"
              variant="outline"
              onPress={handleFillForm}
              disabled={busy}
            />
            {parsed.format === 'TALLY_VOUCHER' ? (
              <AppButton
                title={`Bulk Import (${salesRows.length} Invoice${salesRows.length === 1 ? '' : 's'})`}
                variant="success"
                onPress={handleBulkCreate}
                loading={busy}
              />
            ) : null}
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
    marginBottom: spacing.xs,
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
    fontSize: 12,
    color: colors.text,
    marginVertical: 3,
  },
  rowBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowSub: {
    fontSize: 11,
    color: colors.secondaryText,
  },
  rowAmt: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  footer: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
});
