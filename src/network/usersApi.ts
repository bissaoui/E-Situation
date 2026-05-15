import { clearSession, getAxiosInstance, hasValidSession } from './apiClient';

export type AdminUserRole = 'ADMIN' | 'USER' | 'DG' | 'DAF' | 'DDZA' | 'DDZO';

export type AdminUser = {
  id: number;
  username: string;
  role: AdminUserRole;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  mfaEnabled: boolean;
  privacyNoticeVersion: string | null;
  privacyNoticeAcceptedAt: string | null;
  deletionRequestedAt: string | null;
  deletionRequestReason: string | null;
};

export type AdminUserPayload = {
  username: string;
  role: AdminUserRole;
  password?: string;
};

type AdminUsersListResult =
  | { type: 'Success'; users: AdminUser[] }
  | { type: 'AuthExpired' }
  | { type: 'Forbidden' }
  | { type: 'RateLimited' }
  | { type: 'Error'; message: string };

type AdminUserMutationResult =
  | { type: 'Success'; user: AdminUser }
  | { type: 'AuthExpired' }
  | { type: 'Forbidden' }
  | { type: 'RateLimited' }
  | { type: 'Error'; message: string };

type AdminUserDeleteResult =
  | { type: 'Success' }
  | { type: 'AuthExpired' }
  | { type: 'Forbidden' }
  | { type: 'RateLimited' }
  | { type: 'Error'; message: string };

type RawAdminUser = Partial<AdminUser> & {
  role?: string;
};

function extractErrorMessage(error: any, fallback: string): string {
  const message = error?.response?.data?.message;
  const apiError = error?.response?.data?.error;
  if (typeof message === 'string' && message.trim()) return message.trim();
  if (typeof apiError === 'string' && apiError.trim()) return apiError.trim();
  if (typeof error?.message === 'string' && error.message.trim()) return error.message.trim();
  return fallback;
}

function toAdminUser(input: RawAdminUser): AdminUser {
  return {
    id: Number(input.id || 0),
    username: String(input.username || '').trim(),
    role: normalizeRole(input.role),
    failedLoginAttempts: Number(input.failedLoginAttempts || 0),
    lockedUntil: input.lockedUntil || null,
    mfaEnabled: !!input.mfaEnabled,
    privacyNoticeVersion: input.privacyNoticeVersion || null,
    privacyNoticeAcceptedAt: input.privacyNoticeAcceptedAt || null,
    deletionRequestedAt: input.deletionRequestedAt || null,
    deletionRequestReason: input.deletionRequestReason || null,
  };
}

function normalizeRole(role: string | undefined): AdminUserRole {
  const normalized = String(role || '')
    .trim()
    .toUpperCase()
    .replace(/^ROLE_/, '');

  if (
    normalized === 'ADMIN' ||
    normalized === 'USER' ||
    normalized === 'DG' ||
    normalized === 'DAF' ||
    normalized === 'DDZA' ||
    normalized === 'DDZO'
  ) {
    return normalized;
  }

  return 'USER';
}

export async function fetchAdminUsers(): Promise<AdminUsersListResult> {
  const valid = await hasValidSession();
  if (!valid) return { type: 'AuthExpired' };

  try {
    const api = getAxiosInstance();
    const response = await api.get<RawAdminUser[]>('api/v1/users');
    const users = Array.isArray(response.data) ? response.data.map(toAdminUser) : [];
    users.sort((left, right) => left.username.localeCompare(right.username, 'fr', { sensitivity: 'base' }));
    return { type: 'Success', users };
  } catch (error: any) {
    const status = error?.response?.status;
    if (status === 401) {
      await clearSession();
      return { type: 'AuthExpired' };
    }
    if (status === 403) return { type: 'Forbidden' };
    if (status === 429) return { type: 'RateLimited' };
    return {
      type: 'Error',
      message: extractErrorMessage(error, "Impossible de charger la liste des utilisateurs."),
    };
  }
}

export async function createAdminUser(payload: AdminUserPayload): Promise<AdminUserMutationResult> {
  const valid = await hasValidSession();
  if (!valid) return { type: 'AuthExpired' };

  try {
    const api = getAxiosInstance();
    const response = await api.post<RawAdminUser>('api/v1/users', payload);
    return { type: 'Success', user: toAdminUser(response.data || {}) };
  } catch (error: any) {
    const status = error?.response?.status;
    if (status === 401) {
      await clearSession();
      return { type: 'AuthExpired' };
    }
    if (status === 403) return { type: 'Forbidden' };
    if (status === 429) return { type: 'RateLimited' };
    return {
      type: 'Error',
      message: extractErrorMessage(error, "Impossible de creer l'utilisateur."),
    };
  }
}

export async function updateAdminUser(
  userId: number,
  payload: AdminUserPayload
): Promise<AdminUserMutationResult> {
  const valid = await hasValidSession();
  if (!valid) return { type: 'AuthExpired' };

  try {
    const api = getAxiosInstance();
    const response = await api.put<RawAdminUser>(`api/v1/users/${userId}`, payload);
    return { type: 'Success', user: toAdminUser(response.data || {}) };
  } catch (error: any) {
    const status = error?.response?.status;
    if (status === 401) {
      await clearSession();
      return { type: 'AuthExpired' };
    }
    if (status === 403) return { type: 'Forbidden' };
    if (status === 429) return { type: 'RateLimited' };
    return {
      type: 'Error',
      message: extractErrorMessage(error, "Impossible de modifier l'utilisateur."),
    };
  }
}

export async function resetAdminUserMfa(userId: number): Promise<AdminUserMutationResult> {
  const valid = await hasValidSession();
  if (!valid) return { type: 'AuthExpired' };

  try {
    const api = getAxiosInstance();
    const response = await api.post<RawAdminUser>(`api/v1/users/${userId}/mfa/reset`);
    return { type: 'Success', user: toAdminUser(response.data || {}) };
  } catch (error: any) {
    const status = error?.response?.status;
    if (status === 401) {
      await clearSession();
      return { type: 'AuthExpired' };
    }
    if (status === 403) return { type: 'Forbidden' };
    if (status === 429) return { type: 'RateLimited' };
    return {
      type: 'Error',
      message: extractErrorMessage(error, "Impossible de reinitialiser le QR code MFA."),
    };
  }
}

export async function deleteAdminUser(userId: number): Promise<AdminUserDeleteResult> {
  const valid = await hasValidSession();
  if (!valid) return { type: 'AuthExpired' };

  try {
    const api = getAxiosInstance();
    await api.delete(`api/v1/users/${userId}`);
    return { type: 'Success' };
  } catch (error: any) {
    const status = error?.response?.status;
    if (status === 401) {
      await clearSession();
      return { type: 'AuthExpired' };
    }
    if (status === 403) return { type: 'Forbidden' };
    if (status === 429) return { type: 'RateLimited' };
    return {
      type: 'Error',
      message: extractErrorMessage(error, "Impossible de supprimer l'utilisateur."),
    };
  }
}
