import { BaseRepository } from './BaseRepository';
import { Message, MessageType } from '../../core/domain/entities/Message';
import { IMessageRepository, MessageFilters } from '../../core/domain/repositories/IMessageRepository';
import { Result } from '../../shared/types/Result';
import { UniqueId } from '../../core/domain/value-objects/UniqueId';
import { MessageContent } from '../../core/domain/value-objects/MessageContent';

interface MessagePersistenceModel {
  id: string;
  content: string;
  sender: string;
  type: MessageType;
  timestamp: Date;
  sessionId: string;
  createdAt: Date;
  version: number;
}

export class MessageRepository extends BaseRepository<Message> implements IMessageRepository {
  constructor(dbContext: any) {
    super(dbContext, 'messages');
  }

  protected toDomain(entity: MessagePersistenceModel): Result<Message> {
    const idOrError = UniqueId.create(entity.id);
    if (idOrError.isFailure) {
      return Result.fail(idOrError.getError());
    }

    const contentOrError = MessageContent.create(entity.content);
    if (contentOrError.isFailure) {
      return Result.fail(contentOrError.getError());
    }

    return Message.create({
      content: contentOrError.getValue(),
      sender: entity.sender,
      type: entity.type,
      timestamp: entity.timestamp,
      sessionId: entity.sessionId
    }, idOrError.getValue());
  }

  protected toPersistence(domain: Message): MessagePersistenceModel {
    return {
      id: domain.getId(),
      content: domain.getContent(),
      sender: domain.getSender(),
      type: domain.getType(),
      timestamp: domain.getTimestamp(),
      sessionId: domain.getSessionId(),
      createdAt: new Date(),
      version: domain.getVersion()
    };
  }

  public async save(message: Message): Promise<Result<void>> {
    return this.saveAndDispatchEvents(message);
  }

  public async findById(id: string): Promise<Result<Message>> {
    const result = await this.findOne(id);
    if (result.isFailure) {
      return Result.fail(result.getError());
    }
    
    const message = result.getValue();
    if (!message) {
      return Result.fail(`Message with id ${id} not found`);
    }
    
    return Result.ok(message);
  }

  public async findBySessionId(sessionId: string): Promise<Result<Message[]>> {
    return this.findMany({ sessionId });
  }

  public async findByFilters(filters: MessageFilters): Promise<Result<Message[]>> {
    const dbFilters: any = {};

    if (filters.sessionId) dbFilters.sessionId = filters.sessionId;
    if (filters.sender) dbFilters.sender = filters.sender;
    if (filters.fromTimestamp) dbFilters.timestamp = { $gte: filters.fromTimestamp };
    if (filters.toTimestamp) {
      dbFilters.timestamp = {
        ...dbFilters.timestamp,
        $lte: filters.toTimestamp
      };
    }

    const query = this.findMany(dbFilters);
    if (filters.limit) {
      // Apply limit in memory since we need to process all results for domain conversion
      return Result.ok((await query).getValue().slice(0, filters.limit));
    }

    return query;
  }

  public async update(message: Message): Promise<Result<void>> {
    return this.saveAndDispatchEvents(message);
  }

  public async delete(id: string): Promise<Result<void>> {
    return super.delete(id);
  }

  public async count(filters: MessageFilters): Promise<Result<number>> {
    const dbFilters: any = {};

    if (filters.sessionId) dbFilters.sessionId = filters.sessionId;
    if (filters.sender) dbFilters.sender = filters.sender;
    if (filters.fromTimestamp) dbFilters.timestamp = { $gte: filters.fromTimestamp };
    if (filters.toTimestamp) {
      dbFilters.timestamp = {
        ...dbFilters.timestamp,
        $lte: filters.toTimestamp
      };
    }

    return super.count(dbFilters);
  }
}
