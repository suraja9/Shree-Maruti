import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { STORAGE_KEYS } from '../../constants/endpoints';

const PROD_API_URL = 'https://perky-cyan-tiger-71.hostingersite.com';

export function resolveDefaultApiUrl() {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  return PROD_API_URL;
}

let unauthorizedHandler = null;
let runtimeBaseUrl = resolveDefaultApiUrl();
let runtimeUseMockMode =
  process.env.EXPO_PUBLIC_USE_MOCK === 'true' || !runtimeBaseUrl;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function configureApiConnection({ baseUrl, useMockMode }) {
  if (typeof baseUrl === 'string' && baseUrl.trim()) {
    runtimeBaseUrl = baseUrl.trim().replace(/\/+$/, '');
  }
  if (typeof useMockMode === 'boolean') {
    runtimeUseMockMode = useMockMode;
  }
}

export function getApiConnectionState() {
  return {
    baseUrl: runtimeBaseUrl,
    useMockMode: runtimeUseMockMode || !runtimeBaseUrl,
  };
}

export const apiClient = axios.create({
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(
  async (config) => {
    if (runtimeBaseUrl) {
      config.baseURL = runtimeBaseUrl;
    }
    try {
      const token = await SecureStore.getItemAsync(STORAGE_KEYS.AUTH_TOKEN);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // SecureStore unavailable on unsupported environments (e.g. web preview)
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (!error.response) {
      const networkError = new Error(
        error.code === 'ECONNABORTED'
          ? 'Request timed out while contacting the server.'
          : 'Network error. Please verify your internet connection or server URL.'
      );
      networkError.isNetworkError = true;
      return Promise.reject(networkError);
    }

    const { status, data } = error.response;
    if (status === 401 && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }

    const message = data?.message || data?.error || `Server returned status ${status}`;
    const apiError = new Error(message);
    apiError.status = status;
    apiError.data = data;
    return Promise.reject(apiError);
  }
);
