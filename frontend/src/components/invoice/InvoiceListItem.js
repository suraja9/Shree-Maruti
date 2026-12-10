import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, shadows, spacing, fonts } from '../../theme/tokens';
import { formatINR } from '../../utils/money';
import { StatusBadge } from '../common/StatusBadge';
import { Touchable } from '../common/Touchable';

export function InvoiceListItem({
  invoice,
  onPress,
  showTaxable = false,
  actions,
}) {
  const count = invoice.shipmentCount || invoice.shipments?.length || 0;
  return (
    <Touchable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        shadows.card,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.leftTop}>
          <Text style={styles.invoiceNumber}>{invoice.invoiceNumber || 'Draft'}</Text>
          <Text style={styles.dateText}>{invoice.invoiceDate}</Text>
        </View>
        <View style={styles.badges}>
          {invoice.paidAt ? <StatusBadge status="PAID" /> : null}
          <StatusBadge status={invoice.status} />
        </View>
      </View>

      <Text style={styles.customerName} numberOfLines={1}>
        {invoice.customerName}
      </Text>

      <View style={styles.bottomRow}>
        <View>
          {showTaxable ? (
            <Text style={styles.taxableText}>
              Taxable: {formatINR(invoice.taxableValue)}
            </Text>
          ) : (
            <Text style={styles.taxableText}>
              {count} {count === 1 ? 'shipment' : 'shipments'}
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
    </Touchable>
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
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  leftTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  badges: {
    flexDirection: 'row',
    gap: 4,
  },
  invoiceNumber: {
    fontSize: fonts.title,
    fontWeight: fonts.bold,
    color: colors.primary,
  },
  dateText: {
    fontSize: fonts.small,
    color: colors.secondaryText,
  },
  customerName: {
    fontSize: fonts.body,
    fontWeight: fonts.semibold,
    color: colors.text,
    marginBottom: 8,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  taxableText: {
    fontSize: fonts.small,
    color: colors.secondaryText,
  },
  amountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  amountText: {
    fontSize: fonts.title,
    fontWeight: fonts.bold,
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
