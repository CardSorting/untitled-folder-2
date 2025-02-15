export interface WebSocketMessage {
  id: string;
  type: 'message' | 'stream' | 'error';
  content: string;
  sender: string;
  timestamp: number;
  streamComplete?: boolean;
  parentMessageId?: string;
  sessionId: string;
}

export interface StreamingMessage extends WebSocketMessage {
  type: 'stream';
  parentMessageId: string;
  streamComplete: boolean;
}

export interface ChatSession {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
  messageCount: number;
}

export interface WebSocketState {
  connected: boolean;
  error?: string;
}

export interface WebSocketEventMap {
  message: WebSocketMessage;
  stateChange: WebSocketState;
  error: Error;
  sessionUpdate: ChatSession[];
}

export type WebSocketEventHandler<T extends keyof WebSocketEventMap> = (
  data: WebSocketEventMap[T]
) => void;
