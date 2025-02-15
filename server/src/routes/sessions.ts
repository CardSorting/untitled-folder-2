import express from 'express';
import { ChatSessionService } from '../services/ChatSessionService';
import { MessageService } from '../services/MessageService';

const router = express.Router();
const chatSessionService = ChatSessionService.getInstance();
const messageService = MessageService.getInstance();

// Get all sessions
router.get('/', async (req, res) => {
  try {
    const sessions = await chatSessionService.getAllSessions();
    res.json(sessions);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch sessions' });
  }
});

// Create new session
router.post('/', async (req, res) => {
  try {
    const { name = 'New Chat' } = req.body;
    const session = await chatSessionService.createSession(name);
    res.status(201).json(session);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create session' });
  }
});

// Get session by ID
router.get('/:sessionId', async (req, res) => {
  try {
    const session = await chatSessionService.getSession(req.params.sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json(session);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch session' });
  }
});

// Update session
router.patch('/:sessionId', async (req, res) => {
  try {
    const session = await chatSessionService.updateSession(req.params.sessionId, req.body);
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.json(session);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update session' });
  }
});

// Delete session
router.delete('/:sessionId', async (req, res) => {
  try {
    const deleted = await chatSessionService.deleteSession(req.params.sessionId);
    if (!deleted) {
      return res.status(404).json({ error: 'Session not found' });
    }
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete session' });
  }
});

// Get messages for a session
router.get('/:sessionId/messages', async (req, res) => {
  try {
    const filters = {
      sessionId: req.params.sessionId,
      limit: parseInt(req.query.limit as string) || 100,
      offset: parseInt(req.query.offset as string) || 0
    };
    const messages = await messageService.getRecentMessages(filters.limit);
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch session messages' });
  }
});

export default router;
