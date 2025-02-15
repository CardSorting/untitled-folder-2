import { Message } from '../../core/domain/entities/Message';
import { IMessageRepository, MessageFilters } from '../../core/domain/repositories/IMessageRepository';
import { IChatSessionRepository } from '../../core/domain/repositories/IChatSessionRepository';
import { Result } from '../../shared/types/Result';
import { MessageContent } from '../../core/domain/value-objects/MessageContent';
import { NotFoundError } from '../../shared/errors/AppError';
import { EventBus } from '../../core/domain/events/DomainEvent';

export class MessageApplicationService {
  constructor(
    private messageRepository: IMessageRepository,
    private sessionRepository: IChatSessionRepository,
    private eventBus: EventBus
  ) {}

  public async createMessage(
    content: string,
    sender: string,
    sessionId: string,
    type: 'message' | 'stream' | 'error' = 'message'
  ): Promise<Result<void>> {
    // Verify session exists
    const sessionResult = await this.sessionRepository.exists(sessionId);
    if (sessionResult.isFailure) {
      return Result.fail(sessionResult.getError());
    }
    if (!sessionResult.getValue()) {
      return Result.fail(`Session ${sessionId} not found`);
    }

    // Create message content
    const contentResult = MessageContent.create(content);
    if (contentResult.isFailure) {
      return Result.fail(contentResult.getError());
    }

    // Create message
    const messageResult = Message.create({
      content: contentResult.getValue(),
      sender,
      sessionId,
      type,
      timestamp: new Date()
    });

    if (messageResult.isFailure) {
      return Result.fail(messageResult.getError());
    }

    // Save message
    const saveResult = await this.messageRepository.save(messageResult.getValue());
    if (saveResult.isFailure) {
      return Result.fail(saveResult.getError());
    }

    // Publish domain events
    const events = messageResult.getValue().getDomainEvents();
    for (const event of events) {
      await this.eventBus.publish(event);
    }

    return Result.ok(undefined);
  }

  public async getMessagesBySession(sessionId: string): Promise<Result<Message[]>> {
    const sessionExists = await this.sessionRepository.exists(sessionId);
    if (sessionExists.isFailure) {
      return Result.fail(sessionExists.getError());
    }
    if (!sessionExists.getValue()) {
      return Result.fail(`Session ${sessionId} not found`);
    }

    return await this.messageRepository.findBySessionId(sessionId);
  }

  public async getMessageById(id: string): Promise<Result<Message>> {
    const result = await this.messageRepository.findById(id);
    if (result.isFailure) {
      return Result.fail(result.getError());
    }
    if (!result.getValue()) {
      return Result.fail(`Message ${id} not found`);
    }
    return result;
  }

  public async searchMessages(filters: MessageFilters): Promise<Result<Message[]>> {
    if (filters.sessionId) {
      const sessionExists = await this.sessionRepository.exists(filters.sessionId);
      if (sessionExists.isFailure) {
        return Result.fail(sessionExists.getError());
      }
      if (!sessionExists.getValue()) {
        return Result.fail(`Session ${filters.sessionId} not found`);
      }
    }

    return await this.messageRepository.findByFilters(filters);
  }

  public async deleteMessage(id: string): Promise<Result<void>> {
    const messageResult = await this.messageRepository.findById(id);
    if (messageResult.isFailure) {
      return Result.fail(messageResult.getError());
    }
    if (!messageResult.getValue()) {
      return Result.fail(`Message ${id} not found`);
    }

    return await this.messageRepository.delete(id);
  }

  public async getMessageCount(filters?: MessageFilters): Promise<Result<number>> {
    return await this.messageRepository.count(filters || {});
  }
}
