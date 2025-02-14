import { IStreamStrategy } from '../types/stream';

export class SentenceBasedStrategy implements IStreamStrategy {
  private readonly sentenceEndRegex: RegExp;

  constructor(patterns: RegExp[] = [/[.!?]\s*$/]) {
    this.sentenceEndRegex = new RegExp(patterns.map(p => p.source).join('|'));
  }

  public shouldEmitContent(buffer: string): boolean {
    return this.sentenceEndRegex.test(buffer);
  }
}

export class CharacterLengthStrategy implements IStreamStrategy {
  constructor(private readonly threshold: number = 100) {}

  public shouldEmitContent(buffer: string): boolean {
    return buffer.length >= this.threshold;
  }
}

export class CombinedStrategy implements IStreamStrategy {
  constructor(
    private readonly strategies: IStreamStrategy[]
  ) {}

  public shouldEmitContent(buffer: string): boolean {
    return this.strategies.every(strategy => 
      strategy.shouldEmitContent(buffer)
    );
  }

  public static createDefault(): CombinedStrategy {
    return new CombinedStrategy([
      new CharacterLengthStrategy(100),
      new SentenceBasedStrategy()
    ]);
  }
}
