import axios, { AxiosInstance } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { API_BASE_URL, API_BASE_URL_CANDIDATES } from '../constants/api';

const KEY_USERNAME = 'username';
const KEY_ACCESS_TOKEN = 'access_token';
const KEY_REFRESH_TOKEN = 'refresh_token';
const KEY_EXPIRY_EPOCH_MS = 'expiry_epoch_ms';
const KEY_REFRESH_EXPIRY_EPOCH_MS = 'refresh_expiry_epoch_ms';
const KEY_ROLE = 'role';
const KEY_MFA_PENDING = 'mfa_pending';
const API_TIMEOUT_MS = 65000;

type SessionEnvelope = {
  username: string;
  accessToken: string;
  refreshToken: string;
  expiryEpochMs: number;
  refreshExpiryEpochMs: number;
  role: string;
  mfaPending: string;
};

type RefreshResponse = {
  accessToken?: string;
  refreshToken?: string;
  expiresInSeconds?: number;
  refreshExpiresInSeconds?: number | null;
  username?: string;
  role?: string;
};

const webSession: Record<string, string> = {};

async function secureGet(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return key in webSession ? webSession[key] : null;
  }
  return SecureStore.getItemAsync(key);
}

async function secureSet(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    webSession[key] = value;
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function secureDelete(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    delete webSession[key];
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveSession(
  username: string,
  accessToken: string,
  expiresInSeconds: number | null,
  role: string | null,
  refreshToken: string | null = null,
  refreshExpiresInSeconds: number | null = null,
  mfaPending: boolean = false
): Promise<void> {
  const accessTtl = !expiresInSeconds || expiresInSeconds <= 0 ? 900 : expiresInSeconds;
  const refreshTtl = !refreshExpiresInSeconds || refreshExpiresInSeconds <= 0 ? 0 : refreshExpiresInSeconds;
  const session: SessionEnvelope = {
    username,
    accessToken,
    refreshToken: refreshToken ?? '',
    expiryEpochMs: Date.now() + accessTtl * 1000,
    refreshExpiryEpochMs: refreshToken ? Date.now() + refreshTtl * 1000 : 0,
    role: role ?? '',
    mfaPending: mfaPending ? '1' : '0',
  };

  await secureSet(KEY_USERNAME, session.username);
  await secureSet(KEY_ACCESS_TOKEN, session.accessToken);
  await secureSet(KEY_EXPIRY_EPOCH_MS, String(session.expiryEpochMs));
  await secureSet(KEY_ROLE, session.role);
  await secureSet(KEY_MFA_PENDING, session.mfaPending);

  if (session.refreshToken) {
    await secureSet(KEY_REFRESH_TOKEN, session.refreshToken);
    await secureSet(KEY_REFRESH_EXPIRY_EPOCH_MS, String(session.refreshExpiryEpochMs));
  } else {
    await secureDelete(KEY_REFRESH_TOKEN);
    await secureDelete(KEY_REFRESH_EXPIRY_EPOCH_MS);
  }
}

export async function clearSession(): Promise<void> {
  await secureDelete(KEY_USERNAME);
  await secureDelete(KEY_ACCESS_TOKEN);
  await secureDelete(KEY_REFRESH_TOKEN);
  await secureDelete(KEY_EXPIRY_EPOCH_MS);
  await secureDelete(KEY_REFRESH_EXPIRY_EPOCH_MS);
  await secureDelete(KEY_ROLE);
  await secureDelete(KEY_MFA_PENDING);
}

export async function getAccessTokenIfValid(): Promise<string | null> {
  const expiry = await secureGet(KEY_EXPIRY_EPOCH_MS);
  if (!expiry || parseInt(expiry, 10) <= Date.now()) return null;
  return secureGet(KEY_ACCESS_TOKEN);
}

export async function getRefreshTokenIfValid(): Promise<string | null> {
  const expiry = await secureGet(KEY_REFRESH_EXPIRY_EPOCH_MS);
  if (!expiry || parseInt(expiry, 10) <= Date.now()) return null;
  return secureGet(KEY_REFRESH_TOKEN);
}

export async function hasValidSession(): Promise<boolean> {
  if (await hasPendingMfaSession()) {
    return false;
  }
  const token = await getAccessTokenOrRefresh();
  return !!token;
}

export async function hasPendingMfaSession(): Promise<boolean> {
  return (await secureGet(KEY_MFA_PENDING)) === '1';
}

export async function getStoredUsername(): Promise<string> {
  return (await secureGet(KEY_USERNAME)) ?? '';
}

export async function getStoredRole(): Promise<string> {
  return (await secureGet(KEY_ROLE)) ?? '';
}

let _axiosInstance: AxiosInstance | null = null;
let _apiBaseUrl: string = API_BASE_URL;
let _refreshPromise: Promise<string | null> | null = null;

export function getApiBaseUrl(): string {
  return _apiBaseUrl;
}

export function getApiBaseUrlCandidates(): readonly string[] {
  return API_BASE_URL_CANDIDATES;
}

export function setApiBaseUrl(url: string): void {
  if (!url || url === _apiBaseUrl) return;
  _apiBaseUrl = url;
  _axiosInstance = null;
}

export async function getAccessTokenOrRefresh(): Promise<string | null> {
  const accessToken = await getAccessTokenIfValid();
  if (accessToken) {
    return accessToken;
  }
  return refreshAccessToken();
}

export async function forceRefreshAccessToken(): Promise<string | null> {
  return refreshAccessToken();
}

export function getAxiosInstance(): AxiosInstance {
  if (_axiosInstance) return _axiosInstance;

  _axiosInstance = axios.create({
    baseURL: _apiBaseUrl,
    timeout: API_TIMEOUT_MS,
  });

  _axiosInstance.interceptors.request.use(async (config) => {
    const token = await getAccessTokenOrRefresh();
    if (token) {
      config.headers = config.headers ?? {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  _axiosInstance.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error?.config as any;
      const status = error?.response?.status;
      const url = String(originalRequest?.url || '');
      const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/refresh') || url.includes('/auth/logout');

      if (status === 401 && !isAuthEndpoint && originalRequest && !originalRequest._retry) {
        originalRequest._retry = true;
        const refreshedToken = await refreshAccessToken();
        if (refreshedToken) {
          originalRequest.headers = originalRequest.headers ?? {};
          originalRequest.headers.Authorization = `Bearer ${refreshedToken}`;
          return _axiosInstance!(originalRequest);
        }
      }

      if (status === 401) {
        await clearSession();
      }
      return Promise.reject(error);
    }
  );

  return _axiosInstance;
}

async function refreshAccessToken(): Promise<string | null> {
  if (_refreshPromise) {
    return _refreshPromise;
  }

  _refreshPromise = (async () => {
    const refreshToken = await getRefreshTokenIfValid();
    if (!refreshToken) {
      return null;
    }

    try {
      const response = await axios.post<RefreshResponse>(
        buildAbsoluteUrl('/api/v1/auth/refresh'),
        { refreshToken },
        { timeout: API_TIMEOUT_MS }
      );

      const nextAccessToken = response.data?.accessToken;
      const nextRefreshToken = response.data?.refreshToken;
      if (!nextAccessToken || !nextRefreshToken) {
        await clearSession();
        return null;
      }

      await saveSession(
        response.data?.username?.trim() || (await getStoredUsername()),
        nextAccessToken,
        response.data?.expiresInSeconds ?? null,
        response.data?.role?.trim() || (await getStoredRole()),
        nextRefreshToken,
        response.data?.refreshExpiresInSeconds ?? null
      );

      return nextAccessToken;
    } catch {
      await clearSession();
      return null;
    } finally {
      _refreshPromise = null;
    }
  })();

  return _refreshPromise;
}

function buildAbsoluteUrl(path: string): string {
  return `${_apiBaseUrl.replace(/\/$/, '')}${path}`;
}
