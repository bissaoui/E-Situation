import { Platform } from 'react-native';

const runtimeEnv = globalThis as typeof globalThis & {
  process?: { env?: Record<string, string | undefined> };
};

const configuredWsUrl = runtimeEnv.process?.env?.EXPO_PUBLIC_VOICE_WS_URL?.trim();
const configuredWsUrls = runtimeEnv.process?.env?.EXPO_PUBLIC_VOICE_WS_URL_CANDIDATES
  ?.split(',')
  .map((value: string) => value.trim())
  .filter(Boolean) || [];

export const VOICE_SAMPLE_RATE = 16000;
export const VOICE_CHUNK_MS = 100;
export const VOICE_CHANNELS = 1;

const defaultVoiceWsUrls = Platform.OS === 'android'
  ? [
      'ws://10.0.2.2:8000/ws',
      'ws://172.16.2.14:8000/ws',
      'ws://172.16.2.35:8000/ws',
      'ws://172.16.2.40:8000/ws',
      'ws://192.168.137.1:8000/ws',
      'ws://localhost:8000/ws',
    ]
  : ['ws://localhost:8000/ws'];

function uniqueUrls(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const clean = value.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }

  return result;
}

export const VOICE_WS_URL_CANDIDATES = uniqueUrls([
  configuredWsUrl || '',
  ...configuredWsUrls,
  ...defaultVoiceWsUrls,
]);

export const VOICE_WS_URL = VOICE_WS_URL_CANDIDATES[0];
