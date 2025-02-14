import Anthropic from '@anthropic-ai/sdk';
import { IModelClient } from '../types/stream';

export class AnthropicClient implements IModelClient {
  private readonly anthropic: Anthropic;

  constructor(apiKey: string) {
    this.anthropic = new Anthropic({
      apiKey
    });
  }

  public async createStream(message: string) {
    return this.anthropic.messages.create({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: message
        }
      ],
      stream: true
    });
  }

  public static createFromEnv(): AnthropicClient {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY environment variable is required');
    }
    return new AnthropicClient(apiKey);
  }
}
