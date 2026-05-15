declare module 'react-native-live-audio-stream' {
  type LiveAudioStreamOptions = {
    sampleRate: number;
    channels: number;
    bitsPerSample: number;
    audioSource?: number;
    bufferSize?: number;
    wavFile?: string;
  };

  const LiveAudioStream: {
    init(options: LiveAudioStreamOptions): void;
    on(event: 'data', callback: (base64Chunk: string) => void): void;
    start(): void;
    stop(): void;
  };

  export default LiveAudioStream;
}

declare module 'react-native-tts' {
  const Tts: {
    speak(text: string): void;
    stop(): Promise<void> | void;
  };

  export default Tts;
}
