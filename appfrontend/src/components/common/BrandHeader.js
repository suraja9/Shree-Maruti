import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing } from '../../theme/tokens';

/**
 * Clean brand header for Shree Maruti tab screens.
 */
export function BrandHeader({
  title = 'Shree Maruti',
  subtitle = 'Shree Maruti Integrated Logistics Ltd.',
  onPressSettings,
  rightElement,
  compact = false,
}) {
  return (
    <View style={[styles.wrapper, compact && styles.wrapperCompact]}>
      <View style={styles.accentStrip} />
      <View style={styles.content}>
        <View style={styles.titleBlock}>
          <Text style={styles.issuerText} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitleText} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {rightElement ? (
          rightElement
        ) : onPressSettings ? (
          <Pressable
            style={styles.iconButton}
            onPress={onPressSettings}
            accessibilityLabel="Open Settings"
          >
            <MaterialCommunityIcons name="cog-outline" size={22} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  wrapperCompact: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  accentStrip: {
    height: 3,
    backgroundColor: colors.brandRed,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  titleBlock: {
    flex: 1,
    marginRight: spacing.sm,
  },
  issuerText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.2,
  },
  subtitleText: {
    marginTop: 2,
    fontSize: 11,
    color: colors.secondaryText,
    fontWeight: '500',
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
