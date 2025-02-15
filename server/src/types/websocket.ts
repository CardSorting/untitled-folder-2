export interface WebSocketMessage {
  id: string;
  type: 'message' | 'stream' | 'error';
  content: string;
  sender: 'user' | 'ai' | 'system';
  timestamp: number;
  streamComplete?: boolean;
  parentMessageId?: string;
}

export interface StreamingMessage extends WebSocketMessage {
  type: 'stream';
  parentMessageId: string;
  streamComplete: boolean;
}

export interface WebSocketState {
  connected: boolean;
  error?: string;
}
