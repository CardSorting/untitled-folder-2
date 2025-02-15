import { ChatSession } from '../../core/domain/entities/ChatSession';
import { IChatSessionRepository, ChatSessionFilters } from '../../core/domain/repositories/IChatSessionRepository';
import { IMessageRepository } from '../../core/domain/repositories/IMessageRepository';
import { Result } from '../../shared/types/Result';
import { EventBus } from '../../core/domain/events/DomainEvent';
import { NotFoundError } from '../../shared/errors/AppError';

export class ChatSessionApplicationService {
  constructor(
    private sessionRepository: IChatSessionRepository,
    private messageRepository: IMessageRepository,
    private eventBus: EventBus
  ) {}

  public async createSession(name: string): Promise<Result<ChatSession>> {
    const sessionResult = ChatSession.create({ name });
    if (sessionResult.isFailure) {
      return Result.fail(sessionResult.getError());
    }

    const session = sessionResult.getValue();
    const saveResult = await this.sessionRepository.save(session);
    if (saveResult.isFailure) {
      return Result.fail(saveResult.getError());
    }

    // Publish domain events
    const events = session.getDomainEvents();
    for (const event of events) {
      await this.eventBus.publish(event);
    }

    return Result.ok(session);
  }

  public async getSession(id: string): Promise<Result<ChatSession>> {
    const result = await this.sessionRepository.findById(id);
    if (result.isFailure) {
      return Result.fail(result.getError());
    }
    if (!result.getValue()) {
      return Result.fail(`Session ${id} not found`);
    }
    return result;
  }

  public async getAllSessions(filters?: ChatSessionFilters): Promise<Result<ChatSession[]>> {
    return await this.sessionRepository.findAll(filters);
  }

  public async updateSessionName(id: string, name: string): Promise<Result<void>> {
    const sessionResult = await this.sessionRepository.findById(id);
    if (sessionResult.isFailure) {
      return Result.fail(sessionResult.getError());
    }

    const session = sessionResult.getValue();
    if (!session) {
      return Result.fail(`Session ${id} not found`);
    }

    const updateResult = session.updateName(name);
    if (updateResult.isFailure) {
      return Result.fail(updateResult.getError());
    }

    const saveResult = await this.sessionRepository.update(session);
    if (saveResult.isFailure) {
      return Result.fail(saveResult.getError());
    }

    // Publish domain events
    const events = session.getDomainEvents();
    for (const event of events) {
      await this.eventBus.publish(event);
    }

    return Result.ok(undefined);
  }

  public async deleteSession(id: string): Promise<Result<void>> {
    const sessionResult = await this.sessionRepository.findById(id);
    if (sessionResult.isFailure) {
      return Result.fail(sessionResult.getError());
    }

    const session = sessionResult.getValue();
    if (!session) {
      return Result.fail(`Session ${id} not found`);
    }

    // Check if session has messages
    const messageCountResult = await this.messageRepository.count({ sessionId: id });
    if (messageCountResult.isFailure) {
      return Result.fail(messageCountResult.getError());
    }

    if (messageCountResult.getValue() > 0) {
      return Result.fail('Cannot delete session with existing messages');
    }

    return await this.sessionRepository.delete(id);
  }

  public async getActiveSession(): Promise<Result<ChatSession>> {
    const result = await this.sessionRepository.findLatestActive();
    if (result.isFailure) {
      return Result.fail(result.getError());
    }

    const session = result.getValue();
    if (!session) {
      // Create a new session if none exists
      return await this.createSession('New Chat');
    }

    return Result.ok(session);
  }

  public async findSessionsByName(name: string): Promise<Result<ChatSession[]>> {
    return await this.sessionRepository.findByName(name);
  }

  public async getSessionCount(filters?: ChatSessionFilters): Promise<Result<number>> {
    return await this.sessionRepository.count(filters);
  }

  public async incrementSessionMessageCount(id: string): Promise<Result<void>> {
    const sessionResult = await this.sessionRepository.findById(id);
    if (sessionResult.isFailure) {
      return Result.fail(sessionResult.getError());
    }

    const session = sessionResult.getValue();
    if (!session) {
      return Result.fail(`Session ${id} not found`);
    }

    session.incrementMessageCount();
    return await this.sessionRepository.update(session);
  }
}
