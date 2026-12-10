import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { configureApiConnection, setUnauthorizedHandler } from '../services/api/apiClient';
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

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  const handleLogout = useCallback(async (notice = '') => {
    await authService.logout();
    setUser(null);
    setSessionNotice(notice);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      handleLogout('Your session expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [handleLogout]);

  const loadSettings = useCallback(async () => {
    try {
      const loaded = await settingsService.getSettings();
      if (loaded) {
        setSettings(loaded);
        if (loaded.apiConfig) {
          configureApiConnection(loaded.apiConfig);
        }
      }
    } catch {
      // Keep defaults if settings fetch fails on startup
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        loadLocalData();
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
