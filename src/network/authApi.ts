import {
  getAxiosInstance,
  saveSession,
  clearSession,
  getApiBaseUrl,
  getApiBaseUrlCandidates,
  setApiBaseUrl,
} from './apiClient';

export type AuthResult =
  | { type: 'Success'; username: string; role: string }
  | { type: 'InvalidCredentials' }
  | { type: 'RateLimited' }
  | { type: 'Error'; message: string };

interface LoginResponse {
  accessToken?: string;
  expiresInSeconds?: number;
  tokenType?: string;
  username?: string;
  role?: string;
}

export async function login(username: string, password: string): Promise<AuthResult> {
  const attempted = new Set<string>([getApiBaseUrl(), ...getApiBaseUrlCandidates()]);
  let lastNetworkMessage = '';

  for (const baseUrl of attempted) {
    try {
      setApiBaseUrl(baseUrl);
      const api = getAxiosInstance();
      const response = await api.post<LoginResponse>('api/auth/login', { username, password });
      const token = response.data?.accessToken;
      if (!token) {
        return { type: 'Error', message: `Token manquant dans la reponse de connexion depuis ${baseUrl}` };
      }
      const resolvedUsername = response.data?.username?.trim() || username;
      const resolvedRole = response.data?.role?.trim() || '';
      await saveSession(
        resolvedUsername,
        token,
        response.data?.expiresInSeconds ?? null,
        resolvedRole
      );
      return { type: 'Success', username: resolvedUsername, role: resolvedRole };
    } catch (error: any) {
      const status = error?.response?.status;
      if (status === 401) return { type: 'InvalidCredentials' };
      if (status === 429) return { type: 'RateLimited' };
      if (status) {
        return { type: 'Error', message: `Echec de connexion (HTTP ${status}) sur ${baseUrl}.` };
      }
      const networkMessage = error?.message ? String(error.message) : 'Erreur reseau';
      lastNetworkMessage = networkMessage;
    }
  }

  return {
    type: 'Error',
    message: `Impossible de joindre le serveur (${lastNetworkMessage}). Adresses testees: ${Array.from(attempted).join(', ')}`,
  };
}

export async function logout(): Promise<void> {
  await clearSession();
}
