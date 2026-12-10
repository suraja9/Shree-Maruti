import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '../services/api/supabase';
import * as authService from '../services/auth/authService';
import { INITIAL_SETTINGS } from '../services/mock/mockData';
import { loadLocalData } from '../services/mock/mockStore';
import * as settingsService from '../services/settings/settingsService';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');
  const [settings, setSettings] = useState(INITIAL_SETTINGS);
  const [dataVersion, setDataVersion] = useState(0);
  const userRef = useRef(null);
  const signingOut = useRef(false);
  userRef.current = user;

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const handleLogout = useCallback(async (notice = '') => {
    signingOut.current = true;
    try {
      await authService.logout();
    } finally {
      signingOut.current = false;
    }
    setUser(null);
    setSessionNotice(notice);
  }, []);

  // Supabase ended the session (the account was removed or its password changed elsewhere).
  useEffect(() => {
    if (!supabase) return undefined;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && userRef.current && !signingOut.current) {
        handleLogout('Your session expired. Please sign in again.');
      }
    });
    return () => data.subscription.unsubscribe();
  }, [handleLogout]);

  const loadSettings = useCallback(async () => {
    try {
      const loaded = await settingsService.getSettings();
      if (loaded) setSettings(loaded);
    } catch {
      // Keep defaults if settings fetch fails on startup
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (!supabase) loadLocalData();
        const session = await authService.restoreSession();
        if (mounted && session?.user) {
          setUser(session.user);
        }
        await loadSettings();
      } finally {
        if (mounted) setBootstrapping(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadSettings]);

  const login = useCallback(
    async (credentials) => {
      setSessionNotice('');
      const session = await authService.login(credentials);
      setUser(session.user);
      await loadSettings();
      return session;
    },
    [loadSettings]
  );

  const saveSettings = useCallback(async (nextSettings) => {
    const saved = await settingsService.updateSettings(nextSettings);
    setSettings(saved);
    return saved;
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        // Only the owner changes settings and cancels invoices (the database enforces it too).
        isOwner: user?.role === 'owner',
        bootstrapping,
        sessionNotice,
        clearSessionNotice: () => setSessionNotice(''),
        settings,
        dataVersion,
        bumpDataVersion,
        login,
        logout: () => handleLogout(''),
        refreshSettings: loadSettings,
        saveSettings,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
