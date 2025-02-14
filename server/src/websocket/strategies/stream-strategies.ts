import { IStreamStrategy } from '../types/stream';
import { CharacterLengthStrategy } from './character-length';
import { SentenceBasedStrategy } from './sentence-based';
import { SemanticContextStrategy } from './semantic-context';

export { CharacterLengthStrategy } from './character-length';
export { SentenceBasedStrategy } from './sentence-based';
export { SemanticContextStrategy } from './semantic-context';

export class CombinedStrategy implements IStreamStrategy {
  constructor(
    private readonly strategies: IStreamStrategy[],
    private readonly requireAll: boolean = true
  ) {}

  public shouldEmitContent(buffer: string): boolean {
    if (this.requireAll) {
      return this.strategies.every(strategy => 
        strategy.shouldEmitContent(buffer)
      );
    } else {
      return this.strategies.some(strategy => 
        strategy.shouldEmitContent(buffer)
      );
    }
  }

  public static createDefault(): CombinedStrategy {
    return new CombinedStrategy([
      CharacterLengthStrategy.createWithDefaults(),
      new SentenceBasedStrategy(),
      SemanticContextStrategy.createWithDefaults()
    ]);
  }

  public static createStrict(): CombinedStrategy {
    return new CombinedStrategy([
      new CharacterLengthStrategy({
        minLength: 150,
        maxLength: 1500,
        wordBoundaries: true,
        allowPartialWords: false,
        minWords: 15
      }),
      new SentenceBasedStrategy({
        minWords: 10,
        contextWindow: 3
      }),
      new SemanticContextStrategy({
        minSemanticUnits: 2,
        maxSemanticUnits: 4,
        requireTopicCompletion: true
      })
    ], true);
  }

  public static createLenient(): CombinedStrategy {
    return new CombinedStrategy([
      new CharacterLengthStrategy({
        minLength: 50,
        maxLength: 500,
        wordBoundaries: true,
        allowPartialWords: true,
        minWords: 5
      }),
      new SentenceBasedStrategy({
        minWords: 3,
        contextWindow: 1
      }),
      new SemanticContextStrategy({
        minSemanticUnits: 1,
        maxSemanticUnits: 3,
        requireTopicCompletion: false
      })
    ], false);
  }
}
