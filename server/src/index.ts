import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import { WebSocketManager } from './websocket/WebSocketManager';
import { config } from 'dotenv';
import messagesRouter from './routes/messages';

config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// API Routes
app.use('/messages', messagesRouter);

async function startServer() {
  try {
    const server = createServer(app);
    const wsManager = await WebSocketManager.initialize();
    wsManager.initialize(server);

    server.listen(port, () => {
      console.log(`Server running on port ${port}`);
      console.log(`WebSocket server ready for connections`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
