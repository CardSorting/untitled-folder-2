import { ChatSession } from '../entities/ChatSession';
import { Result } from '../../../shared/types/Result';

export interface ChatSessionFilters {
  fromDate?: Date;
  toDate?: Date;
  hasMessages?: boolean;
  isActive?: boolean;
  limit?: number;
  offset?: number;
}

export interface IChatSessionRepository {
  save(session: ChatSession): Promise<Result<void>>;
  findById(id: string): Promise<Result<ChatSession>>;
  findAll(filters?: ChatSessionFilters): Promise<Result<ChatSession[]>>;
  update(session: ChatSession): Promise<Result<void>>;
  delete(id: string): Promise<Result<void>>;
  exists(id: string): Promise<Result<boolean>>;
  count(filters?: ChatSessionFilters): Promise<Result<number>>;
  findLatestActive(): Promise<Result<ChatSession | null>>;
  findByName(name: string): Promise<Result<ChatSession[]>>;
}

export interface IChatSessionRepositoryFactory {
  create(): Promise<Result<IChatSessionRepository>>;
}
