import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNetworkState } from 'expo-network';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../services/api/supabase';
import { colors, fonts, radii, shadows, spacing } from '../../theme/tokens';

// With Supabase every save needs the internet: say so before someone types a whole invoice.
// (Without Supabase the data is on the phone and the internet does not matter.)
export function OfflineBanner() {
  const { isInternetReachable } = useNetworkState();
  const insets = useSafeAreaInsets();
  if (!supabase || isInternetReachable !== false) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[styles.bar, { bottom: insets.bottom + 76 }]}
    >
      <MaterialCommunityIcons name="wifi-off" size={18} color={colors.warning} />
      <Text style={styles.text}>No internet. Nothing can be saved until you are back online.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: '#FCD34D',
    backgroundColor: colors.warningSoft,
    ...shadows.floating,
  },
  text: {
    flex: 1,
    color: colors.warning,
    fontSize: fonts.small,
    fontWeight: fonts.semibold,
  },
});
