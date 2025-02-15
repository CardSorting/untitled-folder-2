import { IDatabase } from '../interfaces/database/IDatabase';
import { IMessageEntity, MessageFilters } from '../interfaces/database/IMessageEntity';
import { IMessageRepository } from '../interfaces/database/IMessageRepository';

export abstract class AbstractMessageRepository implements IMessageRepository {
  constructor(protected readonly db: IDatabase) {}

  abstract saveMessage(message: Omit<IMessageEntity, 'id' | 'createdAt'>): Promise<IMessageEntity>;
  abstract getMessage(id: string): Promise<IMessageEntity | null>;
  abstract updateMessage(id: string, message: Partial<IMessageEntity>): Promise<IMessageEntity | null>;
  abstract deleteMessage(id: string): Promise<boolean>;

  // Provide default implementations that can be overridden if needed
  async getMessages(filters: MessageFilters): Promise<IMessageEntity[]> {
    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (filters.sender) {
      conditions.push(`sender = $${paramIndex}`);
      params.push(filters.sender);
      paramIndex++;
    }

    if (filters.type) {
      conditions.push(`type = $${paramIndex}`);
      params.push(filters.type);
      paramIndex++;
    }

    if (filters.fromTimestamp) {
      conditions.push(`timestamp >= $${paramIndex}`);
      params.push(filters.fromTimestamp);
      paramIndex++;
    }

    if (filters.toTimestamp) {
      conditions.push(`timestamp <= $${paramIndex}`);
      params.push(filters.toTimestamp);
      paramIndex++;
    }

    let query = 'SELECT * FROM messages';
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY timestamp DESC';

    if (filters.limit) {
      query += ` LIMIT $${paramIndex}`;
      params.push(filters.limit);
      paramIndex++;
    }

    if (filters.offset) {
      query += ` OFFSET $${paramIndex}`;
      params.push(filters.offset);
    }

    return this.db.query<IMessageEntity>(query, params);
  }

  async deleteMessages(filters: MessageFilters): Promise<number> {
    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (filters.sender) {
      conditions.push(`sender = $${paramIndex}`);
      params.push(filters.sender);
      paramIndex++;
    }

    if (filters.type) {
      conditions.push(`type = $${paramIndex}`);
      params.push(filters.type);
      paramIndex++;
    }

    if (filters.fromTimestamp) {
      conditions.push(`timestamp >= $${paramIndex}`);
      params.push(filters.fromTimestamp);
      paramIndex++;
    }

    if (filters.toTimestamp) {
      conditions.push(`timestamp <= $${paramIndex}`);
      params.push(filters.toTimestamp);
      paramIndex++;
    }

    let query = 'DELETE FROM messages';
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' RETURNING *';

    const deleted = await this.db.query<IMessageEntity>(query, params);
    return deleted.length;
  }

  async countMessages(filters: MessageFilters): Promise<number> {
    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    if (filters.sender) {
      conditions.push(`sender = $${paramIndex}`);
      params.push(filters.sender);
      paramIndex++;
    }

    if (filters.type) {
      conditions.push(`type = $${paramIndex}`);
      params.push(filters.type);
      paramIndex++;
    }

    if (filters.fromTimestamp) {
      conditions.push(`timestamp >= $${paramIndex}`);
      params.push(filters.fromTimestamp);
      paramIndex++;
    }

    if (filters.toTimestamp) {
      conditions.push(`timestamp <= $${paramIndex}`);
      params.push(filters.toTimestamp);
    }

    let query = 'SELECT COUNT(*) as count FROM messages';
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    const result = await this.db.queryOne<{ count: string }>(query, params);
    return result ? parseInt(result.count, 10) : 0;
  }
}
