import { Image, StyleSheet, View } from 'react-native';
import { colors, radii, shadows } from '../../theme/tokens';

const LOGO_ASSET = require('../../../assets/shree-maruti-logo.png');

const SIZES = {
  xs: { width: 76, height: 38 },
  sm: { width: 96, height: 48 },
  md: { width: 144, height: 73 },
  lg: { width: 184, height: 93 },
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
          accessibilityLabel="Shree Maruti Logo"
        />
      </View>
    );
  }

  return (
    <Image
      source={LOGO_ASSET}
      style={[dims, style]}
      resizeMode="contain"
      accessibilityLabel="Shree Maruti Logo"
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
