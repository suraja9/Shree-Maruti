import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing } from '../../theme/tokens';
import { formatINR } from '../../utils/money';

// The invoice document is wider than a phone, so its totals are off-screen; repeat them above it.
export function InvoiceTotalSummary({ invoice }) {
  return (
    <View style={styles.summary}>
      <Text style={styles.label}>Invoice Total</Text>
      <Text style={styles.total}>{formatINR(invoice.grandTotal)}</Text>
      <Text style={styles.meta}>
        Taxable {formatINR(invoice.taxableValue)} • GST {formatINR(invoice.totalTaxAmount)} •{' '}
        {invoice.shipments?.length || invoice.shipmentCount || 0} shipments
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
    fontSize: 12,
    fontWeight: '600',
    color: '#C7D6F0',
  },
  total: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    marginVertical: 2,
  },
  meta: {
    fontSize: 12,
    color: '#C7D6F0',
  },
});
