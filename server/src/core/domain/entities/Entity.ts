import { UniqueId } from '../value-objects/UniqueId';
import { DomainEvent } from '../events/DomainEvent';
import { Result } from '../../../shared/types/Result';

export abstract class Entity<T> {
  protected readonly _id: UniqueId;
  protected readonly _domainEvents: DomainEvent[] = [];

  constructor(id: UniqueId) {
    this._id = id;
  }

  public equals(object?: Entity<T>): boolean {
    if (object === null || object === undefined) {
      return false;
    }

    if (this === object) {
      return true;
    }

    if (!(object instanceof Entity)) {
      return false;
    }

    return this._id.equals(object._id);
  }

  public getId(): string {
    return this._id.getValue();
  }

  public addDomainEvent(event: DomainEvent): void {
    this._domainEvents.push(event);
  }

  public clearDomainEvents(): void {
    this._domainEvents.splice(0, this._domainEvents.length);
  }

  public getDomainEvents(): DomainEvent[] {
    return [...this._domainEvents];
  }

  protected abstract validate(): Result<void>;
}

export abstract class AggregateRoot<T> extends Entity<T> {
  private _version: number = 0;

  constructor(id: UniqueId) {
    super(id);
  }

  public getVersion(): number {
    return this._version;
  }

  protected incrementVersion(): void {
    this._version++;
  }
}
