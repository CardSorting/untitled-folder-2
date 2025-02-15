import { Router } from 'express';
import { MessageService } from '../services/MessageService';

const router = Router();

router.get('/recent', async (req, res) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;
    const messages = await MessageService.getInstance().getRecentMessages(limit);
    res.json(messages);
  } catch (error) {
    console.error('Failed to fetch recent messages:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to fetch recent messages'
    });
  }
});

router.get('/count', async (req, res) => {
  try {
    const count = await MessageService.getInstance().getMessageCount();
    res.json({ count });
  } catch (error) {
    console.error('Failed to get message count:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to get message count'
    });
  }
});

router.delete('/range', async (req, res) => {
  try {
    const { fromTimestamp, toTimestamp } = req.body;
    if (!fromTimestamp || !toTimestamp) {
      return res.status(400).json({
        error: 'fromTimestamp and toTimestamp are required'
      });
    }

    const deletedCount = await MessageService.getInstance().deleteMessagesByTimeRange(
      parseInt(fromTimestamp as string, 10),
      parseInt(toTimestamp as string, 10)
    );
    res.json({ deletedCount });
  } catch (error) {
    console.error('Failed to delete messages:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to delete messages'
    });
  }
});

export default router;
