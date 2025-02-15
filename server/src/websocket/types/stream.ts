import { Socket } from 'socket.io';
import { WebSocketMessage } from '../../types/websocket';

export interface StreamConfig {
  mode?: 'strict' | 'default' | 'lenient';
  custom?: {
    characterLength?: {
      minLength?: number;
      maxLength?: number;
      wordBoundaries?: boolean;
      allowPartialWords?: boolean;
      minWords?: number;
    };
    sentenceBased?: {
      sentenceEndings?: RegExp[];
      completionPatterns?: RegExp[];
      minWords?: number;
      contextWindow?: number;
    };
    semanticContext?: {
      minSemanticUnits?: number;
      maxSemanticUnits?: number;
      requireTopicCompletion?: boolean;
      topicTransitionPatterns?: RegExp[];
    };
    requireAll?: boolean;
  };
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

export interface StreamEmitterConfig {
  socket: Socket;
  messageId: string;
  sessionId: string;
}

export interface IStreamEmitter {
  emitProgress(message: WebSocketMessage): void;
  emitComplete(message: WebSocketMessage): void;
  emitError(error: Error): void;
  getConfig(): StreamEmitterConfig;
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
