import axios from 'axios';

let unauthorizedHandler = null;
// Held in memory so requests carry it even when "Keep me signed in" is off.
let authToken = null;
let runtimeBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim() || '';
let runtimeUseMockMode = !runtimeBaseUrl || process.env.EXPO_PUBLIC_USE_MOCK !== 'false';

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function setAuthToken(token) {
  authToken = token || null;
}

export function getAuthToken() {
  return authToken;
}

export function configureApiConnection({ baseUrl, useMockMode }) {
  if (typeof baseUrl === 'string') {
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
  (config) => {
    if (runtimeBaseUrl) {
      config.baseURL = runtimeBaseUrl;
    }
    if (authToken) {
      config.headers.Authorization = `Bearer ${authToken}`;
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
    // Only a rejected token means the session ended; a 401 on the login itself is a wrong password.
    if (status === 401 && error.config?.headers?.Authorization && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }

    const message = data?.message || data?.error || `Server returned status ${status}`;
    const apiError = new Error(message);
    apiError.status = status;
    apiError.data = data;
    return Promise.reject(apiError);
  }
);
