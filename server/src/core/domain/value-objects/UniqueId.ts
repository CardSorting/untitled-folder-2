import { v4 as uuidv4 } from 'uuid';
import { Result } from '../../../shared/types/Result';
import { ValidationError } from '../../../shared/errors/AppError';

export class UniqueId {
  private constructor(private readonly value: string) {}

  public static create(id?: string): Result<UniqueId> {
    const uuid = id || uuidv4();
    
    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(uuid)) {
      return Result.fail('Invalid UUID format');
    }

    return Result.ok(new UniqueId(uuid));
  }

  public getValue(): string {
    return this.value;
  }

  public equals(id?: UniqueId): boolean {
    if (id === null || id === undefined) {
      return false;
    }
    return this.value === id.value;
  }
}
