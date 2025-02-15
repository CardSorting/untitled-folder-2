import { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { RepositoryFactory } from '@infrastructure/persistence/RepositoryFactory';
import { ServiceFactory } from '@application/ServiceFactory';
import { AnthropicStreamHandler } from './handlers/anthropic-stream-handler';
import { Result } from '@shared/types/Result';

export class WebSocketManager {
  private static instance: WebSocketManager;
  private wss: WebSocketServer | null = null;
  private streamHandler: AnthropicStreamHandler | null = null;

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
    if (!this.wss) {
      this.wss = new WebSocketServer({ server });
      this.setupWebSocketHandlers();
    }
  }

  private setupWebSocketHandlers(): void {
    if (!this.wss || !this.streamHandler) {
      throw new Error('WebSocket server or stream handler not initialized');
    }

    this.wss.on('connection', (ws: WebSocket) => {
      console.log('New WebSocket connection established');

      ws.on('message', async (message: string) => {
        try {
          const data = JSON.parse(message);
          await this.streamHandler?.handleMessage(ws, data);
        } catch (error) {
          console.error('Error handling WebSocket message:', error);
          ws.send(JSON.stringify({
            type: 'error',
            error: 'Failed to process message'
          }));
        }
      });

      ws.on('close', () => {
        console.log('WebSocket connection closed');
        this.streamHandler?.handleDisconnect(ws);
      });

      ws.on('error', (error) => {
        console.error('WebSocket error:', error);
        this.streamHandler?.handleError(ws, error);
      });
    });
  }

  public async shutdown(): Promise<void> {
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
  }
}
