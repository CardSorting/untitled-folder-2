import { Socket } from 'socket.io';
import { WebSocketMessage } from '../../types/websocket';
import { IAIStreamHandler, IStreamBuffer, IStreamEmitter, IStreamProcessor, IStreamStrategy, StreamConfig } from '../types/stream';
import { StreamBuffer } from '../streams/buffer';
import { SocketStreamEmitter } from '../streams/emitter';
import { AnthropicStreamProcessor, StreamProcessorFactory } from '../streams/processor';
import { 
  CombinedStrategy,
  CharacterLengthStrategy,
  SentenceBasedStrategy,
  SemanticContextStrategy
} from '../strategies/stream-strategies';
import { AnthropicClient } from './anthropic-client';

export class AnthropicStreamHandler implements IAIStreamHandler {
  private static instance: AnthropicStreamHandler | null = null;
  private strategy: IStreamStrategy;
  private readonly modelClient: AnthropicClient;
  private readonly processor: IStreamProcessor;

  private constructor() {
    // Use strict strategy by default for better context preservation
    this.strategy = CombinedStrategy.createStrict();
    this.modelClient = AnthropicClient.createFromEnv();
    this.processor = StreamProcessorFactory.createAnthropicProcessor();
  }

  private setStrategy(type: 'strict' | 'default' | 'lenient'): void {
    switch (type) {
      case 'strict':
        this.strategy = CombinedStrategy.createStrict();
        break;
      case 'lenient':
        this.strategy = CombinedStrategy.createLenient();
        break;
      default:
        this.strategy = CombinedStrategy.createDefault();
    }
  }

  public static getInstance(): AnthropicStreamHandler {
    if (!AnthropicStreamHandler.instance) {
      AnthropicStreamHandler.instance = new AnthropicStreamHandler();
    }
    return AnthropicStreamHandler.instance;
  }

  public configure(config: StreamConfig): void {
    if (config.mode) {
      this.setStrategy(config.mode as 'strict' | 'default' | 'lenient');
    }

    // Allow custom strategy configuration
    if (config.custom) {
      this.strategy = new CombinedStrategy([
        new CharacterLengthStrategy(config.custom.characterLength),
        new SentenceBasedStrategy(config.custom.sentenceBased),
        new SemanticContextStrategy(config.custom.semanticContext)
      ], config.custom.requireAll ?? true);
    }
  }

  public async handleMessage(socket: Socket, message: WebSocketMessage): Promise<void> {
    const emitter = new SocketStreamEmitter(socket, message.id);
    const buffer = new StreamBuffer((content) => 
      content.length >= 10 || // Emit after 10 characters
      content.includes('\n') || // Emit on newline
      this.strategy.shouldEmitContent(content) // Or if strategy suggests
    );

    try {
      const stream = await this.modelClient.createStream(message.content);

      for await (const chunk of stream) {
        const processedContent = this.processor.processChunk(chunk);
        
        if (processedContent) {
          buffer.add(processedContent);

          if (buffer.shouldEmit()) {
            const content = buffer.getContent();
            emitter.emitProgress({
              id: `${message.id}-${Date.now()}`,
              type: 'stream',
              content,
              sender: 'ai',
              timestamp: Date.now(),
              parentMessageId: message.id,
              streamComplete: false
            });
            buffer.clear();
          }
        }
      }

      // Emit any remaining content and the final complete message
      const finalContent = buffer.getContent();
      if (finalContent) {
        emitter.emitProgress({
          id: `${message.id}-${Date.now()}`,
          type: 'stream',
          content: finalContent,
              sender: 'ai',
          timestamp: Date.now(),
          parentMessageId: message.id,
          streamComplete: true
        });
      }
    } catch (error) {
      console.error('Anthropic API error:', error);
      emitter.emitError(error instanceof Error ? error : new Error('Unknown error occurred'));
    }
  }
}
