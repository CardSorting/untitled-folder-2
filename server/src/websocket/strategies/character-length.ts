import { IStreamStrategy } from '../types/stream';

interface CharacterLengthOptions {
  // Minimum characters before considering emission
  minLength?: number;
  // Maximum buffer size before forced emission
  maxLength?: number;
  // Whether to respect word boundaries
  wordBoundaries?: boolean;
  // Whether to allow partial words at boundaries
  allowPartialWords?: boolean;
  // Minimum complete words required
  minWords?: number;
}

export class CharacterLengthStrategy implements IStreamStrategy {
  private readonly minLength: number;
  private readonly maxLength: number;
  private readonly wordBoundaries: boolean;
  private readonly allowPartialWords: boolean;
  private readonly minWords: number;

  constructor(options: CharacterLengthOptions = {}) {
    this.minLength = options.minLength || 100;
    this.maxLength = options.maxLength || 1000;
    this.wordBoundaries = options.wordBoundaries ?? true;
    this.allowPartialWords = options.allowPartialWords ?? false;
    this.minWords = options.minWords || 10;
  }

  public shouldEmitContent(buffer: string): boolean {
    // Don't emit if buffer is too short
    if (!buffer || buffer.length < this.minLength) {
      return false;
    }

    // Force emit if buffer is too long
    if (buffer.length >= this.maxLength) {
      return this.findSafeEmissionPoint(buffer);
    }

    // Check word count if minimum is set
    if (this.minWords > 0) {
      const wordCount = this.countWords(buffer);
      if (wordCount < this.minWords) {
        return false;
      }
    }

    // If we respect word boundaries, ensure we're at a proper boundary
    if (this.wordBoundaries && !this.allowPartialWords) {
      return this.isAtWordBoundary(buffer);
    }

    return true;
  }

  private findSafeEmissionPoint(buffer: string): boolean {
    if (!this.wordBoundaries) {
      return true;
    }

    // Look for the last complete sentence within maxLength
    const lastSentence = buffer.slice(0, this.maxLength).match(/[^.!?]*[.!?]\s*/g);
    if (lastSentence) {
      return true;
    }

    // If no sentence break, look for the last complete word
    const lastSpace = buffer.slice(0, this.maxLength).lastIndexOf(' ');
    if (lastSpace > this.minLength) {
      return true;
    }

    // If we allow partial words or we're past maxLength, emit anyway
    return this.allowPartialWords || buffer.length > this.maxLength;
  }

  private isAtWordBoundary(buffer: string): boolean {
    // Check if the buffer ends with whitespace or punctuation
    return /[\s.!?,;:)\]}]$/.test(buffer);
  }

  private countWords(buffer: string): number {
    // Split on whitespace and filter out empty strings
    return buffer.trim().split(/\s+/).filter(word => word.length > 0).length;
  }

  public static createWithDefaults(): CharacterLengthStrategy {
    return new CharacterLengthStrategy({
      minLength: 100,
      maxLength: 1000,
      wordBoundaries: true,
      allowPartialWords: false,
      minWords: 10
    });
  }
}
