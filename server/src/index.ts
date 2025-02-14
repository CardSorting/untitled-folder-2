import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { router as anthropicRouter } from './routes/anthropic';
import { WebSocketManager } from './websocket/WebSocketManager';

const app = express();
const port = process.env.PORT || 3001;
const server = createServer(app);
const webSocketManager = WebSocketManager.getInstance();

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/anthropic', anthropicRouter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Initialize WebSocket
webSocketManager.initialize(server);

server.listen(port, () => {
  console.log(`Server running on port ${port}`);
  console.log(`WebSocket server ready for connections`);
});
