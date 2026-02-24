import { getAxiosInstance, hasValidSession, clearSession } from './apiClient';
import { API_BASE_URL } from '../constants/api';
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

  const token = await (await import('./apiClient')).getAccessTokenIfValid();

  const tryFetch = async (url: string): Promise<BeFileResult> => {
    try {
      if (Platform.OS === 'web') {
        window.open(url, '_blank');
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
        Alert.alert('Downloaded', `File saved to: ${downloadResult.uri}`);
      }
      return { type: 'Success' };
    } catch {
      return { type: 'Error', message: 'Cannot fetch BE file.' };
    }
  };

  const base = API_BASE_URL.replace(/\/$/, '');
  let result: BeFileResult = { type: 'NotFound' };

  if (situationId.trim()) {
    result = await tryFetch(`${base}/api/be-files/situation/${encodeURIComponent(situationId.trim())}?download=true`);
  }

  if (result.type === 'NotFound' && beReference.trim()) {
    result = await tryFetch(`${base}/api/be-files/${encodeURIComponent(beReference.trim())}?download=true`);
  }

  if (result.type === 'AuthExpired') { onAuthExpired(); return; }
  if (result.type === 'Error') { Alert.alert('Error', result.message); }
  if (result.type === 'NotFound') { Alert.alert('Not Found', 'BE document not found on server.'); }
}
