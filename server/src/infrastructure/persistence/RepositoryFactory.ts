import { IMessageRepository } from '@core/domain/repositories/IMessageRepository';
import { IChatSessionRepository } from '@core/domain/repositories/IChatSessionRepository';
import { MessageRepository } from './MessageRepository';
import { ChatSessionRepository } from './ChatSessionRepository';
import { Result } from '@shared/types/Result';
import { InMemoryDatabase } from './InMemoryDatabase';

export interface DatabaseConfig {
  type: 'postgres' | 'mongodb';
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
}

export interface IRepositoryFactory {
  createMessageRepository(): Promise<Result<IMessageRepository>>;
  createChatSessionRepository(): Promise<Result<IChatSessionRepository>>;
}

export class RepositoryFactory implements IRepositoryFactory {
  private dbContext: any;
  private static instance: RepositoryFactory;

  private constructor(private config: DatabaseConfig) {}

  public static async initialize(config: DatabaseConfig): Promise<Result<RepositoryFactory>> {
    try {
      if (!RepositoryFactory.instance) {
        const factory = new RepositoryFactory(config);
        await factory.initializeDatabase();
        RepositoryFactory.instance = factory;
      }
      return Result.ok(RepositoryFactory.instance);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown database initialization error';
      return Result.fail(`Failed to initialize repository factory: ${errorMessage}`);
    }
  }

  private async initializeDatabase(): Promise<void> {
    // For development, use in-memory database
    if (process.env.NODE_ENV !== 'production') {
      this.dbContext = InMemoryDatabase.getInstance();
      return;
    }

    // Here you would initialize your production database connection
    // For example, with TypeORM, Prisma, or a custom database client
    throw new Error('Production database not yet implemented');
  }

  public async createMessageRepository(): Promise<Result<IMessageRepository>> {
    try {
      return Result.ok(new MessageRepository(this.dbContext));
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return Result.fail(`Failed to create message repository: ${errorMessage}`);
    }
  }

  public async createChatSessionRepository(): Promise<Result<IChatSessionRepository>> {
    try {
      return Result.ok(new ChatSessionRepository(this.dbContext));
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return Result.fail(`Failed to create chat session repository: ${errorMessage}`);
    }
  }

  public async disconnect(): Promise<Result<void>> {
    try {
      if (process.env.NODE_ENV === 'production') {
        // Here you would close your production database connection
        throw new Error('Production database disconnect not yet implemented');
      }
      return Result.ok(undefined);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return Result.fail(`Failed to disconnect from database: ${errorMessage}`);
    }
  }
}
