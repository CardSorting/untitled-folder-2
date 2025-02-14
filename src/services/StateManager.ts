import { Message } from '../types';

export class StateManager {
  private static instance: StateManager | null = null;
  private messages: Message[] = [];
  private status: string = 'Ready to capture system audio';
  private error: string = '';
  private transcriptBuffer: string = '';
  private lastSpeechTime: number | null = null;

  public static getInstance(): StateManager {
    if (!StateManager.instance) {
      StateManager.instance = new StateManager();
    }
    return StateManager.instance;
  }

  private constructor() {}

  // Message methods
  public addMessage(message: Message): void {
    this.messages = [...this.messages, message];
  }

  public getMessages(): Message[] {
    return this.messages;
  }

  // Status methods
  public setStatus(status: string): void {
    this.status = status;
  }

  public getStatus(): string {
    return this.status;
  }

  // Error methods
  public setError(error: string): void {
    this.error = error;
  }

  public getError(): string {
    return this.error;
  }

  public clearError(): void {
    this.error = '';
  }

  // Transcript methods
  public setTranscriptBuffer(transcript: string): void {
    this.transcriptBuffer = transcript;
  }

  public getTranscriptBuffer(): string {
    return this.transcriptBuffer;
  }

  public clearTranscriptBuffer(): void {
    this.transcriptBuffer = '';
  }

  // Speech time methods
  public setLastSpeechTime(time: number | null): void {
    this.lastSpeechTime = time;
  }

  public getLastSpeechTime(): number | null {
    return this.lastSpeechTime;
  }

  // Reset all state
  public reset(): void {
    this.messages = [];
    this.status = 'Ready to capture system audio';
    this.error = '';
    this.transcriptBuffer = '';
    this.lastSpeechTime = null;
  }
}
