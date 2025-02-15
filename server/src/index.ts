import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import { WebSocketManager } from './websocket/WebSocketManager';
import { config } from 'dotenv';
import messagesRouter from './routes/messages';
import sessionsRouter from './routes/sessions';

config();

const app = express();
const port = parseInt(process.env.PORT || '3001', 10);

// Function to find an available port
const findAvailablePort = async (startPort: number): Promise<number> => {
  const net = require('net');
  const { exec } = require('child_process');
  const util = require('util');
  const execAsync = util.promisify(exec);

  const killProcessOnPort = async (port: number): Promise<void> => {
    try {
      // Get process ID using the port
      const { stdout } = await execAsync(`lsof -i :${port} -t`);
      if (stdout) {
        const pid = stdout.trim();
        // Kill the process
        await execAsync(`kill -9 ${pid}`);
        console.log(`Killed process ${pid} on port ${port}`);
      }
    } catch (error) {
      // If no process found or error killing, we can proceed
      return;
    }
  };

  const isPortAvailable = (port: number): Promise<boolean> => {
    return new Promise((resolve) => {
      const server = net.createServer();
      server.once('error', async () => {
        await killProcessOnPort(port);
        // Try again after killing the process
        const retryServer = net.createServer();
        retryServer.once('error', () => {
          resolve(false);
        });
        retryServer.once('listening', () => {
          retryServer.close();
          resolve(true);
        });
        retryServer.listen(port);
      });
      server.once('listening', () => {
        server.close();
        resolve(true);
      });
      server.listen(port);
    });
  };

  let currentPort = startPort;
  while (!(await isPortAvailable(currentPort))) {
    currentPort++;
  }
  return currentPort;
};

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));
app.use(express.json());

// Health check route for wait-on
app.get('/', (req, res) => {
  res.sendStatus(200);
});

// API status route
app.get('/api', (req, res) => {
  res.json({
    status: 'ok',
    message: 'WebSocket Chat API Server',
    version: '1.0.0',
    endpoints: {
      websocket: `ws://localhost:${port}`,
      api: {
        messages: '/api/messages',
        root: '/api'
      }
    }
  });
});

// API Routes
app.use('/api/messages', messagesRouter);
app.use('/api/sessions', sessionsRouter);

// Handle 404s
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.url}`
  });
});

async function startServer() {
  try {
    const availablePort = await findAvailablePort(port);
    if (availablePort !== port) {
      console.log(`Port ${port} is in use, using port ${availablePort} instead`);
    }

    const server = createServer(app);
    const wsManager = await WebSocketManager.initialize();
    wsManager.initialize(server);

    server.listen(availablePort, () => {
      console.log(`Server running on port ${availablePort}`);
      console.log(`WebSocket server ready for connections`);
      
      // Update environment variables to reflect the actual port
      process.env.PORT = availablePort.toString();
      
      // Log connection details in a format that can be parsed by the client process
      console.log(`SERVER_READY:${availablePort}`);
      console.log(`API URL: http://localhost:${availablePort}/api`);
      console.log(`WebSocket URL: ws://localhost:${availablePort}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
