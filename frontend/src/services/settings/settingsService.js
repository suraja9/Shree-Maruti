import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { API_ENDPOINTS } from '../../constants/endpoints';
import { apiClient, configureApiConnection, getApiConnectionState } from '../api/apiClient';
import { getBackupText, mockStore, saveLocalData } from '../mock/mockStore';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getSettings() {
  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.get(API_ENDPOINTS.SETTINGS);
    return response.data?.settings || response.data;
  }

  await sleep(150);
  return JSON.parse(JSON.stringify(mockStore.settings));
}

export async function updateSettings(updatedSettings) {
  if (updatedSettings?.apiConfig) {
    configureApiConnection({
      baseUrl: updatedSettings.apiConfig.baseUrl,
      useMockMode: updatedSettings.apiConfig.useMockMode,
    });
  }

  const { useMockMode } = getApiConnectionState();
  if (!useMockMode) {
    const response = await apiClient.put(API_ENDPOINTS.SETTINGS, updatedSettings);
    return response.data?.settings || response.data;
  }

  await sleep(200);
  mockStore.settings = {
    ...mockStore.settings,
    ...updatedSettings,
    company: { ...mockStore.settings.company, ...(updatedSettings.company || {}) },
    bank: { ...mockStore.settings.bank, ...(updatedSettings.bank || {}) },
    invoice: { ...mockStore.settings.invoice, ...(updatedSettings.invoice || {}) },
    apiConfig: { ...mockStore.settings.apiConfig, ...(updatedSettings.apiConfig || {}) },
  };
  await saveLocalData();
  return JSON.parse(JSON.stringify(mockStore.settings));
}

// Shares one file holding all invoices, customers and settings kept on this phone.
export async function shareBackup() {
  const text = getBackupText();
  const name = `shree-maruti-backup-${new Date().toISOString().slice(0, 10)}.json`;
  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = name;
    link.click();
    return;
  }
  const file = new File(Paths.cache, name);
  file.writeSync(text);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Save a backup of all invoices and customers',
  });
}
