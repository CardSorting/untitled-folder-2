import { TranscriptContent } from '../value-objects/TranscriptContent';

export interface DomainEvent {
  readonly occurredAt: Date;
  readonly eventType: string;
}

export class TranscriptionStarted implements DomainEvent {
  public readonly eventType = 'TranscriptionStarted';

  constructor(
    public readonly occurredAt: Date = new Date(),
    public readonly sessionId: string
  ) {}
}

export class TranscriptionCompleted implements DomainEvent {
  public readonly eventType = 'TranscriptionCompleted';

  constructor(
    public readonly occurredAt: Date = new Date(),
    public readonly sessionId: string,
    public readonly content: TranscriptContent
  ) {}
}

export class TranscriptionFailed implements DomainEvent {
  public readonly eventType = 'TranscriptionFailed';

  constructor(
    public readonly occurredAt: Date = new Date(),
    public readonly sessionId: string,
    public readonly error: Error,
    public readonly context?: Record<string, unknown>
  ) {}
}

export class AudioStateChanged implements DomainEvent {
  public readonly eventType = 'AudioStateChanged';

  constructor(
    public readonly occurredAt: Date = new Date(),
    public readonly sessionId: string,
    public readonly isActive: boolean,
    public readonly error?: Error
  ) {}
}
