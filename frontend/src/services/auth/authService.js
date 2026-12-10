import * as SecureStore from 'expo-secure-store';
import { API_ENDPOINTS, STORAGE_KEYS } from '../../constants/endpoints';
import { apiClient, getApiConnectionState, setAuthToken } from '../api/apiClient';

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

export async function login({ identifier, password, rememberMe }) {
  const cleanIdentifier = String(identifier || '').trim();
  if (!cleanIdentifier || !password) {
    throw new Error('Please enter both email/username and password.');
  }
  if (password.length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }

  const { useMockMode } = getApiConnectionState();
  let sessionData;

  if (useMockMode) {
    await sleep(450);
    sessionData = {
      token: `mock-session-${Date.now()}`,
      user: {
        id: 'user-1',
        name: cleanIdentifier.includes('@')
          ? cleanIdentifier.split('@')[0]
          : cleanIdentifier,
        email: cleanIdentifier.includes('@')
          ? cleanIdentifier
          : `${cleanIdentifier}@shreemaruti.example`,
        role: 'Accounts & Billing',
        branch: 'Beltola Tiniali, Guwahati',
      },
      isMockSession: true,
    };
  } else {
    const response = await apiClient.post(API_ENDPOINTS.AUTH_LOGIN, {
      identifier: cleanIdentifier,
      password,
    });
    sessionData = response.data;
  }

  setAuthToken(sessionData?.token);
  if (rememberMe && sessionData?.token) {
    await safeSetItem(STORAGE_KEYS.AUTH_TOKEN, sessionData.token);
    await safeSetItem(STORAGE_KEYS.AUTH_USER, JSON.stringify(sessionData.user));
  } else {
    await safeDeleteItem(STORAGE_KEYS.AUTH_TOKEN);
    await safeDeleteItem(STORAGE_KEYS.AUTH_USER);
  }

  return sessionData;
}

export async function restoreSession() {
  const token = await safeGetItem(STORAGE_KEYS.AUTH_TOKEN);
  const userJson = await safeGetItem(STORAGE_KEYS.AUTH_USER);
  if (!token || !userJson) return null;
  try {
    const user = JSON.parse(userJson);
    setAuthToken(token);
    return { token, user };
  } catch {
    return null;
  }
}

export async function logout() {
  setAuthToken(null);
  await safeDeleteItem(STORAGE_KEYS.AUTH_TOKEN);
  await safeDeleteItem(STORAGE_KEYS.AUTH_USER);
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
  if (getApiConnectionState().useMockMode) {
    throw new Error('There is no account password without a server.');
  }

  const response = await apiClient.post(API_ENDPOINTS.AUTH_CHANGE_PASSWORD, {
    currentPassword,
    newPassword,
  });
  return response.data;
}
