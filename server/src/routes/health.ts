import { Router } from 'express';
import { IServiceFactory } from '../application/ServiceFactory';
import { WebSocketManager } from '../websocket/WebSocketManager';

export function createHealthRouter(serviceFactory: IServiceFactory): Router {
  const router = Router();

  router.get('/', (req, res) => {
    const wsManager = WebSocketManager['instance'];
    const isWebSocketReady = wsManager?.getReadyState() ?? false;

    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      websocket: {
        ready: isWebSocketReady
      },
      version: '1.0.0'
    });
  });

  return router;
}

export default createHealthRouter;
