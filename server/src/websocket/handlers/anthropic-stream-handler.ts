import { WebSocket } from 'ws';
import { ServiceFactory } from '@application/ServiceFactory';
import { Result } from '@shared/types/Result';

interface WebSocketMessage {
  type: string;
  content?: string;
  sessionId?: string;
  error?: string;
}

export class AnthropicStreamHandler {
  private activeConnections: Map<WebSocket, string> = new Map();

  constructor(private serviceFactory: ServiceFactory) {}

  public async handleMessage(ws: WebSocket, data: WebSocketMessage): Promise<void> {
    try {
      switch (data.type) {
        case 'start_stream':
          if (!data.sessionId) {
            this.sendError(ws, 'Session ID is required');
            return;
          }
          this.activeConnections.set(ws, data.sessionId);
          await this.startStream(ws, data.sessionId);
          break;

        case 'stop_stream':
          this.stopStream(ws);
          break;

        default:
          this.sendError(ws, `Unknown message type: ${data.type}`);
      }
    } catch (error) {
      this.handleError(ws, error);
    }
  }

  public handleDisconnect(ws: WebSocket): void {
    this.stopStream(ws);
    this.activeConnections.delete(ws);
  }

  public handleError(ws: WebSocket, error: unknown): void {
    console.error('WebSocket error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    this.sendError(ws, errorMessage);
  }

  private async startStream(ws: WebSocket, sessionId: string): Promise<void> {
    try {
      const sessionResult = await this.serviceFactory.createChatSessionService()
        .then(result => {
          if (result.isFailure) {
            throw new Error(result.getError());
          }
          return result.getValue().getSession(sessionId);
        });

      if (sessionResult.isFailure) {
        this.sendError(ws, sessionResult.getError());
        return;
      }

      // Send initial confirmation
      ws.send(JSON.stringify({
        type: 'stream_started',
        sessionId
      }));

    } catch (error) {
      this.handleError(ws, error);
    }
  }

  private stopStream(ws: WebSocket): void {
    const sessionId = this.activeConnections.get(ws);
    if (sessionId) {
      this.activeConnections.delete(ws);
      ws.send(JSON.stringify({
        type: 'stream_stopped',
        sessionId
      }));
    }
  }

  private sendError(ws: WebSocket, message: string): void {
    ws.send(JSON.stringify({
      type: 'error',
      error: message
    }));
  }
}
