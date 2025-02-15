import { Message } from '../entities/Message';
import { Result } from '../../../shared/types/Result';

export interface MessageFilters {
  sessionId?: string;
  sender?: string;
  fromTimestamp?: Date;
  toTimestamp?: Date;
  limit?: number;
  offset?: number;
}

export interface IMessageRepository {
  save(message: Message): Promise<Result<void>>;
  findById(id: string): Promise<Result<Message>>;
  findBySessionId(sessionId: string): Promise<Result<Message[]>>;
  findByFilters(filters: MessageFilters): Promise<Result<Message[]>>;
  update(message: Message): Promise<Result<void>>;
  delete(id: string): Promise<Result<void>>;
  count(filters: MessageFilters): Promise<Result<number>>;
}

export interface IMessageRepositoryFactory {
  create(): Promise<Result<IMessageRepository>>;
}
