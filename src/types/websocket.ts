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

export interface IWebSocketService {
  connect(): Promise<void>;
  disconnect(): void;
  sendMessage(message: string): void;
  createSession(name: string): Promise<ChatSession>;
  switchSession(sessionId: string): Promise<void>;
  deleteSession(sessionId: string): Promise<void>;
  renameSession(sessionId: string, name: string): Promise<void>;
  onMessage(handler: WebSocketEventHandler<'message'>): void;
  onStateChange(handler: WebSocketEventHandler<'stateChange'>): void;
  onError(handler: WebSocketEventHandler<'error'>): void;
  onSessionUpdate(handler: WebSocketEventHandler<'sessionUpdate'>): void;
  removeListener<T extends keyof WebSocketEventMap>(
    event: T,
    handler: WebSocketEventHandler<T>
  ): void;
}
