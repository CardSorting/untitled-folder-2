import { Server as SocketServer, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import { WebSocketMessage, ChatSession } from '../types/websocket';
import { AnthropicStreamHandler } from './handlers/anthropic-stream-handler';
import { StreamConfig } from './types/stream';
import { DatabaseFactory } from '../database/DatabaseFactory';
import { MessageService } from '../services/MessageService';
import { ChatSessionService } from '../services/ChatSessionService';
import { IDatabase } from '../interfaces/database/IDatabase';
import { IMessageRepository } from '../interfaces/database/IMessageRepository';

export class WebSocketManager {
  private static instance: WebSocketManager | null = null;
  private io: SocketServer | null = null;
  private readonly anthropicHandler: AnthropicStreamHandler;
  private readonly chatSessionService: ChatSessionService;

  private constructor(private database: IDatabase, private messageRepository: IMessageRepository) {
    this.anthropicHandler = AnthropicStreamHandler.getInstance();
    this.chatSessionService = ChatSessionService.getInstance();
    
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

      const messageService = MessageService.initialize(messageRepository);
      const chatSessionService = ChatSessionService.initialize(messageService);
      WebSocketManager.instance = new WebSocketManager(database, messageRepository);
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

      // Set up ping/pong for connection health monitoring
      const pingInterval = setInterval(() => {
        socket.emit('ping');
      }, 30000);

      socket.on('pong', () => {
        // Keep ping/pong for connection monitoring without sending message
      });

      // Session management events
      socket.on('createSession', async (data: { name: string }, callback) => {
        try {
          const session = await this.chatSessionService.createSession(data.name);
          callback({ session });
          this.broadcastSessionUpdate();
        } catch (error) {
          callback({ error: error instanceof Error ? error.message : 'Failed to create session' });
        }
      });

      socket.on('switchSession', async (data: { sessionId: string }, callback) => {
        try {
          const session = await this.chatSessionService.getSession(data.sessionId);
          if (!session) {
            throw new Error('Session not found');
          }
          MessageService.getInstance().setCurrentSession(data.sessionId);
          callback({});
        } catch (error) {
          callback({ error: error instanceof Error ? error.message : 'Failed to switch session' });
        }
      });

      socket.on('deleteSession', async (data: { sessionId: string }, callback) => {
        try {
          await this.chatSessionService.deleteSession(data.sessionId);
          callback({});
          this.broadcastSessionUpdate();
        } catch (error) {
          callback({ error: error instanceof Error ? error.message : 'Failed to delete session' });
        }
      });

      socket.on('renameSession', async (data: { sessionId: string, name: string }, callback) => {
        try {
          await this.chatSessionService.updateSession(data.sessionId, { name: data.name });
          callback({});
          this.broadcastSessionUpdate();
        } catch (error) {
          callback({ error: error instanceof Error ? error.message : 'Failed to rename session' });
        }
      });

      socket.on('message', this.createMessageHandler(socket));

      socket.on('error', (error) => {
        console.error('Socket error:', error);
        socket.emit('message', {
          id: `error-${Date.now()}`,
          type: 'error',
          content: 'Connection error occurred. Attempting to reconnect...',
          sender: 'system',
          timestamp: Date.now(),
          sessionId: MessageService.getInstance().getCurrentSession()
        });
      });

      socket.on('disconnect', (reason) => {
        console.log(`Client disconnected (${reason}):`, socket.id);
        clearInterval(pingInterval);

        if (reason === 'transport close' || reason === 'ping timeout') {
          socket.emit('message', {
            id: `system-${Date.now()}`,
            type: 'message',
            content: 'Connection lost. Please refresh the page to reconnect.',
            sender: 'system',
            timestamp: Date.now(),
            sessionId: MessageService.getInstance().getCurrentSession()
          });
        }
      });

      // Send initial session list
      this.broadcastSessionUpdate();
    });

    this.io.on('error', (error) => {
      console.error('WebSocket server error:', error);
    });
  }

  private createMessageHandler(socket: Socket) {
    return async (message: WebSocketMessage) => {
      let retries = 0;
      const maxRetries = 3;
      const backoffDelay = 1000;

      const attemptOperation = async () => {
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
            timestamp: Date.now(),
            sessionId: message.sessionId
          });

          // Process message with Anthropic
          await this.anthropicHandler.handleMessage(socket, {
            ...message,
            id: responseId
          });
        } catch (error) {
          console.error(`Operation failed (attempt ${retries + 1}/${maxRetries}):`, error);
          
          if (retries < maxRetries - 1) {
            retries++;
            await new Promise(resolve => setTimeout(resolve, backoffDelay * retries));
            return attemptOperation();
          }
          
          socket.emit('message', {
            id: `error-${Date.now()}`,
            type: 'error',
            content: error instanceof Error ? error.message : 'An unexpected error occurred',
            sender: 'system',
            timestamp: Date.now(),
            sessionId: message.sessionId
          });
        }
      };

      await attemptOperation();
    };
  }

  private async broadcastSessionUpdate(): Promise<void> {
    if (!this.io) return;
    const sessions = await this.chatSessionService.getAllSessions();
    this.io.emit('sessionUpdate', sessions);
  }

  public broadcast(message: WebSocketMessage): void {
    if (!this.io) return;
    this.io.emit('message', message);
  }
}
