import { IStreamProcessor } from '../types/stream';

export class AnthropicStreamProcessor implements IStreamProcessor {
  public processChunk(chunk: any): string | null {
    if (chunk.type === 'content_block_delta' && 'text' in chunk.delta) {
      return chunk.delta.text;
    }
    return null;
  }
}

// Factory for creating different types of processors
export class StreamProcessorFactory {
  public static createAnthropicProcessor(): IStreamProcessor {
    return new AnthropicStreamProcessor();
  }
}
