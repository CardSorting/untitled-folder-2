export interface WebSocketMessage {
  id: string;
  type: 'message' | 'stream' | 'error';
  content: string;
  sender: string;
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

export interface WebSocketEventMap {
  message: WebSocketMessage;
  stateChange: WebSocketState;
  error: Error;
}

export type WebSocketEventHandler<T extends keyof WebSocketEventMap> = (
  data: WebSocketEventMap[T]
) => void;

export interface IWebSocketService {
  connect(): Promise<void>;
  disconnect(): void;
  sendMessage(message: string): void;
  onMessage(handler: WebSocketEventHandler<'message'>): void;
  onStateChange(handler: WebSocketEventHandler<'stateChange'>): void;
  onError(handler: WebSocketEventHandler<'error'>): void;
  removeListener<T extends keyof WebSocketEventMap>(
    event: T,
    handler: WebSocketEventHandler<T>
  ): void;
}
