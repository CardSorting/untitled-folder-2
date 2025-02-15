import { AggregateRoot } from './Entity';
import { UniqueId } from '../value-objects/UniqueId';
import { MessageContent } from '../value-objects/MessageContent';
import { Result } from '../../../shared/types/Result';
import { BaseDomainEvent } from '../events/DomainEvent';

export type MessageType = 'message' | 'stream' | 'error';

interface MessageProps {
  content: MessageContent;
  sender: string;
  type: MessageType;
  timestamp: Date;
  sessionId: string;
}

export class MessageCreatedEvent extends BaseDomainEvent {
  constructor(message: Message) {
    super('MessageCreated', message.getId());
  }
}

export class Message extends AggregateRoot<MessageProps> {
  private constructor(
    id: UniqueId,
    private props: MessageProps
  ) {
    super(id);
  }

  public static create(
    props: MessageProps,
    id?: UniqueId
  ): Result<Message> {
    const idResult = id ? Result.ok(id) : UniqueId.create();
    if (idResult.isFailure) {
      return Result.fail(idResult.getError());
    }

    const message = new Message(idResult.getValue(), props);

    const validationResult = message.validate();
    if (validationResult.isFailure) {
      return Result.fail(validationResult.getError());
    }

    message.addDomainEvent(new MessageCreatedEvent(message));
    return Result.ok(message);
  }

  protected validate(): Result<void> {
    if (!this.props.content) {
      return Result.fail('Message content is required');
    }
    if (!this.props.sender) {
      return Result.fail('Message sender is required');
    }
    if (!this.props.sessionId) {
      return Result.fail('Message session ID is required');
    }
    if (!this.props.timestamp) {
      return Result.fail('Message timestamp is required');
    }
    if (!['message', 'stream', 'error'].includes(this.props.type)) {
      return Result.fail('Invalid message type');
    }

    return Result.ok(undefined);
  }

  // Getters
  public getContent(): string {
    return this.props.content.getValue();
  }

  public getSender(): string {
    return this.props.sender;
  }

  public getType(): MessageType {
    return this.props.type;
  }

  public getTimestamp(): Date {
    return this.props.timestamp;
  }

  public getSessionId(): string {
    return this.props.sessionId;
  }

  // Domain methods
  public isFromSender(sender: string): boolean {
    return this.props.sender === sender;
  }

  public isInSession(sessionId: string): boolean {
    return this.props.sessionId === sessionId;
  }

  public isError(): boolean {
    return this.props.type === 'error';
  }

  public isStream(): boolean {
    return this.props.type === 'stream';
  }

  public getPreview(length: number = 50): string {
    return this.props.content.getPreview(length);
  }

  public containsUrls(): boolean {
    return this.props.content.containsUrls();
  }

  // For persistence
  public toJSON() {
    return {
      id: this.getId(),
      content: this.getContent(),
      sender: this.getSender(),
      type: this.getType(),
      timestamp: this.getTimestamp(),
      sessionId: this.getSessionId(),
      version: this.getVersion()
    };
  }
}
