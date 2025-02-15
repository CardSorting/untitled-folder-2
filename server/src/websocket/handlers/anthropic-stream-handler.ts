import { Socket } from 'socket.io';
import { ServiceFactory } from '@application/ServiceFactory';
import { Result } from '@shared/types/Result';

interface WebSocketMessage {
  type: string;
  content?: string;
  sessionId?: string;
  error?: string;
}

export class AnthropicStreamHandler {
  private activeConnections: Map<Socket, string> = new Map();

  constructor(private serviceFactory: ServiceFactory) {}

  public async handleMessage(socket: Socket, data: WebSocketMessage): Promise<void> {
    try {
      switch (data.type) {
        case 'start_stream':
          if (!data.sessionId) {
            this.sendError(socket, 'Session ID is required');
            return;
          }
          this.activeConnections.set(socket, data.sessionId);
          await this.startStream(socket, data.sessionId);
          break;

        case 'stop_stream':
          this.stopStream(socket);
          break;

        default:
          this.sendError(socket, `Unknown message type: ${data.type}`);
      }
    } catch (error) {
      this.handleError(socket, error);
    }
  }

  public handleDisconnect(socket: Socket): void {
    this.stopStream(socket);
    this.activeConnections.delete(socket);
  }

  public handleError(socket: Socket, error: unknown): void {
    console.error('Socket error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    this.sendError(socket, errorMessage);
  }

  private async startStream(socket: Socket, sessionId: string): Promise<void> {
    try {
      const sessionResult = await this.serviceFactory.createChatSessionService()
        .then(result => {
          if (result.isFailure) {
            throw new Error(result.getError());
          }
          return result.getValue().getSession(sessionId);
        });

      if (sessionResult.isFailure) {
        this.sendError(socket, sessionResult.getError());
        return;
      }

      // Send initial confirmation
      socket.emit('stream_started', {
        sessionId
      });

    } catch (error) {
      this.handleError(socket, error);
    }
  }

  private stopStream(socket: Socket): void {
    const sessionId = this.activeConnections.get(socket);
    if (sessionId) {
      this.activeConnections.delete(socket);
      socket.emit('stream_stopped', {
        sessionId
      });
    }
  }

  private sendError(socket: Socket, message: string): void {
    socket.emit('error', {
      error: message
    });
  }
}
