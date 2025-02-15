import { Socket } from 'socket.io';
import { IStreamEmitter } from '../types/stream';
import { WebSocketMessage } from '../../types/websocket';

export class SocketStreamEmitter implements IStreamEmitter {
  constructor(
    private readonly socket: Socket,
    private readonly messageId: string
  ) {}

  public emitProgress(message: WebSocketMessage): void {
    this.socket.emit('message', message);
  }

  public emitComplete(message: WebSocketMessage): void {
    this.socket.emit('message', message);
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

}
