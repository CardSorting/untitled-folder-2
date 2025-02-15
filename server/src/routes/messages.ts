import { Router } from 'express';
import { IServiceFactory } from '../application/ServiceFactory';
import { NotFoundError } from '../shared/errors/AppError';

export function createMessagesRouter(serviceFactory: IServiceFactory): Router {
  const router = Router();

  router.get('/recent', async (req, res, next) => {
    try {
      const messageService = (await serviceFactory.createMessageService()).getValue();
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;
      
      const result = await messageService.searchMessages({
        limit
      });
      
      if (result.isFailure) {
        return next(new NotFoundError(result.getError()));
      }

      res.json(result.getValue());
    } catch (error) {
      next(error);
    }
  });

  router.get('/count', async (req, res, next) => {
    try {
      const messageService = (await serviceFactory.createMessageService()).getValue();
      const result = await messageService.getMessageCount();
      
      if (result.isFailure) {
        return next(new NotFoundError(result.getError()));
      }

      res.json({ count: result.getValue() });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/range', async (req, res, next) => {
    try {
      const { fromTimestamp, toTimestamp } = req.body;
      if (!fromTimestamp || !toTimestamp) {
        return res.status(400).json({
          error: 'fromTimestamp and toTimestamp are required'
        });
      }

      const messageService = (await serviceFactory.createMessageService()).getValue();
      const messagesResult = await messageService.searchMessages({
        fromTimestamp: new Date(parseInt(fromTimestamp as string, 10)),
        toTimestamp: new Date(parseInt(toTimestamp as string, 10))
      });

      if (messagesResult.isFailure) {
        return next(new NotFoundError(messagesResult.getError()));
      }

      const messages = messagesResult.getValue();
      let deletedCount = 0;

      for (const message of messages) {
        const deleteResult = await messageService.deleteMessage(message.getId());
        if (!deleteResult.isFailure) {
          deletedCount++;
        }
      }

      res.json({ deletedCount });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
