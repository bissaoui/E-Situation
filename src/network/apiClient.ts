import axios, { AxiosInstance } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { API_BASE_URL, API_BASE_URL_CANDIDATES } from '../constants/api';

const KEY_USERNAME = 'username';
const KEY_ACCESS_TOKEN = 'access_token';
const KEY_EXPIRY_EPOCH_MS = 'expiry_epoch_ms';
const KEY_ROLE = 'role';

async function secureGet(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return localStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function secureSet(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function secureDelete(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveSession(
  username: string,
  accessToken: string,
  expiresInSeconds: number | null,
  role: string | null
): Promise<void> {
  const ttl = !expiresInSeconds || expiresInSeconds <= 0 ? 3600 : expiresInSeconds;
  const expiryEpochMs = Date.now() + ttl * 1000;
  await secureSet(KEY_USERNAME, username);
  await secureSet(KEY_ACCESS_TOKEN, accessToken);
  await secureSet(KEY_EXPIRY_EPOCH_MS, String(expiryEpochMs));
  await secureSet(KEY_ROLE, role ?? '');
}

export async function clearSession(): Promise<void> {
  await secureDelete(KEY_USERNAME);
  await secureDelete(KEY_ACCESS_TOKEN);
  await secureDelete(KEY_EXPIRY_EPOCH_MS);
  await secureDelete(KEY_ROLE);
}

export async function getAccessTokenIfValid(): Promise<string | null> {
  const expiry = await secureGet(KEY_EXPIRY_EPOCH_MS);
  if (!expiry || parseInt(expiry, 10) <= Date.now()) return null;
  return secureGet(KEY_ACCESS_TOKEN);
}

export async function hasValidSession(): Promise<boolean> {
  const token = await getAccessTokenIfValid();
  return !!token;
}

export async function getStoredUsername(): Promise<string> {
  return (await secureGet(KEY_USERNAME)) ?? '';
}

export async function getStoredRole(): Promise<string> {
  return (await secureGet(KEY_ROLE)) ?? '';
}

let _axiosInstance: AxiosInstance | null = null;
let _apiBaseUrl: string = API_BASE_URL;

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

export function getAxiosInstance(): AxiosInstance {
  if (_axiosInstance) return _axiosInstance;

  _axiosInstance = axios.create({
    baseURL: _apiBaseUrl,
    timeout: 15000,
  });

  _axiosInstance.interceptors.request.use(async (config) => {
    const token = await getAccessTokenIfValid();
    if (token) {
      config.headers = config.headers ?? {};
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  });

  _axiosInstance.interceptors.response.use(
    (response) => response,
    async (error) => {
      if (error.response?.status === 401) {
        await clearSession();
      }
      return Promise.reject(error);
    }
  );

  return _axiosInstance;
}
