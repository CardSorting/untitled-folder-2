import { Server as SocketServer } from 'socket.io';
import { Server as HttpServer } from 'http';
import { WebSocketMessage } from '../types/websocket';
import { AnthropicStreamHandler } from './AnthropicStreamHandler';

export class WebSocketManager {
  private static instance: WebSocketManager | null = null;
  private io: SocketServer | null = null;
  private readonly anthropicHandler: AnthropicStreamHandler;

  private constructor() {
    this.anthropicHandler = AnthropicStreamHandler.getInstance();
  }

  public static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  public initialize(server: HttpServer): void {
    this.io = new SocketServer(server, {
      cors: {
        origin: process.env.CLIENT_URL || 'http://localhost:5173',
        methods: ['GET', 'POST']
      }
    });

    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    if (!this.io) return;

    this.io.on('connection', (socket) => {
      console.log('Client connected:', socket.id);

      socket.on('message', async (message: WebSocketMessage) => {
        try {
          console.log('Received message:', message);
          
          // Emit acknowledgment
          socket.emit('message', {
            id: message.id,
            type: 'message',
            content: 'Message received',
            sender: 'system',
            timestamp: Date.now()
          });

          // Process message with Anthropic
          await this.anthropicHandler.handleMessage(socket, message);
        } catch (error) {
          console.error('Error processing message:', error);
          socket.emit('message', {
            id: message.id,
            type: 'error',
            content: error instanceof Error ? error.message : 'Error processing message',
            sender: 'system',
            timestamp: Date.now()
          });
        }
      });

      socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
      });
    });
  }

  public broadcast(message: WebSocketMessage): void {
    if (!this.io) return;
    this.io.emit('message', message);
  }
}
