import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, shadows, spacing, fonts } from '../../theme/tokens';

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
        <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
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
    overflow: 'hidden',
  },
  topAccent: {
    height: 3,
    width: '100%',
  },
  inner: {
    padding: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  title: {
    flex: 1,
    fontSize: fonts.small,
    fontWeight: fonts.semibold,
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
    fontSize: fonts.heading,
    fontWeight: fonts.bold,
    color: colors.text,
    letterSpacing: -0.2,
  },
  subtitle: {
    marginTop: 4,
    fontSize: fonts.caption,
    color: colors.secondaryText,
    fontWeight: fonts.regular,
  },
});
