import { StyleSheet, Text, View } from 'react-native';
import { colors, radii } from '../../theme/tokens';

const STATUS_MAP = {
  DRAFT: { bg: colors.warningSoft, text: colors.warning, label: 'DRAFT' },
  FINALIZED: { bg: colors.primarySoft, text: colors.primary, label: 'FINALIZED' },
  SENT: { bg: colors.successSoft, text: colors.success, label: 'SENT' },
  CANCELLED: { bg: colors.brandRedSoft, text: colors.brandRed, label: 'CANCELLED' },
  PAID: { bg: colors.successSoft, text: colors.success, label: 'PAID' },
  UNPAID: { bg: colors.brandRedSoft, text: colors.brandRed, label: 'NOT PAID' },
  ACTIVE: { bg: colors.successSoft, text: colors.success, label: 'ACTIVE' },
  INACTIVE: { bg: '#F1F5F9', text: colors.secondaryText, label: 'INACTIVE' },
};

export function StatusBadge({ status }) {
  const key = String(status || 'DRAFT').toUpperCase();
  const cfg = STATUS_MAP[key] || STATUS_MAP.DRAFT;

  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
      <Text style={[styles.text, { color: cfg.text }]}>{cfg.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
