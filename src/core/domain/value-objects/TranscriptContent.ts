export class TranscriptContent {
  private constructor(private readonly value: string) {
    if (!value || value.trim().length === 0) {
      throw new Error('Transcript content cannot be empty');
    }
  }

  public static create(value: string): TranscriptContent {
    return new TranscriptContent(value.trim());
  }

  public getValue(): string {
    return this.value;
  }

  public equals(other: TranscriptContent): boolean {
    return this.value === other.value;
  }
}
