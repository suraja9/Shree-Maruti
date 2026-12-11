import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, fonts, motion } from '../../theme/tokens';
import { AppButton } from './AppButton';

// Grey shapes where the content will appear, pulsing gently (still when animations are off).
function LoadingPlaceholder({ label }) {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (motion.reduced) return undefined;
    const native = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.45, duration: 700, useNativeDriver: native }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: native }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View accessibilityRole="progressbar" accessibilityLabel={label} style={{ opacity: pulse }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={styles.placeholderCard}>
          <View style={styles.placeholderRow}>
            <View style={[styles.placeholderLine, { width: '45%' }]} />
            <View style={[styles.placeholderLine, { width: '22%' }]} />
          </View>
          <View style={[styles.placeholderLine, styles.placeholderShort]} />
        </View>
      ))}
    </Animated.View>
  );
}

export function StateMessage({
  type = 'empty', // 'loading' | 'empty' | 'error'
  title,
  message,
  actionLabel,
  onAction,
}) {
  if (type === 'loading') return <LoadingPlaceholder label={title || 'Loading'} />;

  const isError = type === 'error';
  return (
    <View style={[styles.box, isError && styles.errorBox]}>
      <MaterialCommunityIcons
        name={isError ? 'alert-circle-outline' : 'inbox-outline'}
        size={34}
        color={isError ? colors.brandRed : colors.secondaryText}
      />
      <Text style={[styles.title, isError && { color: colors.brandRed }]}>
        {title || (isError ? 'Something went wrong' : 'No records found')}
      </Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <AppButton
          title={actionLabel}
          onPress={onAction}
          variant={isError ? 'danger' : 'subtle'}
          size="sm"
          style={styles.button}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.sm,
  },
  errorBox: {
    borderColor: '#F5C2C7',
    backgroundColor: '#FFFDFD',
  },
  title: {
    marginTop: spacing.sm,
    fontSize: fonts.title,
    fontWeight: fonts.bold,
    color: colors.text,
    textAlign: 'center',
  },
  message: {
    marginTop: 4,
    fontSize: fonts.body,
    color: colors.secondaryText,
    textAlign: 'center',
    lineHeight: 18,
  },
  button: {
    marginTop: spacing.md,
  },
  placeholderCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginVertical: spacing.sm,
    gap: spacing.md,
  },
  placeholderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  placeholderLine: {
    height: 12,
    borderRadius: radii.sm,
    backgroundColor: colors.border,
  },
  placeholderShort: {
    width: '30%',
  },
});
