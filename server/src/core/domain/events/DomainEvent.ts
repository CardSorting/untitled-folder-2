export interface DomainEvent {
  readonly eventType: string;
  readonly occurredAt: Date;
  readonly aggregateId: string;
}

export abstract class BaseDomainEvent implements DomainEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly eventType: string,
    public readonly aggregateId: string
  ) {
    this.occurredAt = new Date();
  }
}

export interface DomainEventHandler<T extends DomainEvent> {
  handle(event: T): Promise<void>;
}

export interface EventBus {
  publish(event: DomainEvent): Promise<void>;
  subscribe<T extends DomainEvent>(
    eventType: string,
    handler: DomainEventHandler<T>
  ): void;
}

export class DomainEvents {
  private static handlers: Map<string, DomainEventHandler<any>[]> = new Map();
  private static markedAggregates: Set<string> = new Set();

  public static markAggregateForDispatch(aggregateId: string): void {
    this.markedAggregates.add(aggregateId);
  }

  public static register<T extends DomainEvent>(
    eventType: string,
    handler: DomainEventHandler<T>
  ): void {
    const handlers = this.handlers.get(eventType) || [];
    handlers.push(handler);
    this.handlers.set(eventType, handlers);
  }

  public static clearHandlers(): void {
    this.handlers.clear();
  }

  public static async dispatchEventsForAggregate(aggregateId: string): Promise<void> {
    const events = this.getEventsForAggregate(aggregateId);
    this.removeAggregateFromMarkedDispatchList(aggregateId);
    await this.dispatch(events);
  }

  private static getEventsForAggregate(aggregateId: string): DomainEvent[] {
    // This would be implemented based on your event storage mechanism
    return [];
  }

  private static removeAggregateFromMarkedDispatchList(aggregateId: string): void {
    this.markedAggregates.delete(aggregateId);
  }

  private static async dispatch(events: DomainEvent[]): Promise<void> {
    for (const event of events) {
      const handlers = this.handlers.get(event.eventType) || [];
      await Promise.all(
        handlers.map(handler => handler.handle(event))
      );
    }
  }
}
