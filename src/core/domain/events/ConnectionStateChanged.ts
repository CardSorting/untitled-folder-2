import { DomainEvent } from './TranscriptionEvents';

export class ConnectionStateChanged implements DomainEvent {
  public readonly eventType = 'CONNECTION_STATE_CHANGED';
  public readonly occurredAt: Date;

  constructor(
    public readonly connected: boolean,
    public readonly error?: string,
    occurredAt: Date = new Date()
  ) {
    this.occurredAt = occurredAt;
  }
}
