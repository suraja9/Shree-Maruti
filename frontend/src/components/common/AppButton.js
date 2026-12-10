import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { colors, radii, spacing, fonts } from '../../theme/tokens';
import { LIGHT_RIPPLE, RIPPLE, Touchable } from './Touchable';

const VARIANT_STYLES = {
  primary: {
    container: { backgroundColor: colors.primary, borderColor: colors.primary },
    text: { color: colors.surface },
    spinner: colors.surface,
  },
  danger: {
    container: { backgroundColor: colors.brandRed, borderColor: colors.brandRed },
    text: { color: colors.surface },
    spinner: colors.surface,
  },
  success: {
    container: { backgroundColor: colors.success, borderColor: colors.success },
    text: { color: colors.surface },
    spinner: colors.surface,
  },
  outline: {
    container: { backgroundColor: colors.surface, borderColor: colors.primary },
    text: { color: colors.primary },
    spinner: colors.primary,
  },
  subtle: {
    container: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
    text: { color: colors.primary },
    spinner: colors.primary,
  },
};

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  size = 'md',
  style,
}) {
  const palette = VARIANT_STYLES[variant] || VARIANT_STYLES.primary;
  const isDisabled = disabled || loading;

  return (
    <Touchable
      // White text means a filled button: a light ripple shows on it, a navy one would not.
      android_ripple={palette.spinner === colors.surface ? LIGHT_RIPPLE : RIPPLE}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' && styles.small,
        palette.container,
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.spinner} />
      ) : (
        <>
          {icon ? (
            <MaterialCommunityIcons
              name={icon}
              size={size === 'sm' ? 16 : 18}
              color={palette.text.color}
              style={styles.icon}
            />
          ) : null}
          <Text style={[styles.label, size === 'sm' && styles.labelSmall, palette.text]}>
            {title}
          </Text>
        </>
      )}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    overflow: 'hidden',
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
  },
  small: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  icon: {
    marginRight: 6,
  },
  label: {
    fontSize: fonts.body,
    fontWeight: fonts.semibold,
  },
  labelSmall: {
    fontSize: fonts.small,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    opacity: 0.55,
  },
});
