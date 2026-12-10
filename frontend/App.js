import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppLockGate } from './src/components/common/AppLockGate';
import { AppProvider } from './src/context/AppContext';
import { AppNavigator } from './src/navigation/AppNavigator';

// Keep the splash until saved data is loaded (AppNavigator hides it), then fade out.
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 250, fade: true });

export default function App() {
  const app = (
    <SafeAreaProvider>
      <AppProvider>
        {/* Every screen has a navy top, so the clock and battery icons are white. */}
        <StatusBar style="light" />
        <AppLockGate>
          <AppNavigator />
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
