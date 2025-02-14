import { Message } from './index';

export interface IAudioCapture {
  startCapture: () => Promise<void>;
  stopCapture: () => void;
  isCapturing: boolean;
}

export interface ITranscriptionState {
  transcriptBuffer: string;
  lastSpeechTime: number | null;
  setTranscriptBuffer: (transcript: string) => void;
  setLastSpeechTime: (time: number | null) => void;
}

export interface IMessageHandler {
  messages: Message[];
  addMessage: (message: Message) => void;
  sendMessage: (content: string) => Promise<void>;
}

export interface IErrorHandler {
  error: string;
  status: string;
  setError: (error: string) => void;
  setStatus: (status: string) => void;
}

export interface IAudioService {
  createAudioContext: () => Promise<{
    audioContext: AudioContext;
    analyser: AnalyserNode;
    mediaStream: MediaStream;
  }>;
  cleanup: () => void;
}

export interface IApiService {
  sendMessage: (message: string) => Promise<string>;
  validateEnvironment: () => void;
}

export interface ITranscriptionService {
  startRecognition: () => void;
  stopRecognition: () => void;
  onTranscript: (handler: (transcript: string) => void) => void;
  onError: (handler: (error: Error) => void) => void;
}
