import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

const TOKEN_STORAGE_KEY = 'agilewise_token';

let onUnauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorizedHandler = handler;
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 60000,
});

apiClient.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const apiError = error.response?.data?.error;
    const status = error.response?.status;

    if (status === 401 && typeof onUnauthorizedHandler === 'function') {
      const requestUrl = error.config?.url || '';
      const isAuthCredentialAttempt =
        requestUrl.includes('/auth/login') ||
        requestUrl.includes('/auth/change-password');
      if (!isAuthCredentialAttempt) {
        onUnauthorizedHandler();
      }
    }

    const normalized = new Error(
      apiError?.message || error.message || 'An unexpected network error occurred'
    );
    normalized.status = status || 500;
    normalized.code = apiError?.code || 'NETWORK_ERROR';
    normalized.details = apiError?.details || [];
    return Promise.reject(normalized);
  }
);

export default apiClient;
