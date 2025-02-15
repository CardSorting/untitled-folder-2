import { v4 as uuidv4 } from 'uuid';
import { ConnectionStateChanged } from '../events/ConnectionStateChanged';

export interface Message {
  id: string;
  content: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

interface ConnectionConfig {
  maxRetries?: number;
  onStateChange?: (event: ConnectionStateChanged) => void;
}

export class WebSocketConnection {
  private connected: boolean = false;
  private messageQueue: Message[] = [];
  private readonly maxRetries: number;
  private onStateChangeHandler?: (event: ConnectionStateChanged) => void;

  constructor(config: ConnectionConfig = {}) {
    this.maxRetries = config.maxRetries || 3;
    this.onStateChangeHandler = config.onStateChange;
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public connect(): void {
    this.connected = true;
    this.emitStateChange(true);
  }

  public disconnect(error?: string): void {
    this.connected = false;
    this.emitStateChange(false, error);
  }

  private emitStateChange(connected: boolean, error?: string): void {
    if (this.onStateChangeHandler) {
      this.onStateChangeHandler(new ConnectionStateChanged(connected, error));
    }
  }

  public enqueueMessage(message: Message): void {
    this.messageQueue.push(message);
  }

  public getQueuedMessages(): ReadonlyArray<Message> {
    return [...this.messageQueue];
  }

  public clearQueue(): void {
    this.messageQueue = [];
  }

  public processQueue(): void {
    if (!this.connected || this.messageQueue.length === 0) {
      return;
    }

    // Process messages in FIFO order
    const processedMessages: Message[] = [];
    for (const message of this.messageQueue) {
      try {
        // In a real implementation, this would send the message over WebSocket
        console.log('Processing message:', message);
        processedMessages.push(message);
      } catch (error) {
        console.error('Failed to process message:', error);
        break;
      }
    }

    // Remove processed messages from queue
    this.messageQueue = this.messageQueue.filter(
      msg => !processedMessages.includes(msg)
    );
  }

  public sendMessage(content: string, metadata?: Record<string, unknown>): void {
    const message: Message = {
      id: uuidv4(),
      content,
      timestamp: new Date(),
      metadata
    };

    if (!this.connected) {
      this.enqueueMessage(message);
      return;
    }

    // In a real implementation, this would send the message over WebSocket
    console.log('Sending message:', message);
  }
}
