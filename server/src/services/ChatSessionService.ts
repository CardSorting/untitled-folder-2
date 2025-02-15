import { IChatSession } from '../interfaces/database/IMessageEntity';
import { MessageService } from './MessageService';
import { PostgresChatSessionRepository } from '../infrastructure/persistence/repositories/PostgresChatSessionRepository';
import { ChatSession } from '../core/domain/entities/ChatSession';
import { Result } from '../shared/types/Result';
import { UniqueId } from '../core/domain/value-objects/UniqueId';
import { AppError } from '../shared/errors/AppError';

export class ChatSessionService {
  private static instance: ChatSessionService | null = null;
  private messageService: MessageService;
  private repository: PostgresChatSessionRepository;

  private constructor(messageService: MessageService, repository: PostgresChatSessionRepository) {
    this.messageService = messageService;
    this.repository = repository;
  }

  public static initialize(
    messageService: MessageService,
    repository: PostgresChatSessionRepository
  ): ChatSessionService {
    if (!ChatSessionService.instance) {
      ChatSessionService.instance = new ChatSessionService(messageService, repository);
    }
    return ChatSessionService.instance;
  }

  public static getInstance(): ChatSessionService {
    if (!ChatSessionService.instance) {
      throw new Error('ChatSessionService must be initialized with dependencies');
    }
    return ChatSessionService.instance;
  }

  public async createSession(name: string): Promise<Result<ChatSession>> {
    const session = ChatSession.create({
      name
    });

    if (session.isFailure) {
      return Result.fail(session.getError());
    }

    const saveResult = await this.repository.save(session.getValue());
    if (saveResult.isFailure) {
      return Result.fail(saveResult.getError());
    }

    return Result.ok(session.getValue());
  }

  public async getSession(sessionId: string): Promise<Result<ChatSession>> {
    const idResult = UniqueId.create(sessionId);
    if (idResult.isFailure) {
      return Result.fail(idResult.getError());
    }

    return this.repository.findById(sessionId);
  }

  public async getAllSessions(): Promise<Result<ChatSession[]>> {
    return this.repository.findAll({ 
      limit: 100,
      offset: 0 
    });
  }

  public async updateSession(sessionId: string, updates: { name?: string }): Promise<Result<void>> {
    const sessionResult = await this.getSession(sessionId);
    if (sessionResult.isFailure) {
      return Result.fail(sessionResult.getError());
    }

    const session = sessionResult.getValue();
    if (updates.name) {
      const nameResult = session.updateName(updates.name);
      if (nameResult.isFailure) {
        return Result.fail(nameResult.getError());
      }
    }

    return this.repository.update(session);
  }

  public async deleteSession(sessionId: string): Promise<Result<void>> {
    return this.repository.delete(sessionId);
  }

  public async incrementMessageCount(sessionId: string): Promise<Result<void>> {
    const sessionResult = await this.getSession(sessionId);
    if (sessionResult.isFailure) {
      return Result.fail(sessionResult.getError());
    }

    const session = sessionResult.getValue();
    session.incrementMessageCount();
    
    return this.repository.update(session);
  }
}
