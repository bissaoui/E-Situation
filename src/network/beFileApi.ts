import {
  getAxiosInstance,
  hasValidSession,
  clearSession,
  getAccessTokenOrRefresh,
  forceRefreshAccessToken,
  getApiBaseUrl,
} from './apiClient';
import * as FileSystem from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Sharing from 'expo-sharing';
import { Platform, Alert, Linking } from 'react-native';

const ANDROID_FLAG_GRANT_READ_URI_PERMISSION = 1;

export type BeFileResult =
  | { type: 'Success' }
  | { type: 'AuthExpired' }
  | { type: 'NotFound' }
  | { type: 'Error'; message: string };

export type BeDownloadPhase = 'preparing' | 'downloading' | 'opening';

export interface BeDownloadStatus {
  phase: BeDownloadPhase;
  bytesWritten: number;
  totalBytes: number | null;
  progress: number | null;
  startedAtMs: number;
  elapsedMs: number;
  estimatedRemainingMs: number | null;
}

interface FetchBeFileOptions {
  onProgress?: (status: BeDownloadStatus) => void;
}

interface BeFileMetadataResponse {
  fileName?: string | null;
  contentLength?: number | string | null;
  source?: string | null;
}

interface BeFileProgressResponse {
  bytesWritten?: number | string | null;
  totalBytes?: number | string | null;
  done?: boolean | null;
  error?: string | null;
}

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

function getHeaderValue(
  headers: Record<string, string> | undefined,
  headerName: string
): string | undefined {
  if (!headers) return undefined;
  const match = Object.entries(headers).find(([key]) => key.toLowerCase() === headerName.toLowerCase());
  return match?.[1];
}

function buildCacheFileUri(rawName: string | undefined, fallbackRef: string): string {
  const safeFileName = normalizePdfFileName(rawName, fallbackRef).replace(/[^a-zA-Z0-9._-]+/g, '_');
  return `${FileSystem.cacheDirectory}${safeFileName}`;
}

function getFetchHeaderValue(headers: Headers, headerName: string): string | undefined {
  const value = headers.get(headerName);
  return value == null ? undefined : value;
}

function createDownloadId(): string {
  const webCrypto = typeof crypto !== 'undefined' ? crypto : null;
  if (webCrypto && 'randomUUID' in webCrypto) {
    return `be_${webCrypto.randomUUID()}`;
  }
  return `be_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
}

function appendQueryParam(url: string, key: string, value: string): string {
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
}

async function openDownloadedPdf(downloadUri: string): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      const contentUri = await FileSystem.getContentUriAsync(downloadUri);
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: contentUri,
        flags: ANDROID_FLAG_GRANT_READ_URI_PERMISSION,
        type: 'application/pdf',
      });
      return true;
    }

    if (Platform.OS === 'ios') {
      await Linking.openURL(downloadUri);
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

function buildProgressSnapshot(
  phase: BeDownloadPhase,
  startedAtMs: number,
  bytesWritten: number,
  totalBytesRaw: number | null
): BeDownloadStatus {
  const elapsedMs = Math.max(0, Date.now() - startedAtMs);
  const totalBytes = totalBytesRaw && totalBytesRaw > 0 ? totalBytesRaw : null;
  const safeWritten = Math.max(0, bytesWritten);
  const progress = totalBytes ? Math.min(1, safeWritten / totalBytes) : null;

  let estimatedRemainingMs: number | null = null;
  if (progress !== null && safeWritten > 0 && totalBytes && safeWritten < totalBytes) {
    const bytesPerMs = safeWritten / Math.max(1, elapsedMs);
    if (bytesPerMs > 0) {
      estimatedRemainingMs = Math.max(0, Math.round((totalBytes - safeWritten) / bytesPerMs));
    }
  }

  return {
    phase,
    bytesWritten: safeWritten,
    totalBytes,
    progress,
    startedAtMs,
    elapsedMs,
    estimatedRemainingMs,
  };
}

function emitProgress(
  onProgress: FetchBeFileOptions['onProgress'],
  phase: BeDownloadPhase,
  startedAtMs: number,
  bytesWritten: number,
  totalBytesRaw: number | null
) {
  onProgress?.(buildProgressSnapshot(phase, startedAtMs, bytesWritten, totalBytesRaw));
}

function parseMetadataContentLength(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function parseProgressBytes(raw: unknown): number {
  const parsed = parseMetadataContentLength(raw);
  return parsed ?? 0;
}

function startServerProgressPolling(
  downloadId: string,
  startedAtMs: number,
  fallbackTotalBytes: number | null,
  onProgress: FetchBeFileOptions['onProgress']
): () => void {
  let stopped = false;
  const api = getAxiosInstance();

  const poll = async () => {
    if (stopped) return;
    try {
      const response = await api.get<BeFileProgressResponse>(
        `api/v1/be-files/download-progress/${encodeURIComponent(downloadId)}`
      );
      if (stopped) return;
      const totalBytes = parseMetadataContentLength(response.data?.totalBytes) ?? fallbackTotalBytes;
      const bytesWritten = parseProgressBytes(response.data?.bytesWritten);
      emitProgress(
        onProgress,
        response.data?.done ? 'opening' : 'downloading',
        startedAtMs,
        bytesWritten,
        totalBytes
      );
    } catch {
      // The progress entry may not exist during the first few milliseconds of a download.
    }
  };

  const timer = setInterval(poll, 500);
  void poll();

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

async function fetchBeFileMetadata(
  situationId: string,
  beReference: string
): Promise<number | null> {
  const api = getAxiosInstance();
  const attempts: string[] = [];

  if (situationId.trim()) {
    attempts.push(`api/v1/be-files/situation/${encodeURIComponent(situationId.trim())}/metadata`);
  }
  if (beReference.trim()) {
    attempts.push(`api/v1/be-files/${encodeURIComponent(beReference.trim())}/metadata`);
  }

  for (const path of attempts) {
    try {
      const response = await api.get<BeFileMetadataResponse>(path);
      const contentLength = parseMetadataContentLength(response.data?.contentLength);
      if (contentLength) return contentLength;
    } catch (error: any) {
      const status = error?.response?.status;
      if (status === 401) {
        await clearSession();
        return null;
      }
      if (status === 404) continue;
    }
  }

  return null;
}

export async function fetchAndOpenBeFile(
  situationId: string,
  beReference: string,
  onAuthExpired: () => void,
  options?: FetchBeFileOptions
): Promise<void> {
  const valid = await hasValidSession();
  if (!valid) { onAuthExpired(); return; }

  const startedAtMs = Date.now();
  const metadataTotalBytes = await fetchBeFileMetadata(situationId, beReference);
  emitProgress(options?.onProgress, 'preparing', startedAtMs, 0, metadataTotalBytes);

  const tryFetch = async (url: string, retryAfterRefresh = true): Promise<BeFileResult> => {
    const downloadId = createDownloadId();
    const requestUrl = appendQueryParam(url, 'downloadId', downloadId);
    const stopServerProgressPolling = startServerProgressPolling(
      downloadId,
      startedAtMs,
      metadataTotalBytes,
      options?.onProgress
    );

    try {
      const token = await getAccessTokenOrRefresh();
      if (Platform.OS === 'web') {
        let lastBytesWritten = 0;
        let lastTotalBytes: number | null = metadataTotalBytes;
        emitProgress(options?.onProgress, 'downloading', startedAtMs, 0, metadataTotalBytes);
        const response = await fetch(requestUrl, {
          method: 'GET',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        if (response.status === 401) {
          if (retryAfterRefresh) {
            const refreshedToken = await forceRefreshAccessToken();
            if (refreshedToken) {
              return tryFetch(url, false);
            }
          }
          await clearSession();
          return { type: 'AuthExpired' };
        }
        if (response.status === 404) return { type: 'NotFound' };
        if (!response.ok) return { type: 'Error', message: `HTTP ${response.status}` };

        const contentLengthHeader = getFetchHeaderValue(response.headers, 'content-length');
        const contentLength = contentLengthHeader ? Number(contentLengthHeader) : NaN;
        if (Number.isFinite(contentLength) && contentLength > 0) {
          lastTotalBytes = contentLength;
        }

        let blob: Blob;
        if (response.body) {
          const reader = response.body.getReader();
          const chunks: ArrayBuffer[] = [];

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!value) continue;
            chunks.push(value.slice().buffer);
            lastBytesWritten += value.byteLength;
            emitProgress(
              options?.onProgress,
              'downloading',
              startedAtMs,
              lastBytesWritten,
              lastTotalBytes
            );
          }
          blob = new Blob(chunks, { type: 'application/pdf' });
        } else {
          blob = await response.blob();
        }

        const blobSize = blob.size;
        if (blobSize > 0) {
          lastBytesWritten = Math.max(lastBytesWritten, blobSize);
          if (!lastTotalBytes) {
            lastTotalBytes = blobSize;
          }
        }
        emitProgress(
          options?.onProgress,
          'downloading',
          startedAtMs,
          lastBytesWritten,
          lastTotalBytes
        );
        const fileName = normalizePdfFileName(
          extractFileName(getFetchHeaderValue(response.headers, 'content-disposition')),
          beReference
        );
        const blobUrl = URL.createObjectURL(blob);
        emitProgress(
          options?.onProgress,
          'opening',
          startedAtMs,
          lastBytesWritten,
          lastTotalBytes
        );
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

      const fallbackRef = beReference || 'be_document';
      const tempDestinationUri = buildCacheFileUri('be_document.pdf', fallbackRef);
      let lastBytesWritten = 0;
      let lastTotalBytes: number | null = null;
      const downloadResumable = FileSystem.createDownloadResumable(
        requestUrl,
        tempDestinationUri,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} },
        (data) => {
          lastBytesWritten = data.totalBytesWritten;
          lastTotalBytes = data.totalBytesExpectedToWrite > 0 ? data.totalBytesExpectedToWrite : metadataTotalBytes;
          emitProgress(
            options?.onProgress,
            'downloading',
            startedAtMs,
            data.totalBytesWritten,
            data.totalBytesExpectedToWrite > 0 ? data.totalBytesExpectedToWrite : metadataTotalBytes
          );
        }
      );
      const downloadResult = await downloadResumable.downloadAsync();
      if (!downloadResult) return { type: 'Error', message: 'Telechargement annule.' };
      if (downloadResult.status === 401) {
        if (retryAfterRefresh) {
          const refreshedToken = await forceRefreshAccessToken();
          if (refreshedToken) {
            return tryFetch(url, false);
          }
        }
        await clearSession();
        return { type: 'AuthExpired' };
      }
      if (downloadResult.status === 404) return { type: 'NotFound' };
      if (downloadResult.status !== 200) return { type: 'Error', message: `HTTP ${downloadResult.status}` };

      const resolvedFileName = normalizePdfFileName(
        extractFileName(getHeaderValue(downloadResult.headers, 'content-disposition')),
        fallbackRef
      );
      const resolvedUri = buildCacheFileUri(resolvedFileName, fallbackRef);
      let localUri = downloadResult.uri;

      if (resolvedUri !== downloadResult.uri) {
        try {
          await FileSystem.moveAsync({ from: downloadResult.uri, to: resolvedUri });
          localUri = resolvedUri;
        } catch {
          localUri = downloadResult.uri;
        }
      }

      const downloadedSize = downloadResult.headers
        ? Number(getHeaderValue(downloadResult.headers, 'content-length') || '')
        : NaN;
      const openingBytes = lastBytesWritten > 0 ? lastBytesWritten : (Number.isFinite(downloadedSize) ? downloadedSize : 0);
      const openingTotal = lastTotalBytes ?? metadataTotalBytes ?? (Number.isFinite(downloadedSize) ? downloadedSize : null);
      emitProgress(
        options?.onProgress,
        'opening',
        startedAtMs,
        openingBytes,
        openingTotal
      );
      const opened = await openDownloadedPdf(localUri);
      if (opened) {
        return { type: 'Success' };
      }

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(localUri);
      } else {
        Alert.alert('Telecharge', `Fichier enregistre dans: ${localUri}`);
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
    } finally {
      stopServerProgressPolling();
    }
  };

  const base = getApiBaseUrl().replace(/\/$/, '');
  let result: BeFileResult = { type: 'NotFound' };

  if (situationId.trim()) {
    result = await tryFetch(`${base}/api/v1/be-files/situation/${encodeURIComponent(situationId.trim())}?download=true`);
  }

  if (result.type === 'NotFound' && beReference.trim()) {
    result = await tryFetch(`${base}/api/v1/be-files/${encodeURIComponent(beReference.trim())}?download=true`);
  }

  if (result.type === 'AuthExpired') { onAuthExpired(); return; }
  if (result.type === 'Error') { Alert.alert('Erreur', result.message); }
  if (result.type === 'NotFound') { Alert.alert('Introuvable', 'Document BE introuvable sur le serveur.'); }
}

function normalizePdfFileName(rawName: string | undefined, fallbackRef: string): string {
  const baseName = (rawName && rawName.trim()) || fallbackRef.trim() || 'document';
  return baseName.toLowerCase().endsWith('.pdf') ? baseName : `${baseName}.pdf`;
}
