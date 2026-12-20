import { Image, StyleSheet, View } from 'react-native';
import { colors, radii, shadows } from '../../theme/tokens';

const LOGO_ASSET = require('../../../assets/shree-maruti-logo.png');

const SIZES = {
  xs: { width: 48, height: 51 },
  sm: { width: 68, height: 72 },
  md: { width: 102, height: 108 },
  lg: { width: 132, height: 140 },
};

export function BrandLogo({ size = 'md', framed = false, style }) {
  const dims = SIZES[size] || SIZES.md;

  if (framed) {
    return (
      <View
        style={[
          styles.frame,
          size === 'sm' && styles.frameSmall,
          shadows.card,
          style,
        ]}
      >
        <Image
          source={LOGO_ASSET}
          style={dims}
          resizeMode="contain"
          accessibilityLabel="Urbee Associates Logo"
        />
      </View>
    );
  }

  return (
    <Image
      source={LOGO_ASSET}
      style={[dims, style]}
      resizeMode="contain"
      accessibilityLabel="Urbee Associates Logo"
    />
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameSmall: {
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
});
