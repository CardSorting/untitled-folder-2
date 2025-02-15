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

  private async retryWithBackoff(
    fn: () => Promise<any>,
    maxRetries: number = 3,
    initialDelay: number = 1000
  ): Promise<any> {
    let retries = 0;
    let delay = initialDelay;

    while (retries < maxRetries) {
      try {
        return await fn();
      } catch (error) {
        retries++;
        if (retries === maxRetries) throw error;
        
        await new Promise(resolve => setTimeout(resolve, delay));
        delay *= 2; // Exponential backoff
      }
    }
  }

  public async handleMessage(socket: Socket, message: WebSocketMessage): Promise<void> {
    const emitter = new SocketStreamEmitter(socket, message.id, message.sessionId);
    const buffer = new StreamBuffer((content) => this.strategy.shouldEmitContent(content));

    let stream;
    try {
      stream = await this.retryWithBackoff(() => this.modelClient.createStream(message.content));
    } catch (error) {
      console.error('Failed to create stream after retries:', error);
      emitter.emitError(new Error('Failed to establish connection. Please try again.'));
      return;
    }

    try {
      let lastEmitTime = Date.now();
      const minEmitInterval = 500; // Minimum time between emissions in ms

      for await (const chunk of stream) {
        try {
          const processedContent = this.processor.processChunk(chunk);
          
          if (processedContent) {
            buffer.add(processedContent);

            const currentTime = Date.now();
            const shouldEmitTime = currentTime - lastEmitTime >= minEmitInterval;

            if (buffer.shouldEmit() || shouldEmitTime) {
              const content = buffer.getContent();
              if (content.trim()) { // Only emit if there's actual content
                emitter.emitProgress({
                  id: `${message.id}-${currentTime}`,
                  type: 'stream',
                  content,
                  sender: 'ai',
                  timestamp: currentTime,
                  parentMessageId: message.id,
                  streamComplete: false,
                  sessionId: message.sessionId
                });
                lastEmitTime = currentTime;
                buffer.clear();
              }
            }
          }
        } catch (chunkError) {
          console.warn('Error processing chunk:', chunkError);
          // Continue processing next chunk instead of failing completely
          continue;
        }
      }

      // Emit any remaining content and the final complete message
      const finalContent = buffer.getContent();
      if (finalContent && finalContent.trim()) {
        emitter.emitProgress({
          id: `${message.id}-${Date.now()}`,
          type: 'stream',
          content: finalContent,
          sender: 'ai',
          timestamp: Date.now(),
          parentMessageId: message.id,
          streamComplete: true,
          sessionId: message.sessionId
        });
      }
    } catch (error) {
      console.error('Stream processing error:', error);
      // Only emit error if we haven't sent any content yet
      if (buffer.getContent().length === 0) {
        emitter.emitError(new Error('An error occurred while processing the message. Please try again.'));
      } else {
        // If we've already sent some content, try to gracefully complete the stream
        emitter.emitProgress({
          id: `${message.id}-${Date.now()}`,
          type: 'stream',
          content: buffer.getContent() + '\n\n[Message truncated due to error]',
          sender: 'ai',
          timestamp: Date.now(),
          parentMessageId: message.id,
          streamComplete: true,
          sessionId: message.sessionId
        });
      }
    }
  }
}
