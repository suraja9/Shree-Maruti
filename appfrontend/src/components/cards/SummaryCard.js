import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, shadows, spacing } from '../../theme/tokens';

export function SummaryCard({
  title,
  value,
  subtitle,
  icon = 'chart-box-outline',
  accentColor = colors.primary,
  tintColor = colors.primarySoft,
  style,
}) {
  return (
    <View style={[styles.card, shadows.card, style]}>
      <View style={[styles.topAccent, { backgroundColor: accentColor }]} />
      <View style={styles.inner}>
        <View style={styles.headerRow}>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          <View style={[styles.iconBox, { backgroundColor: tintColor }]}>
            <MaterialCommunityIcons name={icon} size={18} color={accentColor} />
          </View>
        </View>
        <Text
          style={styles.value}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
        >
          {value}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 114,
    overflow: 'hidden',
  },
  topAccent: {
    height: 3,
    width: '100%',
  },
  inner: {
    padding: spacing.md,
    flex: 1,
    justifyContent: 'space-between',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    minHeight: 34,
    marginBottom: spacing.xs,
  },
  title: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryText,
    marginRight: spacing.xs,
    lineHeight: 16,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.2,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 11,
    color: colors.secondaryText,
    fontWeight: '500',
  },
});
