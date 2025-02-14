import { Socket } from 'socket.io';
import { IStreamEmitter } from '../types/stream';
import { WebSocketMessage } from '../../types/websocket';

export class SocketStreamEmitter implements IStreamEmitter {
  constructor(
    private readonly socket: Socket,
    private readonly messageId: string
  ) {}

  public emitProgress(content: string): void {
    this.emit('stream', content);
  }

  public emitComplete(content: string): void {
    this.emit('message', content);
  }

  public emitError(error: Error): void {
    const message: WebSocketMessage = {
      id: this.messageId,
      type: 'error',
      content: error.message,
      sender: 'system',
      timestamp: Date.now()
    };
    this.socket.emit('message', message);
  }

  private emit(type: 'stream' | 'message', content: string): void {
    const message: WebSocketMessage = {
      id: this.messageId,
      type,
      content,
      sender: 'ai',
      timestamp: Date.now()
    };
    this.socket.emit('message', message);
  }
}
