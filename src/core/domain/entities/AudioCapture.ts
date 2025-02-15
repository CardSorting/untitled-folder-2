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

export interface AudioCaptureEvent {
  type: 'SYSTEM_AUDIO_READY' | 'SYSTEM_AUDIO_ERROR' | 'CAPTURE_STATE_CHANGED';
  timestamp: Date;
  error?: string;
  details?: string;
}

export interface TranscriptBuffer {
  content: string;
  timestamp: Date;
  processed: boolean;
}

export class AudioCapture {
  private state: CaptureState;
  private transcriptionBuffer: TranscriptBuffer[];
  private readonly maxBufferSize: number;
  private eventHandlers: ((event: AudioCaptureEvent) => void)[] = [];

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

  public onEvent(handler: (event: AudioCaptureEvent) => void): void {
    this.eventHandlers.push(handler);
  }

  private emitEvent(event: AudioCaptureEvent): void {
    this.eventHandlers.forEach(handler => handler(event));
  }

  public startCapture(): void {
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

      this.emitEvent({
        type: 'CAPTURE_STATE_CHANGED',
        timestamp: now
      });
    }
  }

  public stopCapture(error?: string): void {
    if (this.state.isCapturing) {
      const now = new Date();
      this.state = {
        ...this.state,
        isCapturing: false,
        error,
        lastActivity: now
      };

      this.emitEvent({
        type: 'CAPTURE_STATE_CHANGED',
        timestamp: now,
        error
      });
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

    this.emitEvent({
      type: ready ? 'SYSTEM_AUDIO_READY' : 'SYSTEM_AUDIO_ERROR',
      timestamp: new Date(),
      error,
      details: error
    });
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

  public getState(): Readonly<CaptureState> {
    return { ...this.state };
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
