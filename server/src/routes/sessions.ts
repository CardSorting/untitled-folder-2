import express, { Router } from 'express';
import { IServiceFactory } from '../application/ServiceFactory';
import { NotFoundError } from '../shared/errors/AppError';

function createSessionsRouter(serviceFactory: IServiceFactory): Router {
  const router = Router();

  // Get all sessions
  router.get('/', async (req, res, next) => {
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

  // Create new session
  router.post('/', async (req, res, next) => {
    try {
      const sessionService = (await serviceFactory.createChatSessionService()).getValue();
      const { name = 'New Chat' } = req.body;
      const result = await sessionService.createSession(name);
      
      if (result.isFailure) {
        return next(new NotFoundError(result.getError()));
      }
      res.status(201).json(result.getValue());
    } catch (error) {
      next(error);
    }
  });

  // Get session by ID
  router.get('/:sessionId', async (req, res, next) => {
    try {
      const sessionService = (await serviceFactory.createChatSessionService()).getValue();
      const result = await sessionService.getSession(req.params.sessionId);
      
      if (result.isFailure) {
        return next(new NotFoundError(result.getError()));
      }
      res.json(result.getValue());
    } catch (error) {
      next(error);
    }
  });

  // Update session
  router.patch('/:sessionId', async (req, res, next) => {
    try {
      const sessionService = (await serviceFactory.createChatSessionService()).getValue();
      const result = await sessionService.updateSessionName(req.params.sessionId, req.body.name);
      
      if (result.isFailure) {
        return next(new NotFoundError(result.getError()));
      }
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  // Delete session
  router.delete('/:sessionId', async (req, res, next) => {
    try {
      const sessionService = (await serviceFactory.createChatSessionService()).getValue();
      const result = await sessionService.deleteSession(req.params.sessionId);
      
      if (result.isFailure) {
        return next(new NotFoundError(result.getError()));
      }
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  // Get messages for a session
  router.get('/:sessionId/messages', async (req, res, next) => {
    try {
      const messageService = (await serviceFactory.createMessageService()).getValue();
      const filters = {
        sessionId: req.params.sessionId,
        limit: parseInt(req.query.limit as string) || 100,
        offset: parseInt(req.query.offset as string) || 0
      };

      const result = await messageService.searchMessages(filters);
      if (result.isFailure) {
        return next(new NotFoundError(result.getError()));
      }
      res.json(result.getValue());
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export default createSessionsRouter;
