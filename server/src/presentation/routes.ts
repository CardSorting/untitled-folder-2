import { Application, Router } from 'express';
import { IServiceFactory } from '../application/ServiceFactory';
import { NotFoundError } from '../shared/errors/AppError';
import { createMessagesRouter } from '../routes/messages';

export function setupRoutes(app: Application, serviceFactory: IServiceFactory): void {
  const router = Router();

  // Health check route
  router.get('/health', (req, res) => {
    res.sendStatus(200);
  });

  // API status route
  router.get('/', (req, res) => {
    res.json({
      status: 'ok',
      message: 'WebSocket Chat API Server',
      version: '1.0.0'
    });
  });

  // Mount messages routes
  router.use('/messages', createMessagesRouter(serviceFactory));

  // Sessions routes
  router.get('/sessions', async (req, res, next) => {
    try {
      const sessionService = (await serviceFactory.createChatSessionService()).getValue();
      const filters = {
        fromDate: req.query.from ? new Date(req.query.from as string) : undefined,
        toDate: req.query.to ? new Date(req.query.to as string) : undefined,
        hasMessages: req.query.hasMessages ? req.query.hasMessages === 'true' : undefined,
        isActive: req.query.isActive ? req.query.isActive === 'true' : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : undefined
      };

      const result = await sessionService.getAllSessions(filters);
      if (result.isFailure) {
        return next(new NotFoundError(result.getError()));
      }

      res.json(result.getValue());
    } catch (error) {
      next(error);
    }
  });

  router.post('/sessions', async (req, res, next) => {
    try {
      const sessionService = (await serviceFactory.createChatSessionService()).getValue();
      const result = await sessionService.createSession(req.body.name);
      
      if (result.isFailure) {
        return next(new NotFoundError(result.getError()));
      }

      res.status(201).json(result.getValue());
    } catch (error) {
      next(error);
    }
  });

  router.get('/sessions/:id', async (req, res, next) => {
    try {
      const sessionService = (await serviceFactory.createChatSessionService()).getValue();
      const result = await sessionService.getSession(req.params.id);
      
      if (result.isFailure) {
        return next(new NotFoundError(result.getError()));
      }

      res.json(result.getValue());
    } catch (error) {
      next(error);
    }
  });

  router.patch('/sessions/:id', async (req, res, next) => {
    try {
      const sessionService = (await serviceFactory.createChatSessionService()).getValue();
      const result = await sessionService.updateSessionName(req.params.id, req.body.name);
      
      if (result.isFailure) {
        return next(new NotFoundError(result.getError()));
      }

      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  router.delete('/sessions/:id', async (req, res, next) => {
    try {
      const sessionService = (await serviceFactory.createChatSessionService()).getValue();
      const result = await sessionService.deleteSession(req.params.id);
      
      if (result.isFailure) {
        return next(new NotFoundError(result.getError()));
      }

      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  // Mount all routes under /api
  app.use('/api', router);
}
