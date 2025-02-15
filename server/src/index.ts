import express from 'express';
import { createServer } from 'http';
import cors from 'cors';
import { config } from 'dotenv';
import { WebSocketManager } from '@/websocket/WebSocketManager';
import { RepositoryFactory, DatabaseConfig } from '@infrastructure/persistence/RepositoryFactory';
import { ServiceFactory } from '@application/ServiceFactory';
import { setupRoutes } from '@presentation/routes';
import { setupErrorHandling } from '@presentation/middleware/errorHandler';
import { Result } from '@shared/types/Result';

config();

async function initializeServer(): Promise<Result<express.Application>> {
  try {
    // Initialize Express app
    const app = express();

    // Basic middleware
    app.use(cors({
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true
    }));
    app.use(express.json());

    // Initialize database and factories
    const dbConfig: DatabaseConfig = {
      type: (process.env.DB_TYPE || 'postgres') as 'postgres' | 'mongodb',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'chat_db'
    };

    const repositoryFactoryResult = await RepositoryFactory.initialize(dbConfig);
    if (repositoryFactoryResult.isFailure) {
      return Result.fail(repositoryFactoryResult.getError());
    }

    const serviceFactoryResult = await ServiceFactory.initialize(repositoryFactoryResult.getValue());
    if (serviceFactoryResult.isFailure) {
      return Result.fail(serviceFactoryResult.getError());
    }

    // Setup routes with initialized services
    const serviceFactory = serviceFactoryResult.getValue();
    setupRoutes(app, serviceFactory);

    // Error handling middleware
    setupErrorHandling(app);

    return Result.ok(app);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown server initialization error';
    return Result.fail(`Failed to initialize server: ${errorMessage}`);
  }
}

async function startServer() {
  try {
    const port = parseInt(process.env.PORT || '3001', 10);
    const serverResult = await initializeServer();
    
    if (serverResult.isFailure) {
      throw new Error(serverResult.getError());
    }

    const app = serverResult.getValue();
    const server = createServer(app);

    // Initialize WebSocket manager
    const wsManagerResult = await WebSocketManager.initialize();
    if (wsManagerResult.isFailure) {
      throw new Error(wsManagerResult.getError());
    }

    const wsManager = wsManagerResult.getValue();
    wsManager.initialize(server);

    server.listen(port, () => {
      console.log(`Server running on port ${port}`);
      console.log(`WebSocket server ready for connections`);
      console.log(`SERVER_READY:${port}`);
      console.log(`API URL: http://localhost:${port}/api`);
      console.log(`WebSocket URL: ws://localhost:${port}`);
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      console.log('SIGTERM signal received. Closing HTTP server...');
      server.close(() => {
        console.log('HTTP server closed');
        process.exit(0);
      });
    });

  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
