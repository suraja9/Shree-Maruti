import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing, fonts } from '../../theme/tokens';
import { LIGHT_RIPPLE, Touchable } from './Touchable';

/**
 * Navy header for the tab screens, matching the Dashboard. It also fills the status-bar area,
 * so a screen using it must not add its own top safe-area padding.
 */
export function BrandHeader({
  title = 'Shree Maruti',
  subtitle = 'Shree Maruti Integrated Logistics Ltd.',
  onPressSettings,
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrapper, { paddingTop: insets.top }]}>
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

        {onPressSettings ? (
          <Touchable
            style={styles.iconButton}
            android_ripple={{ ...LIGHT_RIPPLE, borderless: true, radius: 22 }}
            onPress={onPressSettings}
            accessibilityLabel="Open Settings"
          >
            <MaterialCommunityIcons name="cog-outline" size={22} color={colors.surface} />
          </Touchable>
        ) : null}
      </View>
      <View style={styles.accentStrip} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: colors.primary,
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
    fontSize: fonts.heading,
    fontWeight: fonts.bold,
    color: colors.surface,
    letterSpacing: 0.2,
  },
  subtitleText: {
    marginTop: 2,
    fontSize: fonts.small,
    color: '#CBD5E1',
    fontWeight: fonts.regular,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
