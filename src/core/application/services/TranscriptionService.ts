import { v4 as uuidv4 } from 'uuid';
import { IAudioCapture } from '../../domain/ports/IAudioCapture';
import { ITranscriptionProvider } from '../../domain/ports/IAudioCapture';
import { WebSocketConnection, Message } from '../../domain/entities/WebSocketConnection';
import { 
  CommandBus,
  InMemoryCommandBus,
  StartTranscriptionCommand,
  StopTranscriptionCommand,
  ProcessTranscriptCommand
} from '../commands/TranscriptionCommands';
import {
  StartTranscriptionHandler,
  StopTranscriptionHandler,
  ProcessTranscriptHandler
} from '../handlers/TranscriptionCommandHandlers';
import { DomainEvent } from '../../domain/events/TranscriptionEvents';

export interface ServiceResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}

export class TranscriptionService {
  private readonly commandBus: CommandBus;
  private readonly sessionId: string;
  private processingTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly audioCapture: IAudioCapture,
    private readonly transcriptionProvider: ITranscriptionProvider,
    private readonly webSocketConnection: WebSocketConnection,
    private readonly processingInterval: number = 1000
  ) {
    this.sessionId = uuidv4();
    this.commandBus = new InMemoryCommandBus();
    this.setupCommandHandlers();
    this.setupEventHandling();
  }

  private setupCommandHandlers(): void {
    const eventEmitter = this.handleDomainEvent.bind(this);

    this.commandBus.register(
      'START_TRANSCRIPTION',
      new StartTranscriptionHandler(
        this.audioCapture,
        this.transcriptionProvider,
        eventEmitter
      )
    );

    this.commandBus.register(
      'STOP_TRANSCRIPTION',
      new StopTranscriptionHandler(
        this.audioCapture,
        this.transcriptionProvider,
        eventEmitter
      )
    );

    this.commandBus.register(
      'PROCESS_TRANSCRIPT',
      new ProcessTranscriptHandler(eventEmitter)
    );
  }

  private setupEventHandling(): void {
    this.transcriptionProvider.onTranscript((content: string) => {
      this.handleTranscript(content);
    });

    this.transcriptionProvider.onError((error: Error) => {
      this.handleError(error);
    });
  }

  private handleDomainEvent(event: DomainEvent): void {
    // Handle domain events, potentially emitting them to subscribers
    console.log('Domain event:', event);
  }

  public async startTranscription(): Promise<ServiceResult> {
    try {
      const command = new StartTranscriptionCommand(this.sessionId);
      await this.commandBus.dispatch(command);
      this.startTranscriptProcessing();
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to start transcription'
      };
    }
  }

  public async stopTranscription(reason?: string): Promise<ServiceResult> {
    try {
      this.stopTranscriptProcessing();
      const command = new StopTranscriptionCommand(this.sessionId, reason);
      await this.commandBus.dispatch(command);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to stop transcription'
      };
    }
  }

  private async handleTranscript(content: string): Promise<void> {
    const command = new ProcessTranscriptCommand(
      this.sessionId,
      content,
      new Date()
    );
    await this.commandBus.dispatch(command);

    if (this.webSocketConnection.isConnected()) {
      const message: Message = {
        id: uuidv4(),
        content,
        timestamp: new Date(),
        metadata: {
          sessionId: this.sessionId
        }
      };
      this.webSocketConnection.enqueueMessage(message);
    }
  }

  private handleError(error: Error): void {
    this.stopTranscription(error.message);
  }

  private startTranscriptProcessing(): void {
    if (this.processingTimer === null) {
      this.processingTimer = setInterval(
        () => this.processQueuedMessages(),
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

  private async processQueuedMessages(): Promise<void> {
    if (this.webSocketConnection.isConnected()) {
      this.webSocketConnection.processQueue();
    }
  }

  public dispose(): void {
    this.stopTranscription('Service disposed');
    this.stopTranscriptProcessing();
  }

  public getAnalyser(): AnalyserNode | null {
    return this.audioCapture.getAnalyser();
  }

  public getAudioContext(): AudioContext | null {
    return this.audioCapture.getAudioContext();
  }

  public getMediaStream(): MediaStream | null {
    return this.audioCapture.getMediaStream();
  }
}
