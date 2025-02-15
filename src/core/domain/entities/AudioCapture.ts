import { DomainEvent } from '../events/TranscriptionEvents';
import { IAudioCapture, AudioConfig, AudioState } from '../ports/IAudioCapture';

export interface CaptureState {
  isCapturing: boolean;
  startTime: Date | null;
  lastActivity: Date | null;
  error?: string;
  systemAudio: {
    hasSystemAudio: boolean;
    systemAudioError?: string;
  };
}

export class AudioStateChangedEvent implements DomainEvent {
  public readonly eventType: string;
  public readonly occurredAt: Date;

  constructor(
    type: 'SYSTEM_AUDIO_READY' | 'SYSTEM_AUDIO_ERROR' | 'CAPTURE_STATE_CHANGED',
    public readonly error?: string,
    public readonly details?: string
  ) {
    this.eventType = type;
    this.occurredAt = new Date();
  }
}

export interface TranscriptBuffer {
  content: string;
  timestamp: Date;
  processed: boolean;
}

export class AudioCapture implements IAudioCapture {
  private state: CaptureState;
  private transcriptionBuffer: TranscriptBuffer[];
  private readonly maxBufferSize: number;
  private eventHandlers: ((event: DomainEvent) => void)[] = [];
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;

  constructor(maxBufferSize: number = 100) {
    this.state = {
      isCapturing: false,
      startTime: null,
      lastActivity: null,
      error: undefined,
      systemAudio: {
        hasSystemAudio: false,
        systemAudioError: undefined
      }
    };
    this.transcriptionBuffer = [];
    this.maxBufferSize = maxBufferSize;
  }

  public onStateChange(handler: (event: DomainEvent) => void): void {
    this.eventHandlers.push(handler);
  }

  private emitEvent(
    type: 'SYSTEM_AUDIO_READY' | 'SYSTEM_AUDIO_ERROR' | 'CAPTURE_STATE_CHANGED',
    error?: string,
    details?: string
  ): void {
    const event = new AudioStateChangedEvent(type, error, details);
    this.eventHandlers.forEach(handler => handler(event));
  }

  public async initialize(config?: AudioConfig): Promise<void> {
    // Implementation will be added when integrating with system audio
  }

  public async start(): Promise<void> {
    if (!this.state.isCapturing) {
      const now = new Date();
      this.state = {
        ...this.state,
        isCapturing: true,
        startTime: now,
        lastActivity: now,
        error: undefined,
        systemAudio: {
          ...this.state.systemAudio,
          systemAudioError: undefined
        }
      };
      this.transcriptionBuffer = [];

      this.emitEvent('CAPTURE_STATE_CHANGED');
    }
  }

  public async stop(error?: string): Promise<void> {
    if (this.state.isCapturing) {
      const now = new Date();
      this.state = {
        ...this.state,
        isCapturing: false,
        error,
        lastActivity: now
      };

      this.emitEvent('CAPTURE_STATE_CHANGED', error);
    }
  }

  public setSystemAudioState(ready: boolean, error?: string): void {
    this.state = {
      ...this.state,
      systemAudio: {
        hasSystemAudio: ready,
        systemAudioError: error
      }
    };

    this.emitEvent(
      ready ? 'SYSTEM_AUDIO_READY' : 'SYSTEM_AUDIO_ERROR',
      error,
      error
    );
  }

  public hasSystemAudio(): boolean {
    return this.state.systemAudio.hasSystemAudio;
  }

  public updateActivity(): void {
    if (this.state.isCapturing) {
      this.state = {
        ...this.state,
        lastActivity: new Date()
      };
    }
  }

  public bufferTranscript(content: string): void {
    if (this.state.isCapturing) {
      const transcript: TranscriptBuffer = {
        content,
        timestamp: new Date(),
        processed: false
      };

      this.transcriptionBuffer.push(transcript);
      this.updateActivity();

      // Maintain buffer size limit
      if (this.transcriptionBuffer.length > this.maxBufferSize) {
        this.transcriptionBuffer = this.transcriptionBuffer.slice(-this.maxBufferSize);
      }
    }
  }

  public markTranscriptProcessed(timestamp: Date): void {
    const transcript = this.transcriptionBuffer.find(
      t => t.timestamp.getTime() === timestamp.getTime()
    );
    if (transcript) {
      transcript.processed = true;
    }
  }

  public getUnprocessedTranscripts(): ReadonlyArray<TranscriptBuffer> {
    return this.transcriptionBuffer.filter(t => !t.processed);
  }

  public isCapturing(): boolean {
    return this.state.isCapturing;
  }

  public getState(): AudioState {
    return {
      isActive: this.state.isCapturing,
      error: this.state.error ? new Error(this.state.error) : undefined,
      metadata: {
        hasSystemAudio: this.state.systemAudio.hasSystemAudio,
        systemAudioError: this.state.systemAudio.systemAudioError
      }
    };
  }

  public cleanup(): void {
    this.clearBuffer();
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
    }
    this.audioContext = null;
    this.mediaStream = null;
    this.analyser = null;
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getAudioContext(): AudioContext | null {
    return this.audioContext;
  }

  public getMediaStream(): MediaStream | null {
    return this.mediaStream;
  }

  public clearBuffer(): void {
    this.transcriptionBuffer = [];
  }

  public hasRecentActivity(thresholdMs: number): boolean {
    if (!this.state.lastActivity) return false;
    const now = new Date();
    return now.getTime() - this.state.lastActivity.getTime() < thresholdMs;
  }
}
