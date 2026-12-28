import { API_ENDPOINTS } from '../../constants/endpoints';
import { apiClient, configureApiConnection, getApiConnectionState } from '../api/apiClient';
import { mockStore } from '../mock/mockStore';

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
    receipt: { ...mockStore.settings.receipt, ...(updatedSettings.receipt || {}) },
    apiConfig: { ...mockStore.settings.apiConfig, ...(updatedSettings.apiConfig || {}) },
  };
  return JSON.parse(JSON.stringify(mockStore.settings));
}
