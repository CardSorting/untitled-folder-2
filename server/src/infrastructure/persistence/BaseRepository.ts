import { Result } from '../../shared/types/Result';
import { Entity } from '../../core/domain/entities/Entity';
import { DomainEvents } from '../../core/domain/events/DomainEvent';
import { UniqueId } from '../../core/domain/value-objects/UniqueId';

export abstract class BaseRepository<T extends Entity<any>> {
  constructor(
    protected readonly dbContext: any,
    protected readonly collectionName: string
  ) {}

  protected abstract toDomain(entity: any): Result<T>;
  protected abstract toPersistence(domain: T): any;

  protected async saveAndDispatchEvents(domain: T): Promise<Result<void>> {
    try {
      const persistenceData = this.toPersistence(domain);
      await this.dbContext.save(this.collectionName, domain.getId(), persistenceData);

      // Dispatch domain events after successful save
      const events = domain.getDomainEvents();
      domain.clearDomainEvents();
      
      for (const event of events) {
        await DomainEvents.dispatchEventsForAggregate(event.aggregateId);
      }

      return Result.ok(undefined);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown database error';
      return Result.fail(`Database error: ${errorMessage}`);
    }
  }

  protected async findOne(id: string): Promise<Result<T | null>> {
    try {
      const entity = await this.dbContext.findOne(this.collectionName, id);
      if (!entity) {
        return Result.ok(null);
      }

      const idOrError = UniqueId.create(entity.id);
      if (idOrError.isFailure) {
        return Result.fail(idOrError.getError());
      }

      return this.toDomain(entity);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown database error';
      return Result.fail(`Database error: ${errorMessage}`);
    }
  }

  protected async findMany(filters: any): Promise<Result<T[]>> {
    try {
      const entities = await this.dbContext.find(this.collectionName, filters);
      const domainEntities: T[] = [];

      for (const entity of entities) {
        const idOrError = UniqueId.create(entity.id);
        if (idOrError.isFailure) {
          return Result.fail(idOrError.getError());
        }

        const domainEntityOrError = this.toDomain(entity);
        if (domainEntityOrError.isFailure) {
          return Result.fail(domainEntityOrError.getError());
        }

        domainEntities.push(domainEntityOrError.getValue());
      }

      return Result.ok(domainEntities);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown database error';
      return Result.fail(`Database error: ${errorMessage}`);
    }
  }

  protected async delete(id: string): Promise<Result<void>> {
    try {
      const result = await this.dbContext.delete(this.collectionName, id);
      if (!result) {
        return Result.fail('Entity not found');
      }
      return Result.ok(undefined);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown database error';
      return Result.fail(`Database error: ${errorMessage}`);
    }
  }

  protected async count(filters: any): Promise<Result<number>> {
    try {
      const count = await this.dbContext.count(this.collectionName, filters);
      return Result.ok(count);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown database error';
      return Result.fail(`Database error: ${errorMessage}`);
    }
  }

  protected async exists(id: string): Promise<Result<boolean>> {
    try {
      const exists = await this.dbContext.exists(this.collectionName, id);
      return Result.ok(exists);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown database error';
      return Result.fail(`Database error: ${errorMessage}`);
    }
  }
}
