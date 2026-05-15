import {
  clearSession,
  getApiBaseUrl,
  getApiBaseUrlCandidates,
  getAxiosInstance,
  getStoredRole,
  getStoredUsername,
  getRefreshTokenIfValid,
  saveSession,
  setApiBaseUrl,
} from './apiClient';

export type AuthResult =
  | { type: 'Success'; username: string; role: string }
  | { type: 'MfaRequired'; username: string; role: string; message: string }
  | { type: 'MfaSetupRequired'; username: string; role: string; message: string }
  | { type: 'InvalidCredentials' }
  | { type: 'RateLimited' }
  | { type: 'Error'; message: string };

interface LoginResponse {
  accessToken?: string;
  refreshToken?: string;
  expiresInSeconds?: number;
  refreshExpiresInSeconds?: number | null;
  tokenType?: string;
  username?: string;
  role?: string;
  mfaRequired?: boolean;
  mfaSetupRequired?: boolean;
  message?: string;
}

interface MfaSetupResponse {
  enabled?: boolean;
  requiredForRole?: boolean;
  secret?: string | null;
  otpauthUri?: string | null;
  qrSvg?: string | null;
}

function resolveApiMessage(error: any): string | null {
  const message = error?.response?.data?.message;
  return typeof message === 'string' && message.trim() ? message.trim() : null;
}

export async function login(username: string, password: string, otpCode: string): Promise<AuthResult> {
  const attempted = new Set<string>([getApiBaseUrl(), ...getApiBaseUrlCandidates()]);
  let lastNetworkMessage = '';

  for (const baseUrl of attempted) {
    try {
      setApiBaseUrl(baseUrl);
      const api = getAxiosInstance();
      const response = await api.post<LoginResponse>('api/v1/auth/login', { username, password, otpCode });
      const resolvedUsername = response.data?.username?.trim() || username;
      const resolvedRole = response.data?.role?.trim() || '';

      if (response.data?.mfaSetupRequired && response.data?.accessToken) {
        await saveSession(
          resolvedUsername,
          response.data.accessToken,
          response.data?.expiresInSeconds ?? null,
          resolvedRole,
          null,
          null,
          true
        );
        return {
          type: 'MfaSetupRequired',
          username: resolvedUsername,
          role: resolvedRole,
          message: response.data?.message || 'Configuration MFA requise.',
        };
      }

      if (response.data?.mfaRequired) {
        return {
          type: 'MfaRequired',
          username: resolvedUsername,
          role: resolvedRole,
          message: response.data?.message || 'Code MFA requis.',
        };
      }

      const accessToken = response.data?.accessToken;
      const refreshToken = response.data?.refreshToken;
      if (!accessToken || !refreshToken) {
        return { type: 'Error', message: `Reponse de connexion incomplete depuis ${baseUrl}.` };
      }

      await saveSession(
        resolvedUsername,
        accessToken,
        response.data?.expiresInSeconds ?? null,
        resolvedRole,
        refreshToken,
        response.data?.refreshExpiresInSeconds ?? null
      );

      return { type: 'Success', username: resolvedUsername, role: resolvedRole };
    } catch (error: any) {
      const status = error?.response?.status;
      if (status === 401) return { type: 'InvalidCredentials' };
      if (status === 429) return { type: 'RateLimited' };
      if (status) {
        return { type: 'Error', message: `Echec de connexion (HTTP ${status}) sur ${baseUrl}.` };
      }
      lastNetworkMessage = error?.message ? String(error.message) : 'Erreur reseau';
    }
  }

  return {
    type: 'Error',
    message: `Impossible de joindre le serveur (${lastNetworkMessage}). Adresses testees: ${Array.from(attempted).join(', ')}`,
  };
}

export async function getMfaSetup(): Promise<
  | { type: 'Success'; secret: string; otpauthUri: string; qrSvg: string | null }
  | { type: 'AuthExpired' }
  | { type: 'Error'; message: string }
> {
  try {
    const api = getAxiosInstance();
    const response = await api.post<MfaSetupResponse>('api/v1/account/mfa/setup', {});
    const secret = response.data?.secret?.trim();
    const otpauthUri = response.data?.otpauthUri?.trim();
    if (!secret || !otpauthUri) {
      return { type: 'Error', message: 'Impossible de recuperer la configuration MFA.' };
    }
    return { type: 'Success', secret, otpauthUri, qrSvg: response.data?.qrSvg?.trim() || null };
  } catch (error: any) {
    if (error?.response?.status === 401) {
      await clearSession();
      return { type: 'AuthExpired' };
    }
    return { type: 'Error', message: 'Impossible de recuperer la configuration MFA.' };
  }
}

export async function completeMfaSetup(code: string): Promise<AuthResult> {
  try {
    const api = getAxiosInstance();
    const response = await api.post<LoginResponse>('api/v1/account/mfa/enable', { code });
    const accessToken = response.data?.accessToken;
    const refreshToken = response.data?.refreshToken;
    if (!accessToken || !refreshToken) {
      return { type: 'Error', message: 'Activation MFA incomplete.' };
    }

    const username = response.data?.username?.trim() || (await getStoredUsername());
    const role = response.data?.role?.trim() || (await getStoredRole());
    await saveSession(
      username,
      accessToken,
      response.data?.expiresInSeconds ?? null,
      role,
      refreshToken,
      response.data?.refreshExpiresInSeconds ?? null
    );
    return { type: 'Success', username, role };
  } catch (error: any) {
    const status = error?.response?.status;
    const apiMessage = resolveApiMessage(error);
    if (status === 401) {
      await clearSession();
      return { type: 'InvalidCredentials' };
    }
    if (status === 400) {
      return { type: 'Error', message: apiMessage || 'Code MFA invalide.' };
    }
    if (status) {
      return { type: 'Error', message: apiMessage || `Activation MFA echouee (HTTP ${status}).` };
    }
    return { type: 'Error', message: `Impossible d'activer la MFA pour le moment (${error?.message || 'erreur reseau'}).` };
  }
}

export async function logout(): Promise<void> {
  const refreshToken = await getRefreshTokenIfValid();
  try {
    if (refreshToken) {
      const api = getAxiosInstance();
      await api.post('api/v1/auth/logout', { refreshToken });
    }
  } catch {
    // Best effort only.
  } finally {
    await clearSession();
  }
}
