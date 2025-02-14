export interface WebSocketMessage {
  id: string;
  type: 'message' | 'stream' | 'error';
  content: string;
  sender: 'user' | 'ai';
  timestamp: number;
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
