import { Pool, PoolClient } from 'pg';
import { IDatabase, DatabaseConfig } from '../../interfaces/database/IDatabase';

export class PostgresDatabase implements IDatabase {
  private pool: Pool;
  private client: PoolClient | null = null;

  constructor(config: DatabaseConfig) {
    this.pool = new Pool({
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.user,
      password: config.password,
      ssl: config.ssl ? {
        rejectUnauthorized: false // Allow self-signed certificates
      } : undefined,
      max: config.max || 20,
      idleTimeoutMillis: config.idleTimeoutMillis || 30000,
    });

    // Handle pool errors
    this.pool.on('error', (err) => {
      console.error('Unexpected error on idle client', err);
      process.exit(-1);
    });
  }

  async connect(): Promise<void> {
    try {
      // Test the connection
      const client = await this.pool.connect();
      client.release();
    } catch (error) {
      console.error('Failed to connect to database:', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    await this.pool.end();
  }

  async transaction<T>(operation: () => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await operation();
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async query<T>(sql: string, params?: any[]): Promise<T[]> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(sql, params);
      return result.rows as T[];
    } finally {
      client.release();
    }
  }

  async queryOne<T>(sql: string, params?: any[]): Promise<T | null> {
    const results = await this.query<T>(sql, params);
    return results.length > 0 ? results[0] : null;
  }

  // Helper method to parse connection string
  static parseConnectionString(connectionString: string): DatabaseConfig {
    const url = new URL(connectionString);
    return {
      host: url.hostname,
      port: parseInt(url.port, 10),
      database: url.pathname.slice(1), // Remove leading slash
      user: url.username,
      password: url.password,
      ssl: true // Enable SSL by default for external connections
    };
  }
}
