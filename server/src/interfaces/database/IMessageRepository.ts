import { IMessageEntity, MessageFilters } from './IMessageEntity';
import { IDatabase } from './IDatabase';

export interface IMessageRepository {
  saveMessage(message: Omit<IMessageEntity, 'id' | 'createdAt'>): Promise<IMessageEntity>;
  getMessage(id: string): Promise<IMessageEntity | null>;
  getMessages(filters: MessageFilters): Promise<IMessageEntity[]>;
  deleteMessage(id: string): Promise<boolean>;
  deleteMessages(filters: MessageFilters): Promise<number>;
  updateMessage(id: string, message: Partial<IMessageEntity>): Promise<IMessageEntity | null>;
  countMessages(filters: MessageFilters): Promise<number>;
}

export interface IMessageRepositoryFactory {
  createRepository(database: IDatabase): IMessageRepository;
}
