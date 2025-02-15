export interface IMessageEntity {
  id: string;
  content: string;
  sender: string;
  type: 'message' | 'stream' | 'error';
  timestamp: number;
  createdAt: Date;
}

export interface MessageFilters {
  sender?: string;
  type?: 'message' | 'stream' | 'error';
  fromTimestamp?: number;
  toTimestamp?: number;
  limit?: number;
  offset?: number;
}
