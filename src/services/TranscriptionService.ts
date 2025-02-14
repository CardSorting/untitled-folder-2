import { TranscriptionError } from '../types/errors';
import { ITranscriptionService } from '../types/interfaces';

export class TranscriptionService implements ITranscriptionService {
  private static instance: TranscriptionService | null = null;
  private recognition: SpeechRecognition | null = null;
  private transcriptHandler: ((transcript: string) => void) | null = null;
  private errorHandler: ((error: Error) => void) | null = null;

  public static getInstance(): TranscriptionService {
    if (!TranscriptionService.instance) {
      TranscriptionService.instance = new TranscriptionService();
    }
    return TranscriptionService.instance;
  }

  private constructor() {
    this.validateBrowserSupport();
    this.initializeRecognition();
  }

  private validateBrowserSupport(): void {
    if (!window.SpeechRecognition && !window.webkitSpeechRecognition) {
      throw new TranscriptionError(
        'Speech recognition is not supported',
        'Please use Chrome or Edge browser'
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
    if (!this.transcriptHandler) return;

    let interimTranscript = '';
    let finalTranscript = '';

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += transcript + ' ';
      } else {
        interimTranscript += transcript;
      }
    }

    if (finalTranscript) {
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

  public startRecognition(): void {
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

  public stopRecognition(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (error) {
        // Ignore errors during stop, as the recognition might already be stopped
        console.error('Error stopping recognition:', error);
      }
    }
  }

  public onTranscript(handler: (transcript: string) => void): void {
    this.transcriptHandler = handler;
  }

  public onError(handler: (error: Error) => void): void {
    this.errorHandler = handler;
  }
}
