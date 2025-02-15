import { Result } from '../shared/types/Result';
import { MessageApplicationService } from './services/MessageApplicationService';
import { ChatSessionApplicationService } from './services/ChatSessionApplicationService';
import { IRepositoryFactory } from '../infrastructure/persistence/RepositoryFactory';
import { EventBus } from '../core/domain/events/DomainEvent';

export interface IServiceFactory {
  createMessageService(): Promise<Result<MessageApplicationService>>;
  createChatSessionService(): Promise<Result<ChatSessionApplicationService>>;
}

export class ServiceFactory implements IServiceFactory {
  private static instance: ServiceFactory;
  private eventBus: EventBus;

  private constructor(
    private repositoryFactory: IRepositoryFactory
  ) {
    // Initialize event bus
    this.eventBus = {
      async publish(event) {
        // Here you would implement event publishing logic
        // For example, using Redis pub/sub, RabbitMQ, etc.
        console.log('Publishing event:', event);
      },
      subscribe(eventType, handler) {
        // Here you would implement event subscription logic
        console.log('Subscribing to event:', eventType);
      }
    };
  }

  public static async initialize(
    repositoryFactory: IRepositoryFactory
  ): Promise<Result<ServiceFactory>> {
    try {
      if (!ServiceFactory.instance) {
        ServiceFactory.instance = new ServiceFactory(repositoryFactory);
      }
      return Result.ok(ServiceFactory.instance);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown initialization error';
      return Result.fail(`Failed to initialize service factory: ${errorMessage}`);
    }
  }

  public async createMessageService(): Promise<Result<MessageApplicationService>> {
    try {
      const messageRepoResult = await this.repositoryFactory.createMessageRepository();
      if (messageRepoResult.isFailure) {
        return Result.fail(messageRepoResult.getError());
      }

      const sessionRepoResult = await this.repositoryFactory.createChatSessionRepository();
      if (sessionRepoResult.isFailure) {
        return Result.fail(sessionRepoResult.getError());
      }

      return Result.ok(
        new MessageApplicationService(
          messageRepoResult.getValue(),
          sessionRepoResult.getValue(),
          this.eventBus
        )
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return Result.fail(`Failed to create message service: ${errorMessage}`);
    }
  }

  public async createChatSessionService(): Promise<Result<ChatSessionApplicationService>> {
    try {
      const messageRepoResult = await this.repositoryFactory.createMessageRepository();
      if (messageRepoResult.isFailure) {
        return Result.fail(messageRepoResult.getError());
      }

      const sessionRepoResult = await this.repositoryFactory.createChatSessionRepository();
      if (sessionRepoResult.isFailure) {
        return Result.fail(sessionRepoResult.getError());
      }

      return Result.ok(
        new ChatSessionApplicationService(
          sessionRepoResult.getValue(),
          messageRepoResult.getValue(),
          this.eventBus
        )
      );
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return Result.fail(`Failed to create chat session service: ${errorMessage}`);
    }
  }

  public getEventBus(): EventBus {
    return this.eventBus;
  }
}
