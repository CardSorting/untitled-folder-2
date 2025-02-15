import { AbstractMessageRepository } from '../AbstractMessageRepository';
import { IMessageEntity } from '../../interfaces/database/IMessageEntity';
import { IDatabase } from '../../interfaces/database/IDatabase';
import { v4 as uuidv4 } from 'uuid';

export class PostgresMessageRepository extends AbstractMessageRepository {
  constructor(db: IDatabase) {
    super(db);
  }

  async saveMessage(message: Omit<IMessageEntity, 'id' | 'createdAt'>): Promise<IMessageEntity> {
    const query = `
      INSERT INTO messages (id, content, sender, type, timestamp)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;

    const id = uuidv4();
    const result = await this.db.queryOne<IMessageEntity>(query, [
      id,
      message.content,
      message.sender,
      message.type,
      message.timestamp
    ]);

    if (!result) {
      throw new Error('Failed to save message');
    }

    return result;
  }

  async getMessage(id: string): Promise<IMessageEntity | null> {
    const query = 'SELECT * FROM messages WHERE id = $1';
    return this.db.queryOne<IMessageEntity>(query, [id]);
  }

  async updateMessage(id: string, message: Partial<IMessageEntity>): Promise<IMessageEntity | null> {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    // Build dynamic update query based on provided fields
    if (message.content !== undefined) {
      updates.push(`content = $${paramIndex}`);
      values.push(message.content);
      paramIndex++;
    }
    if (message.sender !== undefined) {
      updates.push(`sender = $${paramIndex}`);
      values.push(message.sender);
      paramIndex++;
    }
    if (message.type !== undefined) {
      updates.push(`type = $${paramIndex}`);
      values.push(message.type);
      paramIndex++;
    }
    if (message.timestamp !== undefined) {
      updates.push(`timestamp = $${paramIndex}`);
      values.push(message.timestamp);
      paramIndex++;
    }

    if (updates.length === 0) {
      return this.getMessage(id);
    }

    values.push(id);
    const query = `
      UPDATE messages
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    return this.db.queryOne<IMessageEntity>(query, values);
  }

  async deleteMessage(id: string): Promise<boolean> {
    const query = 'DELETE FROM messages WHERE id = $1 RETURNING *';
    const result = await this.db.queryOne<IMessageEntity>(query, [id]);
    return result !== null;
  }

  // Initialize the messages table if it doesn't exist
  async initializeTable(): Promise<void> {
    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS messages (
        id UUID PRIMARY KEY,
        content TEXT NOT NULL,
        sender VARCHAR(255) NOT NULL,
        type VARCHAR(50) NOT NULL,
        timestamp BIGINT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      )
    `;

    const createIndexQueries = [
      'CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp)',
      'CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender)',
      'CREATE INDEX IF NOT EXISTS idx_messages_type ON messages(type)'
    ];

    await this.db.transaction(async () => {
      await this.db.query(createTableQuery);
      for (const indexQuery of createIndexQueries) {
        await this.db.query(indexQuery);
      }
    });
  }
}
