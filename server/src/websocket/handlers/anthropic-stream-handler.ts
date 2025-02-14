import { Socket } from 'socket.io';
import { WebSocketMessage } from '../../types/websocket';
import { IAIStreamHandler, IStreamBuffer, IStreamEmitter, IStreamProcessor, IStreamStrategy, StreamConfig } from '../types/stream';
import { StreamBuffer } from '../streams/buffer';
import { SocketStreamEmitter } from '../streams/emitter';
import { AnthropicStreamProcessor, StreamProcessorFactory } from '../streams/processor';
import { CombinedStrategy } from '../strategies/stream-strategies';
import { AnthropicClient } from './anthropic-client';

export class AnthropicStreamHandler implements IAIStreamHandler {
  private static instance: AnthropicStreamHandler | null = null;
  private strategy: IStreamStrategy;
  private readonly modelClient: AnthropicClient;
  private readonly processor: IStreamProcessor;

  private constructor() {
    this.strategy = CombinedStrategy.createDefault();
    this.modelClient = AnthropicClient.createFromEnv();
    this.processor = StreamProcessorFactory.createAnthropicProcessor();
  }

  public static getInstance(): AnthropicStreamHandler {
    if (!AnthropicStreamHandler.instance) {
      AnthropicStreamHandler.instance = new AnthropicStreamHandler();
    }
    return AnthropicStreamHandler.instance;
  }

  public configure(config: StreamConfig): void {
    // Update strategy based on configuration
    if (config.characterThreshold || config.sentenceEndPatterns) {
      this.strategy = CombinedStrategy.createDefault();
    }
  }

  public async handleMessage(socket: Socket, message: WebSocketMessage): Promise<void> {
    const responseId = `response-${message.id}`;
    const emitter = new SocketStreamEmitter(socket, responseId);
    const buffer = new StreamBuffer((content) => this.strategy.shouldEmitContent(content));

    try {
      const stream = await this.modelClient.createStream(message.content);

      for await (const chunk of stream) {
        const processedContent = this.processor.processChunk(chunk);
        
        if (processedContent) {
          buffer.add(processedContent);

          if (buffer.shouldEmit()) {
            emitter.emitProgress(buffer.getContent());
            buffer.clear();
          }
        }
      }

      // Emit any remaining content and the final complete message
      const finalContent = buffer.getContent();
      if (finalContent) {
        emitter.emitComplete(finalContent);
      }
    } catch (error) {
      console.error('Anthropic API error:', error);
      emitter.emitError(error instanceof Error ? error : new Error('Unknown error occurred'));
    }
  }
}
