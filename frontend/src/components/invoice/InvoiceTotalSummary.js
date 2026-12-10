import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, fonts } from '../../theme/tokens';
import { formatINR } from '../../utils/money';

// The invoice document is wider than a phone, so its totals are off-screen; repeat them above it.
export function InvoiceTotalSummary({ invoice }) {
  const count = invoice.shipments?.length || invoice.shipmentCount || 0;
  return (
    <View style={styles.summary}>
      <Text style={styles.label}>Invoice Total</Text>
      <Text style={styles.total}>{formatINR(invoice.grandTotal)}</Text>
      <Text style={styles.meta}>
        Taxable {formatINR(invoice.taxableValue)} • GST {formatINR(invoice.totalTaxAmount)} •{' '}
        {count} {count === 1 ? 'shipment' : 'shipments'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  label: {
    fontSize: fonts.small,
    fontWeight: fonts.semibold,
    color: '#C7D6F0',
  },
  total: {
    fontSize: fonts.display,
    fontWeight: fonts.bold,
    color: '#FFFFFF',
    marginVertical: 2,
  },
  meta: {
    fontSize: fonts.small,
    color: '#C7D6F0',
  },
});
