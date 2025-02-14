import Anthropic from '@anthropic-ai/sdk';
import { WebSocketMessage } from '../types/websocket';
import { Socket } from 'socket.io';

export class AnthropicStreamHandler {
  private static instance: AnthropicStreamHandler | null = null;
  private anthropic: Anthropic;

  private constructor() {
    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY
    });
  }

  public static getInstance(): AnthropicStreamHandler {
    if (!AnthropicStreamHandler.instance) {
      AnthropicStreamHandler.instance = new AnthropicStreamHandler();
    }
    return AnthropicStreamHandler.instance;
  }

  public async handleMessage(socket: Socket, message: WebSocketMessage): Promise<void> {
    const responseId = `response-${message.id}`;
    let streamContent = '';

    try {
      const stream = await this.anthropic.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: message.content
          }
        ],
        stream: true
      });

      for await (const chunk of stream) {
        if (chunk.type === 'content_block_delta') {
          if ('text' in chunk.delta) {
            streamContent += chunk.delta.text;
          }
          socket.emit('message', {
            id: responseId,
            type: 'stream',
            content: streamContent,
            sender: 'ai',
            timestamp: Date.now()
          });
        }
      }

      // Send final message
      socket.emit('message', {
        id: responseId,
        type: 'message',
        content: streamContent,
        sender: 'ai',
        timestamp: Date.now()
      });
    } catch (error) {
      console.error('Anthropic API error:', error);
      socket.emit('message', {
        id: responseId,
        type: 'error',
        content: error instanceof Error ? error.message : 'Unknown error occurred',
        sender: 'system',
        timestamp: Date.now()
      });
    }
  }
}
