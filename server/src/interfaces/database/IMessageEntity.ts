export interface IMessageEntity {
  id: string;
  content: string;
  sender: string;
  type: 'message' | 'stream' | 'error';
  timestamp: number;
  createdAt: Date;
  sessionId: string;
}

export interface IChatSession {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  messageCount: number;
}

export interface MessageFilters {
  sender?: string;
  type?: 'message' | 'stream' | 'error';
  fromTimestamp?: number;
  toTimestamp?: number;
  limit?: number;
  offset?: number;
  sessionId?: string;
}
