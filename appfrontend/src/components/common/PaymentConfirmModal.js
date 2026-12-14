import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, shadows, spacing } from '../../theme/tokens';
import { formatINR } from '../../utils/money';
import { AppButton } from './AppButton';

export function PaymentConfirmModal({
  invoice,
  busy = false,
  onCancel,
  onConfirm,
}) {
  if (!invoice) return null;

  const markingPaid = invoice.paymentStatus !== 'PAID';

  return (
    <Modal
      visible={Boolean(invoice)}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onCancel?.();
      }}
    >
      <Pressable
        style={styles.backdrop}
        onPress={() => {
          if (!busy) onCancel?.();
        }}
      >
        <Pressable style={[styles.card, shadows.card]} onPress={() => {}}>
          <View
            style={[
              styles.iconCircle,
              {
                backgroundColor: markingPaid
                  ? colors.successSoft
                  : colors.brandRedSoft,
              },
            ]}
          >
            <MaterialCommunityIcons
              name={markingPaid ? 'check-decagram-outline' : 'clock-alert-outline'}
              size={28}
              color={markingPaid ? colors.success : colors.brandRed}
            />
          </View>

          <Text style={styles.title}>
            {markingPaid ? 'Mark Invoice as Paid?' : 'Mark Invoice as Not Paid?'}
          </Text>
          <Text style={styles.subtitle}>
            {markingPaid
              ? 'Please confirm that full payment has been received for this invoice.'
              : 'This invoice will be moved back to pending payment status.'}
          </Text>

          <View style={styles.summaryBox}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Invoice No</Text>
              <Text style={styles.summaryVal}>{invoice.invoiceNumber}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Customer</Text>
              <Text style={[styles.summaryVal, styles.customerVal]} numberOfLines={2}>
                {invoice.customerName}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Invoice Date</Text>
              <Text style={styles.summaryVal}>{invoice.invoiceDate}</Text>
            </View>
            <View style={[styles.summaryRow, styles.totalRow]}>
              <Text style={styles.totalLabel}>Invoice Total</Text>
              <Text style={styles.totalVal}>{formatINR(invoice.grandTotal)}</Text>
            </View>
          </View>

          {invoice.status === 'DRAFT' ? (
            <View style={styles.draftNotice}>
              <MaterialCommunityIcons
                name="information-outline"
                size={15}
                color={colors.warning}
              />
              <Text style={styles.draftNoticeText}>
                Note: This invoice is currently saved as a Draft.
              </Text>
            </View>
          ) : null}

          <View style={styles.actionsRow}>
            <AppButton
              title="Cancel"
              variant="outline"
              onPress={onCancel}
              disabled={busy}
              style={styles.actionBtn}
            />
            <AppButton
              title={markingPaid ? 'Yes, Mark Paid' : 'Yes, Mark Not Paid'}
              variant={markingPaid ? 'success' : 'danger'}
              onPress={onConfirm}
              loading={busy}
              style={styles.actionBtn}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.xl,
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: colors.secondaryText,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 6,
    marginBottom: spacing.md,
  },
  summaryBox: {
    backgroundColor: colors.background,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 8,
    marginBottom: spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  summaryLabel: {
    fontSize: 12,
    color: colors.secondaryText,
  },
  summaryVal: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  customerVal: {
    flex: 1,
    textAlign: 'right',
  },
  totalRow: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: 2,
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  totalVal: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
  },
  draftNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.warningSoft,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  draftNoticeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '500',
    color: colors.warning,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionBtn: {
    flex: 1,
  },
});
