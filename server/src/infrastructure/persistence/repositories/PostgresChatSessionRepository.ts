import { IChatSessionRepository, ChatSessionFilters } from '@core/domain/repositories/IChatSessionRepository';
import { ChatSession as DomainChatSession } from '@core/domain/entities/ChatSession';
import { Session as SessionEntity } from '../entities/Session.entity';
import { Repository } from 'typeorm';
import { Result } from '@shared/types/Result';
import { UniqueId } from '@core/domain/value-objects/UniqueId';

export class PostgresChatSessionRepository implements IChatSessionRepository {
  constructor(private repository: Repository<SessionEntity>) {}

  async save(session: DomainChatSession): Promise<Result<void>> {
    try {
      await this.repository
        .createQueryBuilder()
        .insert()
        .into(SessionEntity)
        .values({
          id: session.getId(),
          name: session.getName(),
          createdAt: session.getCreatedAt(),
          updatedAt: session.getUpdatedAt(),
          messageCount: session.getMessageCount(),
          version: session.getVersion()
        })
        .execute();
      return Result.ok(undefined);
    } catch (error) {
      return Result.fail(`Failed to save chat session: ${error}`);
    }
  }

  async update(session: DomainChatSession): Promise<Result<void>> {
    try {
      const result = await this.repository
        .createQueryBuilder()
        .update(SessionEntity)
        .set({
          name: session.getName(),
          updatedAt: session.getUpdatedAt(),
          messageCount: session.getMessageCount(),
          version: session.getVersion()
        })
        .where('id = :id', { id: session.getId() })
        .execute();

      if (result.affected === 0) {
        return Result.fail(`Chat session not found: ${session.getId()}`);
      }
      return Result.ok(undefined);
    } catch (error) {
      return Result.fail(`Failed to update chat session: ${error}`);
    }
  }

  async findById(id: string): Promise<Result<DomainChatSession>> {
    try {
      const entity = await this.repository.createQueryBuilder('session')
      .where('session.id = :id', { id })
      .getOne();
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
      const count = await this.repository
        .createQueryBuilder('session')
        .where('session.id = :id', { id })
        .getCount();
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

      const entity = await this.repository.createQueryBuilder('session')
        .where('session.updatedAt >= :oneDayAgo', { oneDayAgo })
        .orderBy('session.updatedAt', 'DESC')
        .getOne();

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
      const entities = await this.repository.createQueryBuilder('session')
        .where('session.name = :name', { name })
        .orderBy('session.updatedAt', 'DESC')
        .getMany();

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

  private async toDomainModel(entity: SessionEntity): Promise<Result<DomainChatSession>> {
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
