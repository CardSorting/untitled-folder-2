import { BaseRepository } from './BaseRepository';
import { ChatSession } from '../../core/domain/entities/ChatSession';
import { IChatSessionRepository, ChatSessionFilters } from '../../core/domain/repositories/IChatSessionRepository';
import { Result } from '../../shared/types/Result';
import { UniqueId } from '../../core/domain/value-objects/UniqueId';

interface ChatSessionPersistenceModel {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  messageCount: number;
  version: number;
}

export class ChatSessionRepository extends BaseRepository<ChatSession> implements IChatSessionRepository {
  constructor(dbContext: any) {
    super(dbContext, 'sessions');
  }

  protected toDomain(entity: ChatSessionPersistenceModel): Result<ChatSession> {
    const idOrError = UniqueId.create(entity.id);
    if (idOrError.isFailure) {
      return Result.fail(idOrError.getError());
    }

    return ChatSession.create(
      { name: entity.name },
      idOrError.getValue()
    );
  }

  protected toPersistence(domain: ChatSession): ChatSessionPersistenceModel {
    return {
      id: domain.getId(),
      name: domain.getName(),
      createdAt: domain.getCreatedAt(),
      updatedAt: domain.getUpdatedAt(),
      messageCount: domain.getMessageCount(),
      version: domain.getVersion()
    };
  }

  public async save(session: ChatSession): Promise<Result<void>> {
    return this.saveAndDispatchEvents(session);
  }

  public async findById(id: string): Promise<Result<ChatSession>> {
    const result = await this.findOne(id);
    if (result.isFailure) {
      return Result.fail(result.getError());
    }
    
    const session = result.getValue();
    if (!session) {
      return Result.fail(`Session with id ${id} not found`);
    }
    
    return Result.ok(session);
  }

  public async findAll(filters?: ChatSessionFilters): Promise<Result<ChatSession[]>> {
    const dbFilters: any = {};

    if (filters?.fromDate) dbFilters.updatedAt = { $gte: filters.fromDate };
    if (filters?.toDate) {
      dbFilters.updatedAt = {
        ...dbFilters.updatedAt,
        $lte: filters.toDate
      };
    }
    if (filters?.hasMessages !== undefined) {
      dbFilters.messageCount = filters.hasMessages ? { $gt: 0 } : 0;
    }
    if (filters?.isActive !== undefined) {
      const oneDayAgo = new Date();
      oneDayAgo.setDate(oneDayAgo.getDate() - 1);
      dbFilters.updatedAt = filters.isActive
        ? { $gte: oneDayAgo }
        : { $lt: oneDayAgo };
    }

    const query = this.findMany(dbFilters);
    if (filters?.limit) {
      // Apply limit in memory since we need to process all results for domain conversion
      return Result.ok((await query).getValue().slice(0, filters.limit));
    }

    return query;
  }

  public async update(session: ChatSession): Promise<Result<void>> {
    return this.saveAndDispatchEvents(session);
  }

  public async delete(id: string): Promise<Result<void>> {
    return super.delete(id);
  }

  public async exists(id: string): Promise<Result<boolean>> {
    return super.exists(id);
  }

  public async count(filters?: ChatSessionFilters): Promise<Result<number>> {
    const dbFilters: any = {};

    if (filters?.fromDate) dbFilters.updatedAt = { $gte: filters.fromDate };
    if (filters?.toDate) {
      dbFilters.updatedAt = {
        ...dbFilters.updatedAt,
        $lte: filters.toDate
      };
    }
    if (filters?.hasMessages !== undefined) {
      dbFilters.messageCount = filters.hasMessages ? { $gt: 0 } : 0;
    }
    if (filters?.isActive !== undefined) {
      const oneDayAgo = new Date();
      oneDayAgo.setDate(oneDayAgo.getDate() - 1);
      dbFilters.updatedAt = filters.isActive
        ? { $gte: oneDayAgo }
        : { $lt: oneDayAgo };
    }

    return super.count(dbFilters);
  }

  public async findLatestActive(): Promise<Result<ChatSession | null>> {
    const oneDayAgo = new Date();
    oneDayAgo.setDate(oneDayAgo.getDate() - 1);

    const result = await this.findMany({
      updatedAt: { $gte: oneDayAgo },
      $orderBy: { updatedAt: 'desc' },
      $limit: 1
    });

    if (result.isFailure) {
      return Result.fail(result.getError());
    }

    const sessions = result.getValue();
    return Result.ok(sessions.length > 0 ? sessions[0] : null);
  }

  public async findByName(name: string): Promise<Result<ChatSession[]>> {
    return this.findMany({
      name: { $regex: name, $options: 'i' }
    });
  }
}
