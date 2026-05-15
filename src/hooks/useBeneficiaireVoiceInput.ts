import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import {
  RealtimeVoiceAssistantClient,
  VoiceClientState,
} from '../network/voiceAssistantClient';
import {
  isClearBeneficiaireCommand,
  normalizeBeneficiaireSpeech,
} from '../utils/speechText';

type BrowserSpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error?: string; message?: string }) => void) | null;
  onresult: ((event: {
    resultIndex: number;
    results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }>;
  }) => void) | null;
};

type SpeechRecognitionConstructor = new () => BrowserSpeechRecognition;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

type UseBeneficiaireVoiceInputOptions = {
  onText: (text: string) => void;
};

function getWebSpeechSupportIssue(): string | null {
  if (typeof window === 'undefined') {
    return 'La dictee vocale est indisponible ici.';
  }

  if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) {
    return "Votre navigateur ne supporte pas la dictee vocale.";
  }

  if (!window.isSecureContext) {
    return "Le micro du navigateur web demande HTTPS ou localhost. Ouvrez l'application mobile ou utilisez une URL securisee.";
  }

  return null;
}

function mapSpeechRecognitionError(error?: string, message?: string): string {
  if (error === 'not-allowed' || error === 'service-not-allowed') {
    return "Acces micro refuse. Sur telephone web, le navigateur exige HTTPS ou localhost pour la dictee.";
  }

  if (error === 'audio-capture') {
    return 'Aucun microphone disponible ou accessible sur cet appareil.';
  }

  return message || error || 'Erreur microphone.';
}

export function useBeneficiaireVoiceInput({ onText }: UseBeneficiaireVoiceInputOptions) {
  const [status, setStatus] = useState<VoiceClientState>('idle');
  const [message, setMessage] = useState('');
  const [transcript, setTranscript] = useState('');
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const nativeClientRef = useRef<RealtimeVoiceAssistantClient | null>(null);
  const manualStopRef = useRef(false);
  const speechErrorRef = useRef(false);
  const webSupportIssue = useMemo(() => {
    if (Platform.OS !== 'web') return null;
    return getWebSpeechSupportIssue();
  }, []);

  const isSupported = useMemo(() => {
    if (Platform.OS !== 'web') return true;
    return !webSupportIssue;
  }, [webSupportIssue]);

  const applySpeechText = useCallback((rawText: string) => {
    const normalized = normalizeBeneficiaireSpeech(rawText);
    setTranscript(normalized);

    if (!normalized) return;

    if (isClearBeneficiaireCommand(normalized)) {
      onText('');
      return;
    }

    onText(normalized);
  }, [onText]);

  const stop = useCallback(() => {
    manualStopRef.current = true;

    if (Platform.OS === 'web') {
      recognitionRef.current?.stop();
      setStatus('idle');
      setMessage('');
      return;
    }

    nativeClientRef.current?.stop();
  }, []);

  const startWebSpeech = useCallback(() => {
    const supportIssue = getWebSpeechSupportIssue();
    if (supportIssue) {
      setStatus('error');
      setMessage(supportIssue);
      return;
    }

    const SpeechRecognition = (window.SpeechRecognition ||
      window.webkitSpeechRecognition) as SpeechRecognitionConstructor;
    manualStopRef.current = false;
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'fr-FR';

    recognition.onstart = () => {
      speechErrorRef.current = false;
      setStatus('listening');
      setMessage('Ecoute en cours...');
    };

    recognition.onresult = (event) => {
      let text = '';
      for (let index = 0; index < event.results.length; index += 1) {
        text += event.results[index][0].transcript;
      }
      applySpeechText(text);
    };

    recognition.onerror = (event) => {
      speechErrorRef.current = true;
      setStatus('error');
      setMessage(mapSpeechRecognitionError(event.error, event.message));
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      if (!manualStopRef.current && !speechErrorRef.current) {
        setMessage('');
        setStatus('idle');
      }
    };

    try {
      recognition.start();
    } catch (error: any) {
      speechErrorRef.current = true;
      recognitionRef.current = null;
      setStatus('error');
      setMessage(mapSpeechRecognitionError(error?.name, error?.message));
    }
  }, [applySpeechText]);

  const startNativeSpeech = useCallback(async () => {
    manualStopRef.current = false;

    const client = new RealtimeVoiceAssistantClient({
      onState: (nextState, nextMessage) => {
        setStatus(nextState);
        setMessage(nextMessage || '');
      },
      onTranscript: (text) => {
        applySpeechText(text);
      },
      onError: (errorMessage) => {
        setStatus('error');
        setMessage(errorMessage);
      },
    });

    nativeClientRef.current = client;
    await client.start({ mode: 'dictation', language: 'fr' });
  }, [applySpeechText]);

  const start = useCallback(async () => {
    if (status === 'listening' || status === 'connecting' || status === 'processing') return;

    setMessage('');
    setTranscript('');

    try {
      if (Platform.OS === 'web') {
        startWebSpeech();
      } else {
        await startNativeSpeech();
      }
    } catch (error: any) {
      setStatus('error');
      setMessage(error?.message || 'Impossible de demarrer la dictee vocale.');
    }
  }, [startNativeSpeech, startWebSpeech, status]);

  const toggle = useCallback(() => {
    if (status === 'listening' || status === 'connecting') {
      stop();
      return;
    }
    void start();
  }, [start, status, stop]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      nativeClientRef.current?.dispose();
    };
  }, []);

  return {
    status,
    message,
    transcript,
    isListening: status === 'listening' || status === 'connecting',
    isSupported,
    supportMessage: webSupportIssue || '',
    start,
    stop,
    toggle,
  };
}
