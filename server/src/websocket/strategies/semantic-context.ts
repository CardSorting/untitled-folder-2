import { IStreamStrategy } from '../types/stream';

interface SemanticContextOptions {
  // Minimum semantic units (like complete thoughts) required
  minSemanticUnits?: number;
  // Maximum semantic units before forced emission
  maxSemanticUnits?: number;
  // Whether to require topic completion
  requireTopicCompletion?: boolean;
  // Patterns indicating topic transitions
  topicTransitionPatterns?: RegExp[];
}

export class SemanticContextStrategy implements IStreamStrategy {
  private readonly minSemanticUnits: number;
  private readonly maxSemanticUnits: number;
  private readonly requireTopicCompletion: boolean;
  private readonly topicTransitionRegex: RegExp;

  constructor(options: SemanticContextOptions = {}) {
    this.minSemanticUnits = options.minSemanticUnits || 1;
    this.maxSemanticUnits = options.maxSemanticUnits || 5;
    this.requireTopicCompletion = options.requireTopicCompletion ?? true;

    const defaultTransitionPatterns = [
      /^However,?\s/,
      /^Moreover,?\s/,
      /^Furthermore,?\s/,
      /^In addition,?\s/,
      /^On the other hand,?\s/,
      /^For example,?\s/,
      /^Therefore,?\s/,
      /^As a result,?\s/,
      /^In conclusion,?\s/,
    ];

    this.topicTransitionRegex = new RegExp(
      (options.topicTransitionPatterns || defaultTransitionPatterns)
        .map(p => p.source)
        .join('|')
    );
  }

  public shouldEmitContent(buffer: string): boolean {
    // Don't emit empty buffers
    if (!buffer || buffer.trim().length === 0) {
      return false;
    }

    // Count semantic units
    const semanticUnits = this.countSemanticUnits(buffer);
    
    // Don't emit if we don't have enough semantic units
    if (semanticUnits < this.minSemanticUnits) {
      return false;
    }

    // Force emit if we have too many semantic units
    if (semanticUnits >= this.maxSemanticUnits) {
      return this.isAtTopicBoundary(buffer);
    }

    // Check for complete thoughts and topic boundaries
    if (this.requireTopicCompletion) {
      return this.isCompleteThought(buffer) && this.isAtTopicBoundary(buffer);
    }

    return this.isCompleteThought(buffer);
  }

  private countSemanticUnits(text: string): number {
    // Split on common semantic unit boundaries
    const units = text.split(/[.!?]+\s+(?=[A-Z])/);
    return units.filter(unit => unit.trim().length > 0).length;
  }

  private isCompleteThought(text: string): boolean {
    // Check for incomplete structures
    if (this.hasUnmatchedStructures(text)) {
      return false;
    }

    // Check for dangling conjunctions or prepositions
    if (/(?:and|or|but|nor|for|so|yet|with|in|on|at|to)\s*$/.test(text)) {
      return false;
    }

    // Check for incomplete list items
    if (/^[-•*]\s[^.!?]*$/.test(text)) {
      return false;
    }

    return true;
  }

  private isAtTopicBoundary(text: string): boolean {
    // Check if we're at a natural topic transition
    const lastSentence = text.split(/[.!?]\s+/).pop() || '';
    return !this.topicTransitionRegex.test(lastSentence);
  }

  private hasUnmatchedStructures(text: string): boolean {
    const structures = [
      { open: '(', close: ')' },
      { open: '[', close: ']' },
      { open: '{', close: '}' },
      { open: '"', close: '"' },
      { open: '```', close: '```' },
    ];

    return structures.some(({ open, close }) => {
      const openCount = (text.match(new RegExp(this.escapeRegExp(open), 'g')) || []).length;
      const closeCount = (text.match(new RegExp(this.escapeRegExp(close), 'g')) || []).length;
      return openCount !== closeCount;
    });
  }

  private escapeRegExp(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  public static createWithDefaults(): SemanticContextStrategy {
    return new SemanticContextStrategy({
      minSemanticUnits: 1,
      maxSemanticUnits: 5,
      requireTopicCompletion: true
    });
  }
}
