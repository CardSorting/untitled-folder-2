import { AudioConfig } from '../../domain/ports/IAudioCapture';

export interface Command<T = void> {
  readonly type: string;
  execute(): Promise<T>;
}

export class StartTranscriptionCommand implements Command {
  public readonly type = 'START_TRANSCRIPTION';

  constructor(
    public readonly sessionId: string,
    public readonly config?: AudioConfig
  ) {}

  async execute(): Promise<void> {
    // Implementation will be handled by the command handler
  }
}

export class StopTranscriptionCommand implements Command {
  public readonly type = 'STOP_TRANSCRIPTION';

  constructor(
    public readonly sessionId: string,
    public readonly reason?: string
  ) {}

  async execute(): Promise<void> {
    // Implementation will be handled by the command handler
  }
}

export class ProcessTranscriptCommand implements Command {
  public readonly type = 'PROCESS_TRANSCRIPT';

  constructor(
    public readonly sessionId: string,
    public readonly content: string,
    public readonly timestamp: Date
  ) {}

  async execute(): Promise<void> {
    // Implementation will be handled by the command handler
  }
}

export interface CommandHandler<TCommand extends Command> {
  handle(command: TCommand): Promise<void>;
}

export interface CommandBus {
  dispatch<T>(command: Command<T>): Promise<T>;
  register<TCommand extends Command>(
    commandType: string,
    handler: CommandHandler<TCommand>
  ): void;
}

export class InMemoryCommandBus implements CommandBus {
  private handlers = new Map<string, CommandHandler<any>>();

  register<TCommand extends Command>(
    commandType: string,
    handler: CommandHandler<TCommand>
  ): void {
    this.handlers.set(commandType, handler);
  }

  async dispatch<T>(command: Command<T>): Promise<T> {
    const handler = this.handlers.get(command.type);
    if (!handler) {
      throw new Error(`No handler registered for command type: ${command.type}`);
    }
    return handler.handle(command) as Promise<T>;
  }
}
