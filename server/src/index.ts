import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import { WebSocketManager } from './websocket/WebSocketManager';
import { config } from 'dotenv';
import messagesRouter from './routes/messages';

config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));
app.use(express.json());

// Root route for API status
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    message: 'WebSocket Chat API Server',
    version: '1.0.0',
    endpoints: {
      websocket: 'ws://localhost:3000',
      api: {
        messages: '/api/messages'
      }
    }
  });
});

// API Routes
app.use('/api/messages', messagesRouter);

// Handle 404s
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.url}`
  });
});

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
