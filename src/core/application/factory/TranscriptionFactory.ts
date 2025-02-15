import { AudioCapture } from '../../domain/entities/AudioCapture';
import { WebSocketConnection } from '../../domain/entities/WebSocketConnection';
import { TranscriptionService } from '../services/TranscriptionService';
import { ConnectionStateChanged } from '../../domain/events/ConnectionStateChanged';

export interface TranscriptionFactoryConfig {
  maxBufferSize?: number;
  maxRetries?: number;
  processingIntervalMs?: number;
  onConnectionStateChange?: (event: ConnectionStateChanged) => void;
}

export class TranscriptionFactory {
  private static instance: TranscriptionFactory | null = null;
  private audioCapture: AudioCapture | null = null;
  private webSocketConnection: WebSocketConnection | null = null;
  private transcriptionService: TranscriptionService | null = null;

  private constructor() {}

  public static getInstance(): TranscriptionFactory {
    if (!TranscriptionFactory.instance) {
      TranscriptionFactory.instance = new TranscriptionFactory();
    }
    return TranscriptionFactory.instance;
  }

  public initialize(config: TranscriptionFactoryConfig = {}): TranscriptionService {
    // Create instances if they don't exist
    if (!this.audioCapture) {
      this.audioCapture = new AudioCapture(config.maxBufferSize || 100);
    }

    if (!this.webSocketConnection) {
      this.webSocketConnection = new WebSocketConnection(config.maxRetries || 5);
      
      if (config.onConnectionStateChange) {
        this.webSocketConnection.onStateChange(config.onConnectionStateChange);
      }
    }

    if (!this.transcriptionService) {
      this.transcriptionService = new TranscriptionService(
        this.audioCapture,
        this.webSocketConnection,
        config.processingIntervalMs || 1000
      );
    }

    return this.transcriptionService;
  }

  public reset(): void {
    if (this.transcriptionService) {
      this.transcriptionService.dispose();
      this.transcriptionService = null;
    }

    if (this.webSocketConnection) {
      this.webSocketConnection.clearMessageQueue();
    }

    if (this.audioCapture) {
      this.audioCapture.clearBuffer();
    }
  }

  public getAudioCapture(): AudioCapture | null {
    return this.audioCapture;
  }

  public getWebSocketConnection(): WebSocketConnection | null {
    return this.webSocketConnection;
  }

  public getTranscriptionService(): TranscriptionService | null {
    return this.transcriptionService;
  }
}
