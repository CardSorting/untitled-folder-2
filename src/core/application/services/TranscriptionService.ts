import { v4 as uuidv4 } from 'uuid';
import { AudioCapture } from '../../domain/entities/AudioCapture';
import { WebSocketConnection, Message } from '../../domain/entities/WebSocketConnection';
import { StartCaptureCommand, StopCaptureCommand, SendTranscriptCommand } from '../commands/TranscriptionCommands';
import { BrowserSpeechAdapter } from '../../infrastructure/adapters/BrowserSpeechAdapter';
import { SystemAudioAdapter } from '../../infrastructure/adapters/SystemAudioAdapter';

export interface CommandResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}

export class TranscriptionService {
  private audioCapture: AudioCapture;
  private webSocketConnection: WebSocketConnection;
  private speechAdapter: BrowserSpeechAdapter;
  private systemAudioAdapter: SystemAudioAdapter;
  private readonly processingInterval: number;
  private processingTimer: NodeJS.Timeout | null = null;

  constructor(
    audioCapture: AudioCapture,
    webSocketConnection: WebSocketConnection,
    processingIntervalMs: number = 1000
  ) {
    this.audioCapture = audioCapture;
    this.webSocketConnection = webSocketConnection;
    this.processingInterval = processingIntervalMs;
    this.speechAdapter = new BrowserSpeechAdapter(audioCapture);
    this.systemAudioAdapter = new SystemAudioAdapter();
    this.setupErrorHandling();
  }

  private async initializeSystemAudio(): Promise<void> {
    try {
      await this.systemAudioAdapter.initialize();
      this.audioCapture.setSystemAudioState(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.audioCapture.setSystemAudioState(false, message);
      throw error;
    }
  }

  private setupErrorHandling(): void {
    this.speechAdapter.onError((error) => {
      this.audioCapture.stopCapture(error.message);
      // Stop speech recognition but keep WebSocket connection
      this.speechAdapter.stopRecognition();
    });
  }

  public async handleStartCapture(command: StartCaptureCommand): Promise<CommandResult> {
    try {
      if (this.audioCapture.isCapturing()) {
        return {
          success: false,
          error: 'Audio capture is already in progress'
        };
      }

      // Initialize system audio first
      await this.initializeSystemAudio();
      
      // Then start capture and recognition
      this.audioCapture.startCapture();
      this.speechAdapter.startRecognition();
      this.startTranscriptProcessing();

      return { success: true };
    } catch (error) {
      this.audioCapture.stopCapture(error instanceof Error ? error.message : 'Unknown error');
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to start capture'
      };
    }
  }

  public async handleStopCapture(command: StopCaptureCommand): Promise<CommandResult> {
    try {
      this.stopTranscriptProcessing();
      this.speechAdapter.stopRecognition();
      this.systemAudioAdapter.cleanup();
      this.audioCapture.stopCapture(command.reason);
      
      // Process any remaining transcripts
      await this.processUnprocessedTranscripts();
      
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to stop capture'
      };
    }
  }

  public async handleSendTranscript(command: SendTranscriptCommand): Promise<CommandResult<{ queued?: boolean }>> {
    try {
      if (!this.webSocketConnection.isConnected()) {
        // Queue message if disconnected
        const message: Message = {
          id: uuidv4(),
          content: command.content,
          timestamp: new Date(),
          metadata: {
            priority: command.priority,
            captureTimestamp: command.captureTimestamp
          }
        };
        
        this.webSocketConnection.enqueueMessage(message);
        return { 
          success: true,
          data: { queued: true }
        };
      }

      // Mark as processed in AudioCapture
      this.audioCapture.markTranscriptProcessed(command.captureTimestamp);
      
      return { 
        success: true,
        data: { queued: false }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send transcript'
      };
    }
  }

  private startTranscriptProcessing(): void {
    if (this.processingTimer === null) {
      this.processingTimer = setInterval(
        () => this.processUnprocessedTranscripts(),
        this.processingInterval
      );
    }
  }

  private stopTranscriptProcessing(): void {
    if (this.processingTimer !== null) {
      clearInterval(this.processingTimer);
      this.processingTimer = null;
    }
  }

  private async processUnprocessedTranscripts(): Promise<void> {
    const unprocessed = this.audioCapture.getUnprocessedTranscripts();
    
    for (const transcript of unprocessed) {
      await this.handleSendTranscript({
        type: 'SEND_TRANSCRIPT',
        content: transcript.content,
        captureTimestamp: transcript.timestamp,
        priority: 'NORMAL'
      });
    }
  }

  public dispose(): void {
    this.stopTranscriptProcessing();
    this.speechAdapter.dispose();
    this.systemAudioAdapter.cleanup();
  }

  public getAnalyser(): AnalyserNode | null {
    return this.systemAudioAdapter.getAnalyser();
  }

  public getAudioContext(): AudioContext | null {
    return this.systemAudioAdapter.getAudioContext();
  }

  public getMediaStream(): MediaStream | null {
    return this.systemAudioAdapter.getMediaStream();
  }
}
