import * as LocalAuthentication from 'expo-local-authentication';
import { Platform } from 'react-native';

// The phone's own screen lock (fingerprint, PIN or pattern) guards the app and its data:
// offline there is no server to check a password against.
// Returns { ok } or { ok: false, noLock: true } when the phone has no screen lock set.
export async function confirmWithPhoneLock(promptMessage) {
  if (Platform.OS === 'web') return { ok: true }; // shortcut: web is a developer preview, no lock there
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  if (level === LocalAuthentication.SecurityLevel.NONE) return { ok: false, noLock: true };
  const result = await LocalAuthentication.authenticateAsync({ promptMessage });
  return { ok: result.success };
}
