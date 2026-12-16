import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatINR } from '../../utils/money';
import { AppButton } from '../common/AppButton';
import { SelectModalField } from '../forms/SelectModalField';

const PREVIEW_LIMIT = 40;

const INSERT_MODE_OPTIONS = [
  {
    label: 'Replace existing shipment rows',
    value: 'REPLACE',
    subtitle: 'Clear current rows and load uploaded consignments',
  },
  {
    label: 'Append to existing shipment rows',
    value: 'APPEND',
    subtitle: 'Keep current rows and add uploaded rows at the end',
  },
];

export function BulkExcelImportModal({
  parsed,
  fileName,
  customers = [],
  initialCustomerId = '',
  onClose,
  onFillCurrentInvoice,
}) {
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    initialCustomerId || ''
  );
  const [insertMode, setInsertMode] = useState('REPLACE');

  if (!parsed) return null;

  const shipmentRows = parsed.shipments || [];
  const visibleRows = shipmentRows.slice(0, PREVIEW_LIMIT);
  const remainingCount = Math.max(0, shipmentRows.length - PREVIEW_LIMIT);

  const customerOptions = [
    { label: 'Keep Current Customer Selection', value: '' },
    ...customers.map((c) => ({
      label: c.companyName,
      value: c.id,
      subtitle: `${c.gstin || 'No GSTIN'} • ${c.placeOfSupply}`,
    })),
  ];

  const handleApply = () => {
    onFillCurrentInvoice({
      customerId: selectedCustomerId || null,
      shipments: shipmentRows,
      billingPeriodFrom: parsed.periodFrom || '',
      billingPeriodTo: parsed.periodTo || '',
      insertMode,
    });
  };

  return (
    <Modal
      visible={Boolean(parsed)}
      transparent
      animationType="slide"
      onRequestClose={() => onClose?.()}
    >
      <View style={styles.backdrop}>
        <View style={[styles.card, shadows.card]}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>CLIENT CONSIGNMENTS PREVIEW</Text>
              <Text style={styles.title} numberOfLines={1}>
                {fileName || 'Consignment Sheet'}
              </Text>
            </View>
            <Pressable onPress={() => onClose?.()}>
              <MaterialCommunityIcons name="close" size={22} color={colors.surface} />
            </Pressable>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            <View style={styles.summaryGrid}>
              <View style={[styles.summaryBox, { backgroundColor: colors.primarySoft }]}>
                <Text style={styles.summaryLabel}>CONSIGNMENTS</Text>
                <Text style={[styles.summaryVal, { color: colors.primary }]}>
                  {shipmentRows.length}
                </Text>
              </View>
              <View style={[styles.summaryBox, { backgroundColor: colors.successSoft }]}>
                <Text style={styles.summaryLabel}>TOTAL FREIGHT</Text>
                <Text style={[styles.summaryVal, { color: colors.success }]}>
                  {formatINR(parsed.totalFreight || 0)}
                </Text>
              </View>
            </View>

            {parsed.periodFrom && parsed.periodTo ? (
              <View style={styles.periodPill}>
                <MaterialCommunityIcons
                  name="calendar-range"
                  size={15}
                  color={colors.primary}
                />
                <Text style={styles.periodText}>
                  Detected Period: {parsed.periodFrom} to {parsed.periodTo}
                </Text>
              </View>
            ) : null}

            <SelectModalField
              label="Client / Party for This Invoice"
              searchable
              value={selectedCustomerId}
              options={customerOptions}
              onSelect={setSelectedCustomerId}
            />

            <SelectModalField
              label="How to Load Consignments"
              value={insertMode}
              options={INSERT_MODE_OPTIONS}
              onSelect={setInsertMode}
            />

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>
                Preview ({visibleRows.length} of {shipmentRows.length})
              </Text>
              {visibleRows.map((s) => (
                <View key={s.id} style={styles.rowCard}>
                  <View style={styles.rowTop}>
                    <Text style={styles.rowRef}>
                      #{s.serialNumber} • {s.docketNumber}
                    </Text>
                    <Text style={styles.rowDate}>{s.date}</Text>
                  </View>
                  <View style={styles.rowBottom}>
                    <Text style={styles.rowSub}>
                      {s.destination} • {s.mode} • {s.remarks} • {s.weight} kg
                    </Text>
                    <Text style={styles.rowAmt}>{formatINR(s.amount)}</Text>
                  </View>
                </View>
              ))}
              {remainingCount > 0 ? (
                <Text style={styles.moreNote}>
                  + {remainingCount} more consignments ready. All {shipmentRows.length} rows will be loaded into the invoice.
                </Text>
              ) : null}
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <AppButton
              title={`Load ${shipmentRows.length} Consignment${shipmentRows.length === 1 ? '' : 's'} into Invoice`}
              icon="playlist-check"
              onPress={handleApply}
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
  summaryGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  summaryBox: {
    flex: 1,
    borderRadius: radii.sm,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.secondaryText,
  },
  summaryVal: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 3,
  },
  periodPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.background,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  periodText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  section: {
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  sectionHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: spacing.xs,
  },
  rowCard: {
    backgroundColor: colors.background,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginBottom: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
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
  rowBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowSub: {
    flex: 1,
    fontSize: 11,
    color: colors.secondaryText,
  },
  rowAmt: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
  },
  moreNote: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
    textAlign: 'center',
    paddingVertical: spacing.sm,
  },
  footer: {
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
});
