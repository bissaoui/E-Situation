import { clearSession, getAxiosInstance, hasValidSession } from './apiClient';

export type ChangePasswordResult =
  | { type: 'Success'; message: string }
  | { type: 'AuthExpired' }
  | { type: 'RateLimited' }
  | { type: 'Forbidden' }
  | { type: 'Error'; message: string };

function extractErrorMessage(data: any): string {
  if (!data || typeof data !== 'object') return 'Echec de mise a jour du mot de passe.';
  const field = typeof data.field === 'string' ? data.field : '';
  const message = typeof data.message === 'string' ? data.message : '';
  const error = typeof data.error === 'string' ? data.error : '';

  if (field && message) return `${field}: ${message}`;
  if (message) return message;
  if (error) return error;
  return 'Echec de mise a jour du mot de passe.';
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
  confirmNewPassword: string
): Promise<ChangePasswordResult> {
  const valid = await hasValidSession();
  if (!valid) return { type: 'AuthExpired' };

  try {
    const api = getAxiosInstance();
    const response = await api.post('api/account/password', {
      currentPassword,
      newPassword,
      confirmNewPassword,
    });

    const message =
      response?.data && typeof response.data.message === 'string'
        ? (response.data.message === 'Password updated successfully'
          ? 'Mot de passe mis a jour avec succes'
          : response.data.message)
        : 'Mot de passe mis a jour avec succes';

    return { type: 'Success', message };
  } catch (error: any) {
    const status = error?.response?.status;
    if (status === 401) {
      await clearSession();
      return { type: 'AuthExpired' };
    }
    if (status === 429) return { type: 'RateLimited' };
    if (status === 403) return { type: 'Forbidden' };
    if (status === 400) {
      return { type: 'Error', message: extractErrorMessage(error?.response?.data) };
    }
    return { type: 'Error', message: 'Impossible de changer le mot de passe. Verifiez la connexion serveur.' };
  }
}
