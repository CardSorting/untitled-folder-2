export interface WebSocketMessage {
  id: string;
  type: 'message' | 'stream' | 'error';
  content: string;
  sender: 'user' | 'ai' | 'system';
  timestamp: number;
}

export interface WebSocketState {
  connected: boolean;
  error?: string;
}
