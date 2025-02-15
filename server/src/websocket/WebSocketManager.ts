import { Server as SocketServer, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import { WebSocketMessage } from '../types/websocket';
import { AnthropicStreamHandler } from './handlers/anthropic-stream-handler';
import { StreamConfig } from './types/stream';
import { DatabaseFactory } from '../database/DatabaseFactory';
import { MessageService } from '../services/MessageService';
import { IDatabase } from '../interfaces/database/IDatabase';
import { IMessageRepository } from '../interfaces/database/IMessageRepository';

export class WebSocketManager {
  private static instance: WebSocketManager | null = null;
  private io: SocketServer | null = null;
  private readonly anthropicHandler: AnthropicStreamHandler;

  private constructor(private database: IDatabase, private messageRepository: IMessageRepository) {
    this.anthropicHandler = AnthropicStreamHandler.getInstance();
    
    // Configure with strict settings for better context preservation
    this.anthropicHandler.configure({
      mode: 'strict',
      custom: {
        characterLength: {
          minLength: 150,
          maxLength: 1500,
          wordBoundaries: true,
          minWords: 15
        },
        sentenceBased: {
          minWords: 10,
          contextWindow: 3
        },
        semanticContext: {
          minSemanticUnits: 2,
          maxSemanticUnits: 4,
          requireTopicCompletion: true
        },
        requireAll: true
      }
    });
  }

  public static async initialize(): Promise<WebSocketManager> {
    if (!WebSocketManager.instance) {
      const connectionString = process.env.DATABASE_URL;
      if (!connectionString) {
        throw new Error('DATABASE_URL environment variable is required');
      }

      const { database, messageRepository } = await DatabaseFactory.createFromConnectionString(
        'postgres',
        connectionString
      );

      WebSocketManager.instance = new WebSocketManager(database, messageRepository);
      MessageService.initialize(messageRepository);
    }
    return WebSocketManager.instance;
  }

  public static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      throw new Error('WebSocketManager must be initialized first');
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

      socket.on('message', this.createMessageHandler(socket));

      socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
      });
    });
  }

  private createMessageHandler(socket: Socket) {
    return async (message: WebSocketMessage) => {
      try {
        console.log('Received message:', message);
        
        // Save user message to database
        await MessageService.getInstance().saveWebSocketMessage(message);
        
        // Create a response message ID that will be used for streaming
        const responseId = `response-${message.id}`;
        
        // Emit acknowledgment
        socket.emit('message', {
          id: message.id,
          type: 'message',
          content: message.content,
          sender: 'user',
          timestamp: Date.now()
        });

        // Process message with Anthropic
        // Pass the response ID so the stream handler can use it as parentMessageId
        await this.anthropicHandler.handleMessage(socket, {
          ...message,
          id: responseId
        });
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
    };
  }

  public broadcast(message: WebSocketMessage): void {
    if (!this.io) return;
    this.io.emit('message', message);
  }
}
