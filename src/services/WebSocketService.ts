import { io, Socket } from 'socket.io-client';
import { v4 as uuidv4 } from 'uuid';
import {
  IWebSocketService,
  WebSocketEventHandler,
  WebSocketEventMap,
  WebSocketMessage,
  WebSocketState,
  ChatSession
} from '../types/websocket';
import { ConfigService } from './ConfigService';
import { LogService } from './LogService';

export class WebSocketService implements IWebSocketService {
  private static instance: WebSocketService | null = null;
  private socket: Socket | null = null;
  private readonly configService: ConfigService;
  private readonly logService: LogService;
  private readonly eventHandlers: Map<
    keyof WebSocketEventMap,
    Set<WebSocketEventHandler<any>>
  >;
  private connectionPromise: Promise<void> | null = null;
  private currentSessionId: string = 'default';

  private constructor() {
    this.configService = ConfigService.getInstance();
    this.logService = LogService.getInstance();
    this.eventHandlers = new Map();
    this.initializeEventSets();
  }

  public static getInstance(): WebSocketService {
    if (!WebSocketService.instance) {
      WebSocketService.instance = new WebSocketService();
    }
    return WebSocketService.instance;
  }

  private initializeEventSets() {
    this.eventHandlers.set('message', new Set());
    this.eventHandlers.set('stateChange', new Set());
    this.eventHandlers.set('error', new Set());
    this.eventHandlers.set('sessionUpdate', new Set());
  }

  private async checkServerHealth(): Promise<boolean> {
    try {
      const apiUrl = this.configService.getApiUrl();
      const response = await fetch(`${apiUrl}/health`);
      if (!response.ok) return false;
      
      const health = await response.json();
      return health.websocket?.ready ?? false;
    } catch (error) {
      this.logService.warn('Health check failed, server might not be ready');
      return false;
    }
  }

  public async connect(): Promise<void> {
    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    this.connectionPromise = new Promise(async (resolve, reject) => {
      try {
        // Wait for server to be ready
        let retries = 0;
        const maxRetries = 5;
        
        while (retries < maxRetries) {
          if (await this.checkServerHealth()) {
            break;
          }
          await new Promise(r => setTimeout(r, 1000 * Math.pow(2, retries))); // Exponential backoff
          retries++;
        }

        if (retries === maxRetries) {
          throw new Error('Server not ready after maximum retries');
        }

        const wsUrl = this.configService.getWsUrl();
        this.socket = io(wsUrl, {
          transports: ['websocket'],
          reconnection: true,
          reconnectionAttempts: 5,
          reconnectionDelay: 2000, // Increased from 1000
          reconnectionDelayMax: 10000,
          randomizationFactor: 0.5,
          timeout: 20000, // Increased from 10000
          autoConnect: true,
          forceNew: true
        });

        this.setupSocketListeners(resolve, reject);
      } catch (error) {
        this.logService.error(error instanceof Error ? error : new Error('Failed to initialize WebSocket connection'));
        reject(error);
      }
    });

    return this.connectionPromise;
  }

  private setupSocketListeners(resolve: () => void, reject: (error: Error) => void) {
    if (!this.socket) {
      reject(new Error('Socket not initialized'));
      return;
    }

    // Connection events
    this.socket.on('connect', () => {
      this.logService.info('WebSocket connected');
      this.notifyStateChange({ connected: true });
      resolve();
    });

    this.socket.on('disconnect', (reason) => {
      this.logService.warn(`WebSocket disconnected: ${reason}`);
      this.notifyStateChange({ connected: false });
      
      if (reason === 'io server disconnect') {
        this.socket?.connect();
      }
    });

    this.socket.on('connect_error', (error) => {
      this.logService.error(`WebSocket connection error: ${error.message}`);
      this.notifyError(error);
    });

    // Health check events
    this.socket.on('ping', () => {
      this.socket?.emit('pong');
    });

    // Message handling
    this.socket.on('message', (data: WebSocketMessage) => {
      this.logService.info('Received message');
      this.notifyMessage(data);
    });

    // Session events
    this.socket.on('sessionUpdate', (sessions: ChatSession[]) => {
      this.notifySessionUpdate(sessions);
    });

    // Error handling
    this.socket.on('error', (error: Error) => {
      // Create an error that includes the original as its cause
      const wsError = new Error(`WebSocket error: ${error.message || 'Unknown error'}`);
      wsError.cause = error; // Preserve original error
      this.logService.error(wsError);
      this.notifyError(wsError);
      
      if (!this.socket?.connected) {
        reject(wsError);
      }
    });

    // Reconnection events
    this.socket.io.on('reconnect', (attempt: number) => {
      this.logService.info(`WebSocket reconnected after ${attempt} attempts`);
      this.notifyStateChange({ connected: true });
    });

    this.socket.io.on('reconnect_attempt', (attempt: number) => {
      this.logService.info(`WebSocket reconnection attempt ${attempt}`);
    });

    this.socket.io.on('reconnect_error', (error: Error) => {
      this.logService.error(`WebSocket reconnection error: ${error.message}`);
      this.notifyError(error);
    });

    this.socket.io.on('reconnect_failed', () => {
      this.logService.error('WebSocket reconnection failed');
      this.notifyStateChange({ 
        connected: false, 
        error: 'Failed to reconnect after multiple attempts. Please refresh the page.' 
      });
    });
  }

  public disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.connectionPromise = null;
  }

  public sendMessage(content: string): void {
    if (!this.socket) {
      throw new Error('WebSocket instance not initialized');
    }
    if (!this.socket.connected) {
      throw new Error('WebSocket connection not established');
    }

    const message: WebSocketMessage = {
      id: uuidv4(),
      type: 'message',
      content,
      sender: 'user',
      timestamp: Date.now(),
      sessionId: this.currentSessionId
    };

    this.socket.emit('message', message);
  }

  public async createSession(name: string): Promise<ChatSession> {
    if (!this.socket?.connected) {
      throw new Error('WebSocket not connected');
    }

    return new Promise((resolve, reject) => {
      this.socket?.emit('createSession', { name }, (response: { session?: ChatSession; error?: string }) => {
        if (response.error) {
          reject(new Error(response.error));
        } else if (response.session) {
          resolve(response.session);
        } else {
          reject(new Error('Invalid response from server'));
        }
      });
    });
  }

  public async switchSession(sessionId: string): Promise<void> {
    if (!this.socket?.connected) {
      throw new Error('WebSocket not connected');
    }

    return new Promise((resolve, reject) => {
      this.socket?.emit('switchSession', { sessionId }, (response: { error?: string }) => {
        if (response.error) {
          reject(new Error(response.error));
        } else {
          this.currentSessionId = sessionId;
          resolve();
        }
      });
    });
  }

  public async deleteSession(sessionId: string): Promise<void> {
    if (!this.socket?.connected) {
      throw new Error('WebSocket not connected');
    }

    return new Promise((resolve, reject) => {
      this.socket?.emit('deleteSession', { sessionId }, (response: { error?: string }) => {
        if (response.error) {
          reject(new Error(response.error));
        } else {
          resolve();
        }
      });
    });
  }

  public async renameSession(sessionId: string, name: string): Promise<void> {
    if (!this.socket?.connected) {
      throw new Error('WebSocket not connected');
    }

    return new Promise((resolve, reject) => {
      this.socket?.emit('renameSession', { sessionId, name }, (response: { error?: string }) => {
        if (response.error) {
          reject(new Error(response.error));
        } else {
          resolve();
        }
      });
    });
  }

  public onMessage(handler: WebSocketEventHandler<'message'>): void {
    this.addListener('message', handler);
  }

  public onStateChange(handler: WebSocketEventHandler<'stateChange'>): void {
    this.addListener('stateChange', handler);
  }

  public onError(handler: WebSocketEventHandler<'error'>): void {
    this.addListener('error', handler);
  }

  public onSessionUpdate(handler: WebSocketEventHandler<'sessionUpdate'>): void {
    this.addListener('sessionUpdate', handler);
  }

  public removeListener<T extends keyof WebSocketEventMap>(
    event: T,
    handler: WebSocketEventHandler<T>
  ): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  private addListener<T extends keyof WebSocketEventMap>(
    event: T,
    handler: WebSocketEventHandler<T>
  ): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.add(handler);
    }
  }

  private notifyMessage(message: WebSocketMessage): void {
    const handlers = this.eventHandlers.get('message');
    handlers?.forEach(handler => handler(message));
  }

  private notifyStateChange(state: WebSocketState): void {
    const handlers = this.eventHandlers.get('stateChange');
    handlers?.forEach(handler => handler(state));
  }

  private notifyError(error: Error): void {
    const handlers = this.eventHandlers.get('error');
    handlers?.forEach(handler => handler(error));
  }

  private notifySessionUpdate(sessions: ChatSession[]): void {
    const handlers = this.eventHandlers.get('sessionUpdate');
    handlers?.forEach(handler => handler(sessions));
  }
}
