import { clearSession, getAxiosInstance, hasValidSession } from './apiClient';

export type ChangePasswordResult =
  | { type: 'Success'; message: string }
  | { type: 'AuthExpired' }
  | { type: 'RateLimited' }
  | { type: 'Forbidden' }
  | { type: 'Error'; message: string };

export type SimpleAccountActionResult =
  | { type: 'Success'; message: string }
  | { type: 'AuthExpired' }
  | { type: 'Error'; message: string };

export type MyDataExportResult =
  | { type: 'Success'; data: any }
  | { type: 'AuthExpired' }
  | { type: 'Error'; message: string };

function extractErrorMessage(data: any, fallback: string): string {
  if (!data || typeof data !== 'object') return fallback;
  const message = typeof data.message === 'string' ? data.message : '';
  const error = typeof data.error === 'string' ? data.error : '';
  if (message) return message;
  if (error) return error;
  return fallback;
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
    const response = await api.post('api/v1/account/password', {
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
      return { type: 'Error', message: extractErrorMessage(error?.response?.data, 'Echec de mise a jour du mot de passe.') };
    }
    return { type: 'Error', message: 'Impossible de changer le mot de passe. Verifiez la connexion serveur.' };
  }
}

export async function acknowledgePrivacy(version: string): Promise<SimpleAccountActionResult> {
  return performAccountAction('api/v1/account/privacy/acknowledge', { version }, 'Notice de confidentialite enregistree.');
}

export async function requestDeletion(reason: string): Promise<SimpleAccountActionResult> {
  return performAccountAction('api/v1/account/deletion-request', { reason }, 'Demande de suppression enregistree.');
}

export async function exportMyData(): Promise<MyDataExportResult> {
  const valid = await hasValidSession();
  if (!valid) return { type: 'AuthExpired' };

  try {
    const api = getAxiosInstance();
    const response = await api.get('api/v1/account/my-data/export');
    return { type: 'Success', data: response.data };
  } catch (error: any) {
    if (error?.response?.status === 401) {
      await clearSession();
      return { type: 'AuthExpired' };
    }
    return { type: 'Error', message: "Impossible d'exporter vos donnees pour le moment." };
  }
}

async function performAccountAction(
  path: string,
  payload: Record<string, unknown>,
  fallbackMessage: string
): Promise<SimpleAccountActionResult> {
  const valid = await hasValidSession();
  if (!valid) return { type: 'AuthExpired' };

  try {
    const api = getAxiosInstance();
    const response = await api.post(path, payload);
    const message =
      response?.data && typeof response.data.message === 'string'
        ? response.data.message
        : fallbackMessage;
    return { type: 'Success', message };
  } catch (error: any) {
    if (error?.response?.status === 401) {
      await clearSession();
      return { type: 'AuthExpired' };
    }
    return { type: 'Error', message: extractErrorMessage(error?.response?.data, fallbackMessage) };
  }
}
