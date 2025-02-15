import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { RepositoryFactory } from '@infrastructure/persistence/RepositoryFactory';
import { ServiceFactory } from '@application/ServiceFactory';
import { AnthropicStreamHandler } from './handlers/anthropic-stream-handler';
import { Result } from '@shared/types/Result';

export class WebSocketManager {
  private static instance: WebSocketManager;
  private io: SocketIOServer | null = null;
  private streamHandler: AnthropicStreamHandler | null = null;
  private isReady: boolean = false;

  private constructor() {}

  public static async initialize(): Promise<Result<WebSocketManager>> {
    try {
      if (!WebSocketManager.instance) {
        const repositoryFactoryResult = await RepositoryFactory.initialize();
        if (repositoryFactoryResult.isFailure) {
          return Result.fail(repositoryFactoryResult.getError());
        }

        const serviceFactoryResult = await ServiceFactory.initialize(repositoryFactoryResult.getValue());
        if (serviceFactoryResult.isFailure) {
          return Result.fail(serviceFactoryResult.getError());
        }

        const manager = new WebSocketManager();
        manager.streamHandler = new AnthropicStreamHandler(serviceFactoryResult.getValue());
        WebSocketManager.instance = manager;
      }

      return Result.ok(WebSocketManager.instance);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown WebSocket initialization error';
      return Result.fail(`Failed to initialize WebSocket manager: ${errorMessage}`);
    }
  }

  public initialize(server: HttpServer): void {
    if (!this.io) {
      // Initialize Socket.IO server
      this.io = new SocketIOServer(server, {
        cors: {
          origin: process.env.CLIENT_URL || 'http://localhost:5173',
          methods: ['GET', 'POST'],
          credentials: true
        },
        transports: ['websocket'],
        connectionStateRecovery: {
          // Add connection state recovery
          maxDisconnectionDuration: 2000,
          skipMiddlewares: true,
        }
      });

      // Add middleware to check readiness before accepting connections
      this.io.use((socket, next) => {
        if (!this.isReady) {
          next(new Error('Server not ready'));
        } else {
          next();
        }
      });

      this.setupSocketHandlers();
      
      // Mark as ready after setup is complete
      this.isReady = true;
      console.log('WebSocket server is ready to accept connections');
    }
  }

  public getReadyState(): boolean {
    return this.isReady;
  }

  private setupSocketHandlers(): void {
    if (!this.io || !this.streamHandler) {
      throw new Error('Socket.IO server or stream handler not initialized');
    }

    this.io.on('connection', (socket: Socket) => {
      console.log('New Socket.IO connection established');

      socket.on('message', async (data) => {
        try {
          await this.streamHandler?.handleMessage(socket, data);
        } catch (error) {
          console.error('Error handling socket message:', error);
          const errorMessage = error instanceof Error ? error.message : 'Failed to process message';
          socket.emit('error', {
            type: 'error',
            error: errorMessage,
            details: error instanceof Error ? error.stack : undefined
          });
        }
      });

      socket.on('createSession', async (data, callback) => {
        try {
          // Handle session creation
          callback({ session: { id: data.name, name: data.name } });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to create session';
          callback({ error: errorMessage });
        }
      });

      socket.on('switchSession', async (data, callback) => {
        try {
          // Handle session switching
          callback({});
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to switch session';
          callback({ error: errorMessage });
        }
      });

      socket.on('disconnect', () => {
        console.log('Socket.IO connection closed');
        this.streamHandler?.handleDisconnect(socket);
      });

      socket.on('error', (error: Error) => {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error('Socket.IO error:', errorMessage);
        
        // Notify client of the error with details
        socket.emit('error', {
          type: 'error',
          error: errorMessage,
          details: error instanceof Error ? error.stack : undefined
        });
        
        this.streamHandler?.handleError(socket, error);
      });
    });
  }

  public async shutdown(): Promise<void> {
    if (this.io) {
      await this.io.close();
      this.io = null;
    }
  }
}
