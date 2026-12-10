import * as SecureStore from 'expo-secure-store';
import { STORAGE_KEYS } from '../../constants/endpoints';
import { must, readableError, supabase } from '../api/supabase';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function safeSetItem(key, value) {
  try {
    await SecureStore.setItemAsync(key, value);
  } catch {
    // SecureStore unavailable on web preview
  }
}

async function safeGetItem(key) {
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function safeDeleteItem(key) {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // ignore
  }
}

const wrongPassword = (error) => /invalid login credentials/i.test(error?.message || '');

// user: { id, name, email, role: 'owner' | 'staff' }
export async function login({ identifier, password, rememberMe }) {
  const cleanIdentifier = String(identifier || '').trim();
  if (!cleanIdentifier || !password) {
    throw new Error(supabase ? 'Please enter both email and password.' : 'Please enter both email/username and password.');
  }
  if (password.length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }

  let user;
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: cleanIdentifier, password });
    if (error) throw new Error(wrongPassword(error) ? 'Wrong email or password.' : readableError(error));
    // A switched-off account cannot read its own profile.
    const profile = await supabase.from('profiles').select('name, role').eq('id', data.user.id).maybeSingle();
    if (profile.error || !profile.data) {
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error(
        profile.error ? readableError(profile.error) : 'This account is switched off. Ask the owner to switch it on.'
      );
    }
    user = { id: data.user.id, email: data.user.email, ...profile.data };
  } else {
    // On one phone, whoever unlocks the phone runs the business: they are the owner.
    await sleep(450);
    user = {
      id: 'user-1',
      name: cleanIdentifier.includes('@') ? cleanIdentifier.split('@')[0] : cleanIdentifier,
      email: cleanIdentifier.includes('@') ? cleanIdentifier : `${cleanIdentifier}@shreemaruti.example`,
      role: 'owner',
    };
  }

  if (rememberMe) {
    await safeSetItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(user));
  } else {
    await safeDeleteItem(STORAGE_KEYS.AUTH_USER);
  }
  return { user };
}

export async function restoreSession() {
  const userJson = await safeGetItem(STORAGE_KEYS.AUTH_USER);
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    if (!data.session || !userJson) {
      // "Keep me signed in" was off: end the session Supabase kept.
      if (data.session) await supabase.auth.signOut({ scope: 'local' });
      return null;
    }
  }
  try {
    return userJson ? { user: JSON.parse(userJson) } : null;
  } catch {
    return null;
  }
}

export async function logout() {
  await safeDeleteItem(STORAGE_KEYS.AUTH_USER);
  if (supabase) await supabase.auth.signOut({ scope: 'local' });
}

export async function changePassword({ currentPassword, newPassword }) {
  if (!currentPassword || !newPassword) {
    throw new Error('Both current and new passwords are required.');
  }
  if (newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }

  // Offline there is no password to change (the phone's screen lock protects the app);
  // never report a change that did not happen.
  if (!supabase) {
    throw new Error('There is no account password without a server.');
  }

  const email = (await supabase.auth.getSession()).data.session?.user.email;
  const check = await supabase.auth.signInWithPassword({ email, password: currentPassword });
  if (check.error) {
    throw new Error(wrongPassword(check.error) ? 'The current password is wrong.' : readableError(check.error));
  }
  must(await supabase.auth.updateUser({ password: newPassword }));
}
