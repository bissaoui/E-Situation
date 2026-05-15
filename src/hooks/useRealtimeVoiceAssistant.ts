import { useCallback, useEffect, useRef, useState } from 'react';
import {
  RealtimeVoiceAssistantClient,
  speakWithNativeTts,
  VoiceClientState,
} from '../network/voiceAssistantClient';

export type VoiceChatMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
};

function createMessage(role: VoiceChatMessage['role'], text: string): VoiceChatMessage {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    role,
    text,
  };
}

export function useRealtimeVoiceAssistant() {
  const [messages, setMessages] = useState<VoiceChatMessage[]>([]);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [state, setState] = useState<VoiceClientState>('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const clientRef = useRef<RealtimeVoiceAssistantClient | null>(null);

  const addMessage = useCallback((role: VoiceChatMessage['role'], text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setMessages((current) => [...current, createMessage(role, clean)]);
  }, []);

  const stop = useCallback(() => {
    clientRef.current?.stop();
  }, []);

  const start = useCallback(async () => {
    if (state === 'connecting' || state === 'listening' || state === 'processing') return;

    const client = new RealtimeVoiceAssistantClient({
      onState: (nextState, message) => {
        setState(nextState);
        setStatusMessage(message || '');
      },
      onTranscript: (text, isFinal) => {
        setLiveTranscript(text);
        if (isFinal) {
          addMessage('user', text);
          setLiveTranscript('');
        }
      },
      onAssistant: (text) => {
        addMessage('assistant', text);
        void speakWithNativeTts(text);
      },
      onError: (message) => {
        setState('error');
        setStatusMessage(message);
        addMessage('system', message);
      },
    });

    clientRef.current = client;
    await client.start({ mode: 'conversation', language: 'fr' });
  }, [addMessage, state]);

  const toggle = useCallback(() => {
    if (state === 'connecting' || state === 'listening') {
      stop();
      return;
    }
    void start();
  }, [start, state, stop]);

  const clear = useCallback(() => {
    setMessages([]);
    setLiveTranscript('');
    setStatusMessage('');
    setState('idle');
  }, []);

  useEffect(() => {
    return () => {
      clientRef.current?.dispose();
    };
  }, []);

  return {
    messages,
    liveTranscript,
    state,
    statusMessage,
    isListening: state === 'connecting' || state === 'listening',
    start,
    stop,
    toggle,
    clear,
  };
}
