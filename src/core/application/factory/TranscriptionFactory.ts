import { v4 as uuidv4 } from 'uuid';
import { AudioCapture } from '../../domain/entities/AudioCapture';
import { WebSocketConnection } from '../../domain/entities/WebSocketConnection';
import { TranscriptionService } from '../services/TranscriptionService';
import { BrowserSpeechAdapter } from '../../infrastructure/adapters/BrowserSpeechAdapter';
import { SystemAudioAdapter } from '../../infrastructure/adapters/SystemAudioAdapter';
import { ConnectionStateChanged } from '../../domain/events/ConnectionStateChanged';
import { IAudioCapture } from '../../domain/ports/IAudioCapture';
import { ITranscriptionProvider } from '../../domain/ports/IAudioCapture';

interface FactoryConfig {
  maxBufferSize?: number;
  maxRetries?: number;
  processingIntervalMs?: number;
  onConnectionStateChange?: (event: ConnectionStateChanged) => void;
}

export class TranscriptionFactory {
  private static instance: TranscriptionFactory;
  private audioCapture: AudioCapture | null = null;
  private webSocketConnection: WebSocketConnection | null = null;
  private transcriptionService: TranscriptionService | null = null;
  private browserSpeechAdapter: BrowserSpeechAdapter | null = null;
  private systemAudioAdapter: SystemAudioAdapter | null = null;

  private constructor() {}

  public static getInstance(): TranscriptionFactory {
    if (!TranscriptionFactory.instance) {
      TranscriptionFactory.instance = new TranscriptionFactory();
    }
    return TranscriptionFactory.instance;
  }

  public async initialize(config: FactoryConfig): Promise<TranscriptionService | null> {
    try {
      // Create base instances
      this.audioCapture = new AudioCapture(config.maxBufferSize);
      this.webSocketConnection = new WebSocketConnection(config);
      // Initialize adapters
      this.systemAudioAdapter = new SystemAudioAdapter();
      await this.systemAudioAdapter.initialize();

      this.browserSpeechAdapter = new BrowserSpeechAdapter(this.audioCapture);
      await this.browserSpeechAdapter.initialize();

      // Create and configure the transcription service with initialized adapters
      this.transcriptionService = new TranscriptionService(
        this.audioCapture,
        this.browserSpeechAdapter,
        this.webSocketConnection,
        config.processingIntervalMs
      );

      return this.transcriptionService;
    } catch (error) {
      console.error('Failed to initialize transcription system:', error);
      this.reset();
      return null;
    }
  }

  public getTranscriptionService(): TranscriptionService | null {
    return this.transcriptionService;
  }

  public getAudioCapture(): AudioCapture | null {
    return this.audioCapture;
  }

  public getWebSocketConnection(): WebSocketConnection | null {
    return this.webSocketConnection;
  }

  public reset(): void {
    if (this.transcriptionService) {
      this.transcriptionService.dispose();
    }
    if (this.webSocketConnection) {
      this.webSocketConnection.disconnect();
    }
    if (this.browserSpeechAdapter) {
      this.browserSpeechAdapter.dispose();
    }
    if (this.systemAudioAdapter) {
      this.systemAudioAdapter.cleanup();
    }

    this.transcriptionService = null;
    this.webSocketConnection = null;
    this.audioCapture = null;
    this.browserSpeechAdapter = null;
    this.systemAudioAdapter = null;
  }
}
