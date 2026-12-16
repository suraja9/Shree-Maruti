import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatINR } from '../../utils/money';
import { StatusBadge } from '../common/StatusBadge';

export function InvoiceListItem({
  invoice,
  onPress,
  showTaxable = false,
  actions,
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        shadows.card,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.leftTop}>
          <Text style={styles.invoiceNumber}>{invoice.invoiceNumber}</Text>
          <Text style={styles.dateText}>{invoice.invoiceDate}</Text>
        </View>
        <View style={styles.badgesWrap}>
          {invoice.status !== 'CANCELLED' ? (
            <StatusBadge status={invoice.paymentStatus || 'UNPAID'} />
          ) : null}
          <StatusBadge status={invoice.status} />
        </View>
      </View>

      <Text style={styles.customerName} numberOfLines={1}>
        {invoice.customerName}
      </Text>

      {invoice.billingPeriodFrom || invoice.billingPeriodTo ? (
        <Text style={styles.periodText}>
          Billing Period:{' '}
          {invoice.billingPeriodFrom && invoice.billingPeriodTo
            ? `${invoice.billingPeriodFrom} – ${invoice.billingPeriodTo}`
            : invoice.billingPeriodFrom || invoice.billingPeriodTo}
        </Text>
      ) : null}

      <View style={styles.bottomRow}>
        <View>
          {showTaxable ? (
            <Text style={styles.taxableText}>
              Taxable: {formatINR(invoice.taxableValue)}
            </Text>
          ) : (
            <Text style={styles.taxableText}>
              {invoice.shipmentCount || invoice.shipments?.length || 0} shipments
            </Text>
          )}
        </View>
        <View style={styles.amountWrap}>
          <Text style={styles.amountText}>{formatINR(invoice.grandTotal)}</Text>
          <MaterialCommunityIcons
            name="chevron-right"
            size={18}
            color={colors.secondaryText}
          />
        </View>
      </View>

      {actions ? <View style={styles.actionsRow}>{actions}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 6,
  },
  leftTop: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: spacing.sm,
  },
  badgesWrap: {
    flexDirection: 'row',
    flexShrink: 0,
    alignItems: 'center',
    gap: 6,
  },
  invoiceNumber: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primary,
  },
  dateText: {
    fontSize: 12,
    color: colors.secondaryText,
  },
  customerName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  periodText: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.primary,
    marginBottom: 8,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  taxableText: {
    fontSize: 12,
    color: colors.secondaryText,
  },
  amountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  amountText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
