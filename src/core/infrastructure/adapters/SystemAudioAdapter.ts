import { AudioContextError } from '../../../types/errors';
import { IAudioCapture, AudioConfig, AudioState } from '../../domain/ports/IAudioCapture';
import { DomainEvent } from '../../domain/events/TranscriptionEvents';

export class SystemAudioAdapter implements IAudioCapture {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private eventHandlers: ((event: DomainEvent) => void)[] = [];
  private isActive: boolean = false;
  private currentError: Error | undefined;

  constructor(private config: AudioConfig = {
    minWidth: 1,
    minHeight: 1,
    frameRate: 1
  }) {}

  public async initialize(config?: AudioConfig): Promise<void> {
    try {
      await this.checkBrowserSupport();
      await this.setupSystemAudio(config || this.config);
      await this.createAudioContext();
      this.isActive = true;
      this.currentError = undefined;
    } catch (error) {
      this.cleanup();
      this.currentError = this.normalizeError(error);
      throw this.currentError;
    }
  }

  public async start(): Promise<void> {
    if (!this.isActive) {
      await this.initialize();
    }
  }

  public async stop(): Promise<void> {
    this.cleanup();
    this.isActive = false;
  }

  public onStateChange(handler: (event: DomainEvent) => void): void {
    this.eventHandlers.push(handler);
  }

  public getState(): AudioState {
    return {
      isActive: this.isActive,
      error: this.currentError,
      metadata: {
        hasAudioContext: !!this.audioContext,
        hasMediaStream: !!this.mediaStream,
        hasAnalyser: !!this.analyser
      }
    };
  }

  private async checkBrowserSupport(): Promise<void> {
    if (!window.AudioContext && !window.webkitAudioContext) {
      throw new AudioContextError(
        'Audio processing is not supported',
        'Please use a modern browser'
      );
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new AudioContextError(
        'System audio capture is not supported',
        'Please use Chrome or Edge browser with screen sharing support'
      );
    }
  }

  private async setupSystemAudio(config: AudioConfig): Promise<void> {
    try {
      this.mediaStream = await navigator.mediaDevices.getDisplayMedia({
        audio: true,
        video: {
          width: config.minWidth,
          height: config.minHeight,
          frameRate: config.frameRate
        }
      });

      const audioTracks = this.mediaStream.getAudioTracks();
      if (audioTracks.length === 0) {
        throw new AudioContextError(
          'No audio track available',
          'Please ensure you select "Share audio" when choosing a window/tab'
        );
      }

      // Stop and remove video track since we only need audio
      const videoTracks = this.mediaStream.getVideoTracks();
      videoTracks.forEach(track => track.stop());
      videoTracks.forEach(track => this.mediaStream?.removeTrack(track));

    } catch (error) {
      throw this.normalizeError(error);
    }
  }

  private async createAudioContext(): Promise<void> {
    if (!this.mediaStream) {
      throw new AudioContextError(
        'No media stream available',
        'System audio stream not initialized'
      );
    }

    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    this.audioContext = new AudioContextConstructor();

    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    const source = this.audioContext.createMediaStreamSource(this.mediaStream);
    this.analyser = this.audioContext.createAnalyser();
    source.connect(this.analyser);
  }

  private normalizeError(error: unknown): Error {
    if (error instanceof Error) {
      switch (error.name) {
        case 'NotAllowedError':
          return new AudioContextError(
            'Screen sharing was denied',
            'Please allow screen sharing to capture system audio'
          );
        case 'NotSupportedError':
        case 'NotReadableError':
          return new AudioContextError(
            'System audio capture is not supported',
            'Please use Chrome or Edge browser and ensure you select "Share audio" when sharing'
          );
        default:
          return new AudioContextError(error.message, error.name);
      }
    }
    return new AudioContextError(
      'Unknown error during system audio setup',
      String(error)
    );
  }

  public cleanup(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }

    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
    }
    this.audioContext = null;

    if (this.analyser) {
      this.analyser.disconnect();
      this.analyser = null;
    }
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
}
