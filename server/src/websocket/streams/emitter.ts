import { Socket } from 'socket.io';
import { IStreamEmitter, StreamEmitterConfig } from '../types/stream';
import { WebSocketMessage } from '../../types/websocket';

export class SocketStreamEmitter implements IStreamEmitter {
  private readonly config: StreamEmitterConfig;

  constructor(socket: Socket, messageId: string, sessionId: string) {
    this.config = {
      socket,
      messageId,
      sessionId
    };
  }

  public getConfig(): StreamEmitterConfig {
    return this.config;
  }

  public emitProgress(message: WebSocketMessage): void {
    this.config.socket.emit('message', message);
  }

  public emitComplete(message: WebSocketMessage): void {
    this.config.socket.emit('message', message);
  }

  public emitError(error: Error): void {
    const message: WebSocketMessage = {
      id: this.config.messageId,
      type: 'error',
      content: error.message,
      sender: 'system',
      timestamp: Date.now(),
      sessionId: this.config.sessionId
    };
    this.config.socket.emit('message', message);
  }

}
