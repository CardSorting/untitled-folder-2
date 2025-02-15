import { DomainEvent } from '../events/TranscriptionEvents';

export interface AudioConfig {
  minWidth?: number;
  minHeight?: number;
  frameRate?: number;
}

export interface AudioState {
  isActive: boolean;
  error?: Error;
  metadata?: Record<string, unknown>;
}

export interface IAudioCapture {
  initialize(config?: AudioConfig): Promise<void>;
  start(): Promise<void>;
  stop(): Promise<void>;
  cleanup(): void;
  getState(): AudioState;
  getAnalyser(): AnalyserNode | null;
  getAudioContext(): AudioContext | null;
  getMediaStream(): MediaStream | null;
  onStateChange(handler: (event: DomainEvent) => void): void;
}

export interface ITranscriptionProvider {
  initialize(): Promise<void>;
  startRecognition(): Promise<void>;
  stopRecognition(): Promise<void>;
  dispose(): void;
  onTranscript(handler: (text: string) => void): void;
  onError(handler: (error: Error) => void): void;
}
