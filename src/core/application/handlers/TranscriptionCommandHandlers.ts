import { 
  CommandHandler, 
  StartTranscriptionCommand, 
  StopTranscriptionCommand,
  ProcessTranscriptCommand
} from '../commands/TranscriptionCommands';
import { IAudioCapture, ITranscriptionProvider } from '../../domain/ports/IAudioCapture';
import { TranscriptContent } from '../../domain/value-objects/TranscriptContent';
import { 
  TranscriptionStarted, 
  TranscriptionCompleted, 
  TranscriptionFailed 
} from '../../domain/events/TranscriptionEvents';

export class StartTranscriptionHandler implements CommandHandler<StartTranscriptionCommand> {
  constructor(
    private audioCapture: IAudioCapture,
    private transcriptionProvider: ITranscriptionProvider,
    private eventEmitter: (event: any) => void
  ) {}

  async handle(command: StartTranscriptionCommand): Promise<void> {
    try {
      await this.audioCapture.initialize(command.config);
      await this.audioCapture.start();
      await this.transcriptionProvider.initialize();
      await this.transcriptionProvider.startRecognition();

      this.eventEmitter(new TranscriptionStarted(new Date(), command.sessionId));
    } catch (error) {
      this.eventEmitter(new TranscriptionFailed(
        new Date(),
        command.sessionId,
        error instanceof Error ? error : new Error(String(error))
      ));
      throw error;
    }
  }
}

export class StopTranscriptionHandler implements CommandHandler<StopTranscriptionCommand> {
  constructor(
    private audioCapture: IAudioCapture,
    private transcriptionProvider: ITranscriptionProvider,
    private eventEmitter: (event: any) => void
  ) {}

  async handle(command: StopTranscriptionCommand): Promise<void> {
    try {
      await this.transcriptionProvider.stopRecognition();
      await this.audioCapture.stop();
      this.audioCapture.cleanup();
      this.transcriptionProvider.dispose();
    } catch (error) {
      this.eventEmitter(new TranscriptionFailed(
        new Date(),
        command.sessionId,
        error instanceof Error ? error : new Error(String(error))
      ));
      throw error;
    }
  }
}

export class ProcessTranscriptHandler implements CommandHandler<ProcessTranscriptCommand> {
  constructor(
    private eventEmitter: (event: any) => void
  ) {}

  async handle(command: ProcessTranscriptCommand): Promise<void> {
    try {
      const content = TranscriptContent.create(command.content);
      
      this.eventEmitter(new TranscriptionCompleted(
        command.timestamp,
        command.sessionId,
        content
      ));
    } catch (error) {
      this.eventEmitter(new TranscriptionFailed(
        new Date(),
        command.sessionId,
        error instanceof Error ? error : new Error(String(error))
      ));
      throw error;
    }
  }
}
