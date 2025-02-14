import { IStreamBuffer } from '../types/stream';

export class StreamBuffer implements IStreamBuffer {
  private buffer: string = '';
  private fullContent: string = '';

  constructor(
    private readonly strategy: (buffer: string) => boolean
  ) {}

  public add(content: string): void {
    this.buffer += content;
    this.fullContent += content;
  }

  public shouldEmit(): boolean {
    return this.strategy(this.buffer);
  }

  public clear(): void {
    this.buffer = '';
  }

  public getContent(): string {
    return this.fullContent;
  }

  public getCurrentBuffer(): string {
    return this.buffer;
  }
}
