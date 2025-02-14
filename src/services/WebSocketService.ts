import { io, Socket } from 'socket.io-client';
import { v4 as uuidv4 } from 'uuid';
import {
  IWebSocketService,
  WebSocketEventHandler,
  WebSocketEventMap,
  WebSocketMessage,
  WebSocketState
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
  }

  public async connect(): Promise<void> {
    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    this.connectionPromise = new Promise((resolve, reject) => {
      try {
        const wsUrl = this.configService.getApiUrl();
        this.socket = io(wsUrl, {
          transports: ['websocket'],
          reconnection: true,
          reconnectionAttempts: 5,
          reconnectionDelay: 1000,
        });

        this.setupSocketListeners(resolve, reject);
      } catch (error) {
        this.logService.error('Failed to initialize WebSocket connection');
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

    this.socket.on('connect', () => {
      this.logService.info('WebSocket connected');
      this.notifyStateChange({ connected: true });
      resolve();
    });

    this.socket.on('disconnect', () => {
      this.logService.warn('WebSocket disconnected');
      this.notifyStateChange({ connected: false });
    });

    this.socket.on('error', (error: Error) => {
      this.logService.error('WebSocket error');
      this.notifyError(error);
      reject(error);
    });

    this.socket.on('message', (data: WebSocketMessage) => {
      this.logService.info('Received message');
      this.notifyMessage(data);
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
    if (!this.socket?.connected) {
      throw new Error('WebSocket not connected');
    }

    const message: WebSocketMessage = {
      id: uuidv4(),
      type: 'message',
      content,
      sender: 'user',
      timestamp: Date.now(),
    };

    this.socket.emit('message', message);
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
}
