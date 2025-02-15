import { IMessageRepository, MessageFilters } from '@core/domain/repositories/IMessageRepository';
import { Message as DomainMessage } from '@core/domain/entities/Message';
import { Message as MessageEntity } from '../entities/Message.entity';
import { Repository } from 'typeorm';
import { Result } from '@shared/types/Result';
import { MessageContent } from '@core/domain/value-objects/MessageContent';
import { UniqueId } from '@core/domain/value-objects/UniqueId';

export class PostgresMessageRepository implements IMessageRepository {
  constructor(private repository: Repository<MessageEntity>) {}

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
      if (filters.fromTimestamp) {
        queryBuilder.andWhere('message.timestamp >= :fromTimestamp', { fromTimestamp: filters.fromTimestamp });
      }
      if (filters.toTimestamp) {
        queryBuilder.andWhere('message.timestamp <= :toTimestamp', { toTimestamp: filters.toTimestamp });
      }

      if (filters.limit) {
        queryBuilder.take(filters.limit);
      }
      if (filters.offset) {
        queryBuilder.skip(filters.offset);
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
      if (filters.fromTimestamp) {
        queryBuilder.andWhere('message.timestamp >= :fromTimestamp', { fromTimestamp: filters.fromTimestamp });
      }
      if (filters.toTimestamp) {
        queryBuilder.andWhere('message.timestamp <= :toTimestamp', { toTimestamp: filters.toTimestamp });
      }

      const count = await queryBuilder.getCount();
      return Result.ok(count);
    } catch (error) {
      return Result.fail(`Failed to count messages: ${error}`);
    }
  }

  private async toDomainModel(entity: MessageEntity): Promise<Result<DomainMessage>> {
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
