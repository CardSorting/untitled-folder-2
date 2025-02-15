import { AggregateRoot } from './Entity';
import { UniqueId } from '../value-objects/UniqueId';
import { Result } from '../../../shared/types/Result';
import { BaseDomainEvent } from '../events/DomainEvent';

interface ChatSessionProps {
  name: string;
  createdAt: Date;
  updatedAt: Date;
  messageCount: number;
}

export class ChatSessionCreatedEvent extends BaseDomainEvent {
  constructor(session: ChatSession) {
    super('ChatSessionCreated', session.getId());
  }
}

export class ChatSessionUpdatedEvent extends BaseDomainEvent {
  constructor(session: ChatSession) {
    super('ChatSessionUpdated', session.getId());
  }
}

export class ChatSession extends AggregateRoot<ChatSessionProps> {
  private constructor(
    id: UniqueId,
    private props: ChatSessionProps
  ) {
    super(id);
  }

  public static create(
    props: Omit<ChatSessionProps, 'createdAt' | 'updatedAt' | 'messageCount'>,
    id?: UniqueId
  ): Result<ChatSession> {
    const idResult = id ? Result.ok(id) : UniqueId.create();
    if (idResult.isFailure) {
      return Result.fail(idResult.getError());
    }

    const now = new Date();
    const session = new ChatSession(idResult.getValue(), {
      ...props,
      createdAt: now,
      updatedAt: now,
      messageCount: 0
    });

    const validationResult = session.validate();
    if (validationResult.isFailure) {
      return Result.fail(validationResult.getError());
    }

    session.addDomainEvent(new ChatSessionCreatedEvent(session));
    return Result.ok(session);
  }

  protected validate(): Result<void> {
    if (!this.props.name || this.props.name.trim().length === 0) {
      return Result.fail('Session name cannot be empty');
    }
    if (!this.props.createdAt) {
      return Result.fail('Created date is required');
    }
    if (!this.props.updatedAt) {
      return Result.fail('Updated date is required');
    }
    if (this.props.messageCount < 0) {
      return Result.fail('Message count cannot be negative');
    }
    if (this.props.updatedAt < this.props.createdAt) {
      return Result.fail('Updated date cannot be before created date');
    }

    return Result.ok(undefined);
  }

  // Getters
  public getName(): string {
    return this.props.name;
  }

  public getCreatedAt(): Date {
    return this.props.createdAt;
  }

  public getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  public getMessageCount(): number {
    return this.props.messageCount;
  }

  // Domain methods
  public updateName(name: string): Result<void> {
    if (!name || name.trim().length === 0) {
      return Result.fail('Session name cannot be empty');
    }

    this.props.name = name.trim();
    this.props.updatedAt = new Date();
    this.incrementVersion();
    this.addDomainEvent(new ChatSessionUpdatedEvent(this));

    return Result.ok(undefined);
  }

  public incrementMessageCount(): void {
    this.props.messageCount++;
    this.props.updatedAt = new Date();
    this.incrementVersion();
    this.addDomainEvent(new ChatSessionUpdatedEvent(this));
  }

  public isActive(): boolean {
    const oneDayAgo = new Date();
    oneDayAgo.setDate(oneDayAgo.getDate() - 1);
    return this.props.updatedAt > oneDayAgo;
  }

  public hasMessages(): boolean {
    return this.props.messageCount > 0;
  }

  // For persistence
  public toJSON() {
    return {
      id: this.getId(),
      name: this.getName(),
      createdAt: this.getCreatedAt(),
      updatedAt: this.getUpdatedAt(),
      messageCount: this.getMessageCount(),
      version: this.getVersion()
    };
  }
}
