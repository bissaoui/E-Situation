import {
  getAxiosInstance,
  hasValidSession,
  clearSession,
  getAccessTokenIfValid,
  getApiBaseUrl,
} from './apiClient';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform, Alert } from 'react-native';

export type BeFileResult =
  | { type: 'Success' }
  | { type: 'AuthExpired' }
  | { type: 'NotFound' }
  | { type: 'Error'; message: string };

function extractFileName(contentDisposition: string | undefined): string {
  if (!contentDisposition) return 'document';
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
  if (utf8Match?.[1]) {
    try { return decodeURIComponent(utf8Match[1].trim()); } catch { }
  }
  const plainMatch = /filename="?([^";]+)"?/i.exec(contentDisposition);
  if (plainMatch?.[1]) return plainMatch[1].trim();
  return 'document';
}

export async function fetchAndOpenBeFile(
  situationId: string,
  beReference: string,
  onAuthExpired: () => void
): Promise<void> {
  const valid = await hasValidSession();
  if (!valid) { onAuthExpired(); return; }

  const token = await getAccessTokenIfValid();

  const tryFetch = async (url: string): Promise<BeFileResult> => {
    try {
      if (Platform.OS === 'web') {
        const api = getAxiosInstance();
        const response = await api.get<Blob>(url, { responseType: 'blob' });
        const fileName = normalizePdfFileName(
          extractFileName(response.headers?.['content-disposition']),
          beReference
        );
        const blobUrl = URL.createObjectURL(response.data);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileName;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 0);
        return { type: 'Success' };
      }
      const downloadResult = await FileSystem.downloadAsync(
        url,
        FileSystem.cacheDirectory + 'be_document',
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (downloadResult.status === 401) {
        await clearSession();
        return { type: 'AuthExpired' };
      }
      if (downloadResult.status === 404) return { type: 'NotFound' };
      if (downloadResult.status !== 200) return { type: 'Error', message: `HTTP ${downloadResult.status}` };

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(downloadResult.uri);
      } else {
        Alert.alert('Telecharge', `Fichier enregistre dans: ${downloadResult.uri}`);
      }
      return { type: 'Success' };
    } catch (error: any) {
      const status = error?.response?.status;
      if (status === 401) {
        await clearSession();
        return { type: 'AuthExpired' };
      }
      if (status === 404) return { type: 'NotFound' };
      if (status) return { type: 'Error', message: `HTTP ${status}` };
      return { type: 'Error', message: "Impossible de recuperer le fichier BE." };
    }
  };

  const base = getApiBaseUrl().replace(/\/$/, '');
  let result: BeFileResult = { type: 'NotFound' };

  if (situationId.trim()) {
    result = await tryFetch(`${base}/api/be-files/situation/${encodeURIComponent(situationId.trim())}?download=true`);
  }

  if (result.type === 'NotFound' && beReference.trim()) {
    result = await tryFetch(`${base}/api/be-files/${encodeURIComponent(beReference.trim())}?download=true`);
  }

  if (result.type === 'AuthExpired') { onAuthExpired(); return; }
  if (result.type === 'Error') { Alert.alert('Erreur', result.message); }
  if (result.type === 'NotFound') { Alert.alert('Introuvable', 'Document BE introuvable sur le serveur.'); }
}

function normalizePdfFileName(rawName: string | undefined, fallbackRef: string): string {
  const baseName = (rawName && rawName.trim()) || fallbackRef.trim() || 'document';
  return baseName.toLowerCase().endsWith('.pdf') ? baseName : `${baseName}.pdf`;
}
