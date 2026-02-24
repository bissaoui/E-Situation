import { getAxiosInstance, saveSession, clearSession } from './apiClient';

export type AuthResult =
  | { type: 'Success' }
  | { type: 'InvalidCredentials' }
  | { type: 'RateLimited' }
  | { type: 'Error'; message: string };

interface LoginResponse {
  accessToken?: string;
  expiresInSeconds?: number;
  tokenType?: string;
}

export async function login(username: string, password: string): Promise<AuthResult> {
  try {
    const api = getAxiosInstance();
    const response = await api.post<LoginResponse>('api/auth/login', { username, password });
    const token = response.data?.accessToken;
    if (!token) {
      return { type: 'Error', message: 'Missing token in login response' };
    }
    await saveSession(username, token, response.data?.expiresInSeconds ?? null);
    return { type: 'Success' };
  } catch (error: any) {
    const status = error?.response?.status;
    if (status === 401) return { type: 'InvalidCredentials' };
    if (status === 429) return { type: 'RateLimited' };
    return { type: 'Error', message: 'Cannot reach server. Check API base URL/IP.' };
  }
}

export async function logout(): Promise<void> {
  await clearSession();
}
