import { Application, Router } from 'express';
import { IServiceFactory } from '../application/ServiceFactory';
import { NotFoundError } from '../shared/errors/AppError';
import { createMessagesRouter } from '../routes/messages';
import createSessionsRouter from '../routes/sessions';
import createHealthRouter from '../routes/health';

export function setupRoutes(app: Application, serviceFactory: IServiceFactory): void {
  const router = Router();

  // API status route
  router.get('/', (req, res) => {
    res.json({
      status: 'ok',
      message: 'WebSocket Chat API Server',
      version: '1.0.0'
    });
  });

  // Mount routes
  router.use('/health', createHealthRouter(serviceFactory));
  router.use('/messages', createMessagesRouter(serviceFactory));
  router.use('/sessions', createSessionsRouter(serviceFactory));

  // Mount all routes under /api
  app.use('/api', router);
}
