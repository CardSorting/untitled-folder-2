import { IMessageRepository, MessageFilters } from '@core/domain/repositories/IMessageRepository';
import { IChatSessionRepository, ChatSessionFilters } from '@core/domain/repositories/IChatSessionRepository';
import { Result } from '@shared/types/Result';
import { AppDataSource, initializeDataSource } from './data-source';
import { Message } from './entities/Message.entity';
import { Session } from './entities/Session.entity';
import { Repository } from 'typeorm';
import { Message as DomainMessage } from '@core/domain/entities/Message';
import { ChatSession as DomainChatSession } from '@core/domain/entities/ChatSession';
import { MessageContent } from '@core/domain/value-objects/MessageContent';
import { UniqueId } from '@core/domain/value-objects/UniqueId';

export interface IRepositoryFactory {
  createMessageRepository(): Promise<Result<IMessageRepository>>;
  createChatSessionRepository(): Promise<Result<IChatSessionRepository>>;
}

export class PostgresMessageRepository implements IMessageRepository {
  constructor(private repository: Repository<Message>) {}

  async save(message: DomainMessage): Promise<Result<void>> {
    try {
      const entity = this.repository.create({
        id: message.getId(),
        content: message.getContent(),
        sender: message.getSender(),
        type: message.getType(),
        timestamp: message.getTimestamp(),
        sessionId: message.getSessionId(),
        version: message.getVersion()
      });

      await this.repository.save(entity);
      return Result.ok(undefined);
    } catch (error) {
      return Result.fail(`Failed to save message: ${error}`);
    }
  }

  async update(message: DomainMessage): Promise<Result<void>> {
    try {
      const entity = await this.repository.findOne({ where: { id: message.getId() } });
      if (!entity) {
        return Result.fail(`Message not found: ${message.getId()}`);
      }

      entity.content = message.getContent();
      entity.sender = message.getSender();
      entity.type = message.getType();
      entity.version = message.getVersion();

      await this.repository.save(entity);
      return Result.ok(undefined);
    } catch (error) {
      return Result.fail(`Failed to update message: ${error}`);
    }
  }

  async findById(id: string): Promise<Result<DomainMessage>> {
    try {
      const entity = await this.repository.findOne({ where: { id } });
      if (!entity) {
        return Result.fail(`Message not found: ${id}`);
      }

      return this.toDomainModel(entity);
    } catch (error) {
      return Result.fail(`Failed to find message: ${error}`);
    }
  }

  async findBySessionId(sessionId: string): Promise<Result<DomainMessage[]>> {
    try {
      const entities = await this.repository.find({
        where: { sessionId },
        order: { timestamp: 'ASC' }
      });

      const messages: DomainMessage[] = [];
      for (const entity of entities) {
        const messageResult = await this.toDomainModel(entity);
        if (messageResult.getValue()) {
          messages.push(messageResult.getValue());
        }
      }

      return Result.ok(messages);
    } catch (error) {
      return Result.fail(`Failed to find messages by session: ${error}`);
    }
  }

  async findByFilters(filters: MessageFilters): Promise<Result<DomainMessage[]>> {
    try {
      const queryBuilder = this.repository.createQueryBuilder('message');

      if (filters.sessionId) {
        queryBuilder.andWhere('message.sessionId = :sessionId', { sessionId: filters.sessionId });
      }
      if (filters.sender) {
        queryBuilder.andWhere('message.sender = :sender', { sender: filters.sender });
      }

      queryBuilder.orderBy('message.timestamp', 'ASC');

      const entities = await queryBuilder.getMany();
      const messages: DomainMessage[] = [];
      for (const entity of entities) {
        const messageResult = await this.toDomainModel(entity);
        if (messageResult.getValue()) {
          messages.push(messageResult.getValue());
        }
      }

      return Result.ok(messages);
    } catch (error) {
      return Result.fail(`Failed to find messages by filters: ${error}`);
    }
  }

  async delete(id: string): Promise<Result<void>> {
    try {
      const result = await this.repository.delete(id);
      if (result.affected === 0) {
        return Result.fail(`Message not found: ${id}`);
      }
      return Result.ok(undefined);
    } catch (error) {
      return Result.fail(`Failed to delete message: ${error}`);
    }
  }

  async count(filters: MessageFilters): Promise<Result<number>> {
    try {
      const queryBuilder = this.repository.createQueryBuilder('message');

      if (filters.sessionId) {
        queryBuilder.andWhere('message.sessionId = :sessionId', { sessionId: filters.sessionId });
      }
      if (filters.sender) {
        queryBuilder.andWhere('message.sender = :sender', { sender: filters.sender });
      }

      const count = await queryBuilder.getCount();
      return Result.ok(count);
    } catch (error) {
      return Result.fail(`Failed to count messages: ${error}`);
    }
  }

  private async toDomainModel(entity: Message): Promise<Result<DomainMessage>> {
    const contentResult = MessageContent.create(entity.content);
    if (contentResult.isFailure) {
      return Result.fail(contentResult.getError());
    }

    const idResult = UniqueId.create(entity.id);
    if (idResult.isFailure) {
      return Result.fail(idResult.getError());
    }

    return DomainMessage.create(
      {
        content: contentResult.getValue(),
        sender: entity.sender,
        type: entity.type,
        timestamp: entity.timestamp,
        sessionId: entity.sessionId
      },
      idResult.getValue()
    );
  }
}

export class PostgresChatSessionRepository implements IChatSessionRepository {
  constructor(private repository: Repository<Session>) {}

  async save(session: DomainChatSession): Promise<Result<void>> {
    try {
      const entity = this.repository.create({
        id: session.getId(),
        name: session.getName(),
        createdAt: session.getCreatedAt(),
        updatedAt: session.getUpdatedAt(),
        messageCount: session.getMessageCount(),
        version: session.getVersion()
      });

      await this.repository.save(entity);
      return Result.ok(undefined);
    } catch (error) {
      return Result.fail(`Failed to save chat session: ${error}`);
    }
  }

  async update(session: DomainChatSession): Promise<Result<void>> {
    try {
      const entity = await this.repository.findOne({ where: { id: session.getId() } });
      if (!entity) {
        return Result.fail(`Chat session not found: ${session.getId()}`);
      }

      entity.name = session.getName();
      entity.updatedAt = session.getUpdatedAt();
      entity.messageCount = session.getMessageCount();
      entity.version = session.getVersion();

      await this.repository.save(entity);
      return Result.ok(undefined);
    } catch (error) {
      return Result.fail(`Failed to update chat session: ${error}`);
    }
  }

  async findById(id: string): Promise<Result<DomainChatSession>> {
    try {
      const entity = await this.repository.findOne({ where: { id } });
      if (!entity) {
        return Result.fail(`Chat session not found: ${id}`);
      }

      return this.toDomainModel(entity);
    } catch (error) {
      return Result.fail(`Failed to find chat session: ${error}`);
    }
  }

  async findAll(filters?: ChatSessionFilters): Promise<Result<DomainChatSession[]>> {
    try {
      const queryBuilder = this.repository.createQueryBuilder('session');

      if (filters?.fromDate) {
        queryBuilder.andWhere('session.createdAt >= :fromDate', { fromDate: filters.fromDate });
      }
      if (filters?.toDate) {
        queryBuilder.andWhere('session.createdAt <= :toDate', { toDate: filters.toDate });
      }
      if (filters?.hasMessages !== undefined) {
        queryBuilder.andWhere('session.messageCount > 0 = :hasMessages', { hasMessages: filters.hasMessages });
      }
      if (filters?.isActive !== undefined) {
        const oneDayAgo = new Date();
        oneDayAgo.setDate(oneDayAgo.getDate() - 1);
        if (filters.isActive) {
          queryBuilder.andWhere('session.updatedAt >= :oneDayAgo', { oneDayAgo });
        } else {
          queryBuilder.andWhere('session.updatedAt < :oneDayAgo', { oneDayAgo });
        }
      }

      if (filters?.limit) {
        queryBuilder.take(filters.limit);
      }
      if (filters?.offset) {
        queryBuilder.skip(filters.offset);
      }

      queryBuilder.orderBy('session.updatedAt', 'DESC');

      const entities = await queryBuilder.getMany();
      const sessions: DomainChatSession[] = [];
      for (const entity of entities) {
        const sessionResult = await this.toDomainModel(entity);
        if (sessionResult.getValue()) {
          sessions.push(sessionResult.getValue());
        }
      }

      return Result.ok(sessions);
    } catch (error) {
      return Result.fail(`Failed to find chat sessions: ${error}`);
    }
  }

  async delete(id: string): Promise<Result<void>> {
    try {
      const result = await this.repository.delete(id);
      if (result.affected === 0) {
        return Result.fail(`Chat session not found: ${id}`);
      }
      return Result.ok(undefined);
    } catch (error) {
      return Result.fail(`Failed to delete chat session: ${error}`);
    }
  }

  async exists(id: string): Promise<Result<boolean>> {
    try {
      const count = await this.repository.count({ where: { id } });
      return Result.ok(count > 0);
    } catch (error) {
      return Result.fail(`Failed to check chat session existence: ${error}`);
    }
  }

  async count(filters?: ChatSessionFilters): Promise<Result<number>> {
    try {
      const queryBuilder = this.repository.createQueryBuilder('session');

      if (filters?.fromDate) {
        queryBuilder.andWhere('session.createdAt >= :fromDate', { fromDate: filters.fromDate });
      }
      if (filters?.toDate) {
        queryBuilder.andWhere('session.createdAt <= :toDate', { toDate: filters.toDate });
      }
      if (filters?.hasMessages !== undefined) {
        queryBuilder.andWhere('session.messageCount > 0 = :hasMessages', { hasMessages: filters.hasMessages });
      }
      if (filters?.isActive !== undefined) {
        const oneDayAgo = new Date();
        oneDayAgo.setDate(oneDayAgo.getDate() - 1);
        if (filters.isActive) {
          queryBuilder.andWhere('session.updatedAt >= :oneDayAgo', { oneDayAgo });
        } else {
          queryBuilder.andWhere('session.updatedAt < :oneDayAgo', { oneDayAgo });
        }
      }

      const count = await queryBuilder.getCount();
      return Result.ok(count);
    } catch (error) {
      return Result.fail(`Failed to count chat sessions: ${error}`);
    }
  }

  async findLatestActive(): Promise<Result<DomainChatSession | null>> {
    try {
      const oneDayAgo = new Date();
      oneDayAgo.setDate(oneDayAgo.getDate() - 1);

      const entity = await this.repository.findOne({
        where: { updatedAt: oneDayAgo },
        order: { updatedAt: 'DESC' }
      });

      if (!entity) {
        return Result.ok(null);
      }

      return this.toDomainModel(entity);
    } catch (error) {
      return Result.fail(`Failed to find latest active chat session: ${error}`);
    }
  }

  async findByName(name: string): Promise<Result<DomainChatSession[]>> {
    try {
      const entities = await this.repository.find({
        where: { name },
        order: { updatedAt: 'DESC' }
      });

      const sessions: DomainChatSession[] = [];
      for (const entity of entities) {
        const sessionResult = await this.toDomainModel(entity);
        if (sessionResult.getValue()) {
          sessions.push(sessionResult.getValue());
        }
      }

      return Result.ok(sessions);
    } catch (error) {
      return Result.fail(`Failed to find chat sessions by name: ${error}`);
    }
  }

  private async toDomainModel(entity: Session): Promise<Result<DomainChatSession>> {
    const idResult = UniqueId.create(entity.id);
    if (idResult.isFailure) {
      return Result.fail(idResult.getError());
    }

    return DomainChatSession.create(
      {
        name: entity.name
      },
      idResult.getValue()
    );
  }
}

export class RepositoryFactory implements IRepositoryFactory {
  private static instance: RepositoryFactory;
  private messageRepository: Repository<Message>;
  private sessionRepository: Repository<Session>;

  private constructor() {
    this.messageRepository = AppDataSource.getRepository(Message);
    this.sessionRepository = AppDataSource.getRepository(Session);
  }

  public static async initialize(): Promise<Result<RepositoryFactory>> {
    try {
      if (!RepositoryFactory.instance) {
        // Initialize TypeORM connection
        await initializeDataSource();
        
        const factory = new RepositoryFactory();
        RepositoryFactory.instance = factory;
      }
      return Result.ok(RepositoryFactory.instance);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown database initialization error';
      return Result.fail(`Failed to initialize repository factory: ${errorMessage}`);
    }
  }

  public async createMessageRepository(): Promise<Result<IMessageRepository>> {
    try {
      return Result.ok(new PostgresMessageRepository(this.messageRepository));
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return Result.fail(`Failed to create message repository: ${errorMessage}`);
    }
  }

  public async createChatSessionRepository(): Promise<Result<IChatSessionRepository>> {
    try {
      return Result.ok(new PostgresChatSessionRepository(this.sessionRepository));
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return Result.fail(`Failed to create chat session repository: ${errorMessage}`);
    }
  }

  public async disconnect(): Promise<Result<void>> {
    try {
      await AppDataSource.destroy();
      return Result.ok(undefined);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return Result.fail(`Failed to disconnect from database: ${errorMessage}`);
    }
  }
}
