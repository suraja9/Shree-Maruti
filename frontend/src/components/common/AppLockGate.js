import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { confirmWithPhoneLock } from '../../services/auth/phoneLock';
import { colors, spacing, fonts, motion } from '../../theme/tokens';
import { AppButton } from './AppButton';
import { BrandLogo } from './BrandLogo';

// Away longer than this (e.g. phone left on a desk) asks for the screen lock again.
// Short trips, like the share sheet for a PDF, do not.
const LOCK_AFTER_MS = 5 * 60 * 1000;

// Covers the app until the phone's screen lock is passed. The app stays mounted underneath,
// so a half-typed invoice is not lost when it locks again.
export function AppLockGate({ children }) {
  const [locked, setLocked] = useState(Platform.OS !== 'web');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const leftAt = useRef(null);
  // Locking covers the app at once (nothing peeks through); unlocking fades the cover away.
  const cover = useRef(new Animated.Value(1)).current;

  const unlock = useCallback(async () => {
    setBusy(true);
    setMessage('');
    try {
      const { ok, noLock } = await confirmWithPhoneLock('Unlock Shree Maruti');
      if (ok) {
        Animated.timing(cover, {
          toValue: 0,
          duration: motion.duration,
          useNativeDriver: Platform.OS !== 'web',
        }).start(() => setLocked(false));
      }
      else if (noLock) {
        setMessage(
          'This phone has no screen lock. Set a PIN, pattern or fingerprint in the phone settings to protect your invoices, then tap Unlock.'
        );
      } else setMessage('Not unlocked. Tap Unlock to try again.');
    } catch (err) {
      setMessage(err.message || 'Could not check the screen lock.');
    } finally {
      setBusy(false);
    }
  }, [cover]);

  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    unlock();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        leftAt.current = Date.now();
      } else if (state === 'active' && leftAt.current) {
        if (Date.now() - leftAt.current > LOCK_AFTER_MS) {
          cover.setValue(1);
          setLocked(true);
          unlock();
        }
        leftAt.current = null;
      }
    });
    return () => sub.remove();
  }, [cover, unlock]);

  return (
    <>
      <View style={styles.fill} importantForAccessibility={locked ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {/* A Modal also covers any open picker; back does nothing while locked. */}
      <Modal visible={locked} animationType="none" transparent statusBarTranslucent onRequestClose={() => {}}>
        <Animated.View style={[styles.lockScreen, { opacity: cover }]}>
          <BrandLogo size="lg" framed />
          <MaterialCommunityIcons name="lock-outline" size={30} color={colors.surface} />
          <Text style={styles.title}>Shree Maruti is locked</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <AppButton title="Unlock" icon="fingerprint" onPress={unlock} loading={busy} style={styles.button} />
        </Animated.View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  lockScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.primary,
  },
  title: {
    fontSize: fonts.heading,
    fontWeight: fonts.bold,
    color: colors.surface,
  },
  message: {
    fontSize: fonts.body,
    lineHeight: 19,
    color: '#CBD5E1',
    textAlign: 'center',
  },
  button: {
    alignSelf: 'stretch',
  },
});
