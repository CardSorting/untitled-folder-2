import { AudioContextError } from '../../../types/errors';

export interface SystemAudioConfig {
  minWidth?: number;
  minHeight?: number;
  frameRate?: number;
}

export interface SystemAudioState {
  audioContext: AudioContext | null;
  mediaStream: MediaStream | null;
  analyser: AnalyserNode | null;
}

export class SystemAudioAdapter {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;

  constructor(private config: SystemAudioConfig = {
    minWidth: 1,
    minHeight: 1,
    frameRate: 1
  }) {}

  public async initialize(): Promise<void> {
    try {
      await this.checkBrowserSupport();
      await this.setupSystemAudio();
      await this.createAudioContext();
    } catch (error) {
      this.cleanup();
      throw this.normalizeError(error);
    }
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

  private async setupSystemAudio(): Promise<void> {
    try {
      this.mediaStream = await navigator.mediaDevices.getDisplayMedia({
        audio: true,
        video: {
          width: this.config.minWidth,
          height: this.config.minHeight,
          frameRate: this.config.frameRate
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

  public isActive(): boolean {
    return !!(
      this.audioContext &&
      this.mediaStream &&
      this.analyser &&
      this.audioContext.state !== 'closed'
    );
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getMediaStream(): MediaStream | null {
    return this.mediaStream;
  }

  public getAudioContext(): AudioContext | null {
    return this.audioContext;
  }
}
