import { ConnectionStateChanged, createConnectionStateChangedEvent } from '../events/ConnectionStateChanged';

export interface Message {
  id: string;
  content: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface QueuedMessage extends Message {
  retryCount: number;
  lastAttempt?: Date;
  error?: string;
}

export interface ConnectionState {
  connected: boolean;
  lastConnected: Date | null;
  retryCount: number;
  error?: string;
}

export class WebSocketConnection {
  private state: ConnectionState;
  private messageQueue: QueuedMessage[];
  private readonly maxRetries: number;
  private eventHandlers: ((event: ConnectionStateChanged) => void)[];

  constructor(maxRetries: number = 5) {
    this.state = {
      connected: false,
      lastConnected: null,
      retryCount: 0
    };
    this.messageQueue = [];
    this.maxRetries = maxRetries;
    this.eventHandlers = [];
  }

  public onStateChange(handler: (event: ConnectionStateChanged) => void): void {
    this.eventHandlers.push(handler);
  }

  private emitStateChange(connected: boolean, error?: string): void {
    const event = createConnectionStateChangedEvent(connected, error, {
      retryAttempt: this.state.retryCount,
      lastConnected: this.state.lastConnected
    });
    
    this.eventHandlers.forEach(handler => handler(event));
  }

  public connect(): void {
    if (!this.state.connected) {
      this.state = {
        ...this.state,
        connected: true,
        lastConnected: new Date(),
        error: undefined
      };
      this.emitStateChange(true);
    }
  }

  public disconnect(error?: string): void {
    if (this.state.connected) {
      this.state = {
        ...this.state,
        connected: false,
        error
      };
      this.emitStateChange(false, error);
    }
  }

  public enqueueMessage(message: Message): void {
    if (!this.state.connected) {
      const queuedMessage: QueuedMessage = {
        ...message,
        retryCount: 0
      };
      this.messageQueue.push(queuedMessage);
    }
  }

  public markMessageFailed(messageId: string, error: string): void {
    const message = this.messageQueue.find(m => m.id === messageId);
    if (message) {
      message.retryCount++;
      message.lastAttempt = new Date();
      message.error = error;

      if (message.retryCount >= this.maxRetries) {
        this.messageQueue = this.messageQueue.filter(m => m.id !== messageId);
      }
    }
  }

  public getQueuedMessages(): ReadonlyArray<QueuedMessage> {
    return [...this.messageQueue];
  }

  public isConnected(): boolean {
    return this.state.connected;
  }

  public getState(): Readonly<ConnectionState> {
    return { ...this.state };
  }

  public incrementRetryCount(): void {
    this.state = {
      ...this.state,
      retryCount: this.state.retryCount + 1
    };
  }

  public resetRetryCount(): void {
    this.state = {
      ...this.state,
      retryCount: 0
    };
  }

  public clearMessageQueue(): void {
    this.messageQueue = [];
  }
}
