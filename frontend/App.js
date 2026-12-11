import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppLockGate } from './src/components/common/AppLockGate';
import { OfflineBanner } from './src/components/common/OfflineBanner';
import { ToastProvider } from './src/components/common/Toast';
import { AppProvider } from './src/context/AppContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { motion } from './src/theme/tokens';

// Keep the splash until saved data is loaded (AppNavigator hides it), then fade out.
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 250, fade: true });

// Follow the phone's "remove animations" setting: animations then finish at once.
const setReducedMotion = (on) => {
  motion.reduced = on;
  motion.duration = on ? 0 : 250;
};
AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion).catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);

export default function App() {
  const app = (
    <SafeAreaProvider>
      <AppProvider>
        {/* Every screen has a navy top, so the clock and battery icons are white. */}
        <StatusBar style="light" />
        <AppLockGate>
          <ToastProvider>
            <AppNavigator />
            <OfflineBanner />
          </ToastProvider>
        </AppLockGate>
      </AppProvider>
    </SafeAreaProvider>
  );
  if (Platform.OS !== 'web') return app;

  // The screens are designed for phones; on a wide browser window keep a phone-width column.
  return (
    <View style={styles.webPage}>
      <View style={styles.webColumn}>{app}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  webPage: { flex: 1, backgroundColor: '#CBD5E1' },
  webColumn: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', overflow: 'hidden' },
});
