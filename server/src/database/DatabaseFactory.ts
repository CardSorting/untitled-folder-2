import { IDatabase, DatabaseConfig } from '../interfaces/database/IDatabase';
import { IMessageRepository } from '../interfaces/database/IMessageRepository';
import { PostgresDatabase } from './postgresql/PostgresDatabase';
import { PostgresMessageRepository } from './postgresql/PostgresMessageRepository';

export class DatabaseFactory {
  static createDatabase(type: 'postgres', config: DatabaseConfig): IDatabase {
    switch (type) {
      case 'postgres':
        return new PostgresDatabase(config);
      default:
        throw new Error(`Unsupported database type: ${type}`);
    }
  }

  static createMessageRepository(type: 'postgres', database: IDatabase): IMessageRepository {
    switch (type) {
      case 'postgres':
        if (!(database instanceof PostgresDatabase)) {
          throw new Error('Database instance must be PostgresDatabase for postgres repository');
        }
        return new PostgresMessageRepository(database);
      default:
        throw new Error(`Unsupported repository type: ${type}`);
    }
  }

  static async createFromConnectionString(type: 'postgres', connectionString: string): Promise<{
    database: IDatabase;
    messageRepository: IMessageRepository;
  }> {
    switch (type) {
      case 'postgres': {
        const config = PostgresDatabase.parseConnectionString(connectionString);
        const database = this.createDatabase('postgres', config);
        await database.connect();
        
        const repository = this.createMessageRepository('postgres', database);
        if (repository instanceof PostgresMessageRepository) {
          await repository.initializeTable();
        }
        
        return {
          database,
          messageRepository: repository
        };
      }
      default:
        throw new Error(`Unsupported database type: ${type}`);
    }
  }
}
