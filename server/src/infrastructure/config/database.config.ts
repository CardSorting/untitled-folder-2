import { DataSourceOptions } from 'typeorm';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { config } from 'dotenv';

config();

const parseConnectionString = (connectionString: string): DataSourceOptions => {
  const url = new URL(connectionString);
  return {
    type: 'postgres',
    host: url.hostname,
    port: parseInt(url.port, 10),
    database: url.pathname.slice(1), // Remove leading slash
    username: url.username,
    password: url.password,
    ssl: {
      rejectUnauthorized: false // Required for Railway's self-signed cert
    }
  };
};

const getConnectionOptions = (): DataSourceOptions => {
  if (process.env.DATABASE_URL) {
    return {
      ...parseConnectionString(process.env.DATABASE_URL),
      entities: ['src/infrastructure/persistence/entities/*.ts'],
      migrations: ['src/infrastructure/persistence/migrations/*.ts'],
      namingStrategy: new SnakeNamingStrategy(),
      synchronize: false, // Disable in production
      logging: process.env.NODE_ENV === 'development'
    };
  }

  // Default local development configuration
  return {
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'chat_db',
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    entities: ['src/infrastructure/persistence/entities/*.ts'],
    migrations: ['src/infrastructure/persistence/migrations/*.ts'],
    namingStrategy: new SnakeNamingStrategy(),
    synchronize: process.env.NODE_ENV === 'development',
    logging: process.env.NODE_ENV === 'development'
  };
};

export const databaseConfig: DataSourceOptions = getConnectionOptions();
