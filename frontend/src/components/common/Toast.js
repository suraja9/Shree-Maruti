import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, motion, radii, shadows, spacing } from '../../theme/tokens';

const SHOW_MS = 2600;
const NATIVE = Platform.OS !== 'web';
const KINDS = {
  success: { icon: 'check-circle', color: '#4ADE80', haptic: Haptics.NotificationFeedbackType.Success },
  warning: { icon: 'alert-circle', color: '#FBBF24', haptic: Haptics.NotificationFeedbackType.Warning },
};

const ToastContext = createContext(() => {});

// A short message bar that slides up near the bottom and goes away by itself, with a light
// vibration. For short messages that need no answer; questions and errors that must be read
// stay as pop-ups.
export function ToastProvider({ children }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState(null);
  const shown = useRef(new Animated.Value(0)).current;
  const timer = useRef(null);

  const show = useCallback(
    (message, kind = 'success') => {
      clearTimeout(timer.current);
      setToast({ message, kind });
      Haptics.notificationAsync(KINDS[kind].haptic).catch(() => {});
      Animated.timing(shown, { toValue: 1, duration: motion.duration, useNativeDriver: NATIVE }).start();
      timer.current = setTimeout(() => {
        Animated.timing(shown, { toValue: 0, duration: motion.duration, useNativeDriver: NATIVE }).start(
          ({ finished }) => finished && setToast(null)
        );
      }, SHOW_MS);
    },
    [shown]
  );

  useEffect(() => () => clearTimeout(timer.current), []);

  const kind = toast ? KINDS[toast.kind] : null;
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={[
            styles.toast,
            {
              bottom: insets.bottom + 76,
              opacity: shown,
              transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
            },
          ]}
        >
          <MaterialCommunityIcons name={kind.icon} size={20} color={kind.color} />
          <Text style={styles.text}>{toast.message}</Text>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: colors.primaryDark,
    ...shadows.floating,
  },
  text: {
    flex: 1,
    color: colors.surface,
    fontSize: fonts.body,
    fontWeight: fonts.semibold,
  },
});
