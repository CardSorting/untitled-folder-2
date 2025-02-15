import { AudioContextError } from '../types/errors';
import { IAudioService } from '../types/interfaces';

export class AudioService implements IAudioService {
  private static instance: AudioService | null = null;
  
  public static getInstance(): AudioService {
    if (!AudioService.instance) {
      AudioService.instance = new AudioService();
    }
    return AudioService.instance;
  }

  private constructor() {}
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;

  public async createAudioContext(): Promise<{
    audioContext: AudioContext;
    analyser: AnalyserNode;
    mediaStream: MediaStream;
  }> {
    try {
      // Check browser support
      if (!window.AudioContext && !window.webkitAudioContext) {
        throw new AudioContextError(
          'Audio processing is not supported',
          'Please use a modern browser'
        );
      }

      // Check for display media support
      if (!navigator.mediaDevices?.getDisplayMedia) {
        throw new AudioContextError(
          'System audio capture is not supported',
          'Please use Chrome or Edge browser with screen sharing support'
        );
      }

      // Get system audio stream through display media
      try {
        // First try to get display media with audio
        this.mediaStream = await navigator.mediaDevices.getDisplayMedia({
          audio: true,
          video: {
            width: 1,
            height: 1,
            frameRate: 1
          }
        });

        // Ensure we got an audio track
        const audioTracks = this.mediaStream.getAudioTracks();
        if (audioTracks.length === 0) {
          throw new AudioContextError(
            'No audio track available',
            'Please ensure you select "Share audio" when choosing a window/tab'
          );
        }

        // Stop video track if it exists since we don't need it
        const videoTracks = this.mediaStream.getVideoTracks();
        videoTracks.forEach(track => track.stop());
        videoTracks.forEach(track => this.mediaStream?.removeTrack(track));

      } catch (err) {
        if (err instanceof Error) {
          if (err.name === 'NotAllowedError') {
            throw new AudioContextError(
              'Screen sharing was denied',
              'Please allow screen sharing to capture system audio'
            );
          } else if (err.name === 'NotSupportedError' || err.name === 'NotReadableError') {
            throw new AudioContextError(
              'System audio capture is not supported',
              'Please use Chrome or Edge browser and ensure you select "Share audio" when sharing'
            );
          }
        }
        throw err;
      }

      // Create audio context
      const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
      this.audioContext = new AudioContextConstructor();

      // Handle suspended state
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      // Create analyser node
      const source = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.analyser = this.audioContext.createAnalyser();
      source.connect(this.analyser);

      return {
        audioContext: this.audioContext,
        analyser: this.analyser,
        mediaStream: this.mediaStream
      };
    } catch (error) {
      let errorMessage = 'Failed to initialize audio capture';
      let details = '';

      if (error instanceof Error) {
        if (error.name === 'NotAllowedError') {
          errorMessage = 'System audio sharing was denied';
          details = 'Please allow system audio sharing and try again';
        } else if (error.name === 'NotFoundError') {
          errorMessage = 'No audio source found';
          details = 'Please ensure you have audio playback enabled';
        } else if (error.name === 'NotReadableError') {
          errorMessage = 'Could not access system audio';
          details = 'Please try closing other apps that might be using screen sharing';
        } else {
          details = error.message;
        }
      }

      throw new AudioContextError(errorMessage, details);
    }
  }

  public cleanup(): void {
    try {
      // Stop all tracks in the media stream
      if (this.mediaStream) {
        this.mediaStream.getTracks().forEach(track => track.stop());
        this.mediaStream = null;
      }

      // Close audio context if it's not already closed
      if (this.audioContext && this.audioContext.state !== 'closed') {
        this.audioContext.close();
      }
      this.audioContext = null;

      // Clear analyser
      if (this.analyser) {
        this.analyser.disconnect();
        this.analyser = null;
      }
    } catch (error) {
      console.error('Error during audio cleanup:', error);
      // Don't throw here as this is cleanup code
    }
  }

  public isContextActive(): boolean {
    return !!(
      this.audioContext &&
      this.mediaStream &&
      this.analyser &&
      this.audioContext.state !== 'closed'
    );
  }
}
