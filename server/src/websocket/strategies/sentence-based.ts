import { IStreamStrategy } from '../types/stream';

interface SentenceBasedOptions {
  // Patterns for different types of sentence boundaries
  sentenceEndings?: RegExp[];
  // Patterns for complete thought boundaries
  completionPatterns?: RegExp[];
  // Minimum words in a sentence to consider it complete
  minWords?: number;
  // Context window size
  contextWindow?: number;
}

export class SentenceBasedStrategy implements IStreamStrategy {
  private readonly sentenceEndRegex: RegExp;
  private readonly completionRegex: RegExp;
  private readonly minWords: number;
  private readonly contextWindow: number;

  constructor(options: SentenceBasedOptions = {}) {
    const defaultSentenceEndings = [
      /[.!?]\s*$/, // Basic sentence endings
      /[.!?][\s"')\]}]*$/, // Endings with quotes or brackets
      /[:;]\s*$/, // Soft breaks
    ];

    const defaultCompletionPatterns = [
      /^[-•*]\s.*$/, // List items
      /^\d+\.\s.*$/, // Numbered items
      /```[\s\S]*?```/, // Code blocks
      /"[^"]*"/, // Quoted text
      /\([^)]*\)/, // Parenthetical
    ];

    this.sentenceEndRegex = new RegExp(
      (options.sentenceEndings || defaultSentenceEndings)
        .map(p => p.source)
        .join('|')
    );

    this.completionRegex = new RegExp(
      (options.completionPatterns || defaultCompletionPatterns)
        .map(p => p.source)
        .join('|')
    );

    this.minWords = options.minWords || 5;
    this.contextWindow = options.contextWindow || 2;
  }

  public shouldEmitContent(buffer: string): boolean {
    // Don't emit if buffer is too short
    if (!buffer || buffer.trim().length === 0) {
      return false;
    }

    // Count words in buffer
    const words = buffer.trim().split(/\s+/);
    if (words.length < this.minWords) {
      return false;
    }

    // Check for incomplete structures
    if (this.hasUnmatchedStructures(buffer)) {
      return false;
    }

    // Check if we have a complete sentence or thought
    const hasCompleteSentence = this.sentenceEndRegex.test(buffer);
    const hasCompleteThought = this.completionRegex.test(buffer);

    // If we have neither, don't emit
    if (!hasCompleteSentence && !hasCompleteThought) {
      return false;
    }

    // Check context window
    const sentences = this.splitIntoSentences(buffer);
    return sentences.length >= this.contextWindow;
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

  private splitIntoSentences(text: string): string[] {
    return text
      .split(new RegExp(this.sentenceEndRegex))
      .filter(s => s.trim().length > 0);
  }

  private escapeRegExp(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
