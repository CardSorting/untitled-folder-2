import { Server as HttpServer } from 'http';
import { Server as WebSocketServer } from 'socket.io';
import { Result } from '@shared/types/Result';
import { ServiceFactory } from '@application/ServiceFactory';
import { RepositoryFactory, DatabaseConfig } from '@infrastructure/persistence/RepositoryFactory';

export class WebSocketManager {
  private static instance: WebSocketManager | null = null;
  private io: WebSocketServer | null = null;
  private serviceFactory: ServiceFactory;

  private constructor(serviceFactory: ServiceFactory) {
    this.serviceFactory = serviceFactory;
  }

  public static async initialize(): Promise<Result<WebSocketManager>> {
    try {
      if (!WebSocketManager.instance) {
        // Initialize database and factories
        const dbConfig: DatabaseConfig = {
          type: (process.env.DB_TYPE || 'postgres') as 'postgres' | 'mongodb',
          host: process.env.DB_HOST || 'localhost',
          port: parseInt(process.env.DB_PORT || '5432', 10),
          username: process.env.DB_USER || 'postgres',
          password: process.env.DB_PASSWORD || 'postgres',
          database: process.env.DB_NAME || 'chat_db'
        };

        const repositoryFactoryResult = await RepositoryFactory.initialize(dbConfig);
        if (repositoryFactoryResult.isFailure) {
          return Result.fail(repositoryFactoryResult.getError());
        }

        const serviceFactoryResult = await ServiceFactory.initialize(repositoryFactoryResult.getValue());
        if (serviceFactoryResult.isFailure) {
          return Result.fail(serviceFactoryResult.getError());
        }

        WebSocketManager.instance = new WebSocketManager(serviceFactoryResult.getValue());
      }
      return Result.ok(WebSocketManager.instance);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown initialization error';
      return Result.fail(`Failed to initialize WebSocket manager: ${errorMessage}`);
    }
  }

  public initialize(server: HttpServer): void {
    this.io = new WebSocketServer(server, {
      cors: {
        origin: process.env.CLIENT_URL || 'http://localhost:5173',
        methods: ['GET', 'POST']
      }
    });

    this.io.on('connection', async (socket) => {
      console.log('Client connected');

      socket.on('message', async (data) => {
        try {
          const messageService = (await this.serviceFactory.createMessageService()).getValue();
          const result = await messageService.createMessage(
            data.content,
            data.sender,
            data.sessionId,
            data.type
          );

          if (result.isFailure) {
            socket.emit('error', { message: result.getError() });
            return;
          }

          // Broadcast the message to all connected clients
          this.io?.emit('message', data);
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error processing message';
          socket.emit('error', { message: errorMessage });
        }
      });

      socket.on('disconnect', () => {
        console.log('Client disconnected');
      });
    });
  }

  public getIO(): WebSocketServer | null {
    return this.io;
  }
}
