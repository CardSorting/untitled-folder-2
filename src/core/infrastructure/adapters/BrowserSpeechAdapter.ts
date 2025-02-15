import { AudioCapture } from '../../domain/entities/AudioCapture';
import { TranscriptionError } from '../../../types/errors';
import { ITranscriptionProvider } from '../../domain/ports/IAudioCapture';

export class BrowserSpeechAdapter implements ITranscriptionProvider {
  private recognition: SpeechRecognition | null = null;
  private audioCapture: AudioCapture;
  private errorHandler?: (error: Error) => void;
  private transcriptHandler?: (text: string) => void;

  constructor(audioCapture: AudioCapture) {
    this.audioCapture = audioCapture;
  }

  public async initialize(): Promise<void> {
    this.validateBrowserSupport();
    this.initializeRecognition();
  }

  private validateBrowserSupport(): void {
    if (!window.SpeechRecognition && !window.webkitSpeechRecognition) {
      throw new TranscriptionError(
        'Speech recognition not supported',
        'Please use a supported browser like Chrome or Edge'
      );
    }
  }

  private initializeRecognition(): void {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.recognition = new SpeechRecognition();

    this.recognition.continuous = true;
    this.recognition.interimResults = true;

    this.recognition.onresult = this.handleRecognitionResult.bind(this);
    this.recognition.onerror = this.handleRecognitionError.bind(this);
  }

  private handleRecognitionResult(event: SpeechRecognitionEvent): void {
    let finalTranscript = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += transcript + ' ';
      }
    }

    if (finalTranscript && this.transcriptHandler) {
      this.transcriptHandler(finalTranscript.trim());
    }
  }

  private handleRecognitionError(event: SpeechRecognitionErrorEvent): void {
    if (!this.errorHandler) return;

    let errorMessage: string;
    let details: string;

    switch (event.error) {
      case 'no-speech':
        errorMessage = 'No speech detected';
        details = 'Please check your microphone and try speaking again';
        break;
      case 'aborted':
        errorMessage = 'Recognition aborted';
        details = 'Speech recognition was stopped';
        break;
      case 'audio-capture':
        errorMessage = 'Audio capture failed';
        details = 'Please check your microphone connection';
        break;
      case 'network':
        errorMessage = 'Network error';
        details = 'Please check your internet connection';
        break;
      case 'not-allowed':
        errorMessage = 'Microphone access denied';
        details = 'Please allow microphone access in your browser settings';
        break;
      case 'service-not-allowed':
        errorMessage = 'Speech recognition service denied';
        details = 'The speech recognition service is not available';
        break;
      default:
        errorMessage = 'Recognition error';
        details = event.error;
    }

    this.errorHandler(new TranscriptionError(errorMessage, details));
  }

  public async startRecognition(): Promise<void> {
    if (!this.recognition) {
      throw new TranscriptionError(
        'Recognition not initialized',
        'Speech recognition service was not properly initialized'
      );
    }

    try {
      this.recognition.start();
    } catch (error) {
      if (error instanceof Error) {
        // Handle the case where recognition is already started
        if (error.name === 'InvalidStateError') {
          this.stopRecognition();
          this.recognition.start();
        } else {
          throw new TranscriptionError('Failed to start recognition', error.message);
        }
      }
    }
  }

  public async stopRecognition(): Promise<void> {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (error) {
        // Ignore errors during stop, as the recognition might already be stopped
        console.error('Error stopping recognition:', error);
      }
    }
  }

  public onError(handler: (error: Error) => void): void {
    this.errorHandler = handler;
  }

  public onTranscript(handler: (text: string) => void): void {
    this.transcriptHandler = handler;
  }

  public dispose(): void {
    this.stopRecognition();
    this.recognition = null;
    this.errorHandler = undefined;
    this.transcriptHandler = undefined;
  }
}
