import { Result } from '../../../shared/types/Result';
import { ValidationError } from '../../../shared/errors/AppError';

export class MessageContent {
  public static readonly MAX_LENGTH = 10000; // Example max length

  private constructor(private readonly value: string) {}

  public static create(content: string): Result<MessageContent> {
    if (!content) {
      return Result.fail('Message content cannot be empty');
    }

    const trimmedContent = content.trim();
    
    if (trimmedContent.length === 0) {
      return Result.fail('Message content cannot be empty or only whitespace');
    }

    if (trimmedContent.length > MessageContent.MAX_LENGTH) {
      return Result.fail(`Message content cannot exceed ${MessageContent.MAX_LENGTH} characters`);
    }

    // Additional content validation rules could be added here
    // For example, checking for prohibited content, formatting requirements, etc.

    return Result.ok(new MessageContent(trimmedContent));
  }

  public getValue(): string {
    return this.value;
  }

  public equals(content?: MessageContent): boolean {
    if (content === null || content === undefined) {
      return false;
    }
    return this.value === content.value;
  }

  public getLength(): number {
    return this.value.length;
  }

  public containsUrls(): boolean {
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    return urlRegex.test(this.value);
  }

  public getPreview(length: number = 50): string {
    if (this.value.length <= length) {
      return this.value;
    }
    return `${this.value.substring(0, length)}...`;
  }
}
