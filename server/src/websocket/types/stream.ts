import { Socket } from 'socket.io';
import { WebSocketMessage } from '../../types/websocket';

export interface StreamConfig {
  characterThreshold?: number;
  sentenceEndPatterns?: RegExp[];
}

export interface IStreamBuffer {
  add(content: string): void;
  shouldEmit(): boolean;
  clear(): void;
  getContent(): string;
}

export interface IStreamProcessor {
  processChunk(chunk: any): string | null;
}

export interface IStreamEmitter {
  emitProgress(content: string): void;
  emitComplete(content: string): void;
  emitError(error: Error): void;
}

export interface IStreamStrategy {
  shouldEmitContent(buffer: string): boolean;
}

export interface IModelClient {
  createStream(message: string): Promise<any>;
}

export interface IAIStreamHandler {
  handleMessage(socket: Socket, message: WebSocketMessage): Promise<void>;
  configure(config: StreamConfig): void;
}
