import { DataSource } from 'typeorm';
import { join } from 'path';
import { config } from 'dotenv';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';

config();

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
    throw new Error('DATABASE_URL environment variable is required');
}

const url = new URL(dbUrl);
const baseConfig = {
    type: 'postgres' as const,
    host: url.hostname,
    port: parseInt(url.port, 10),
    username: url.username,
    password: url.password,
    database: url.pathname.slice(1),
    ssl: {
        rejectUnauthorized: false
    },
    synchronize: false,
    logging: process.env.NODE_ENV === 'development'
};

export const AppDataSource = new DataSource({
    ...baseConfig,
    entities: [
        join(__dirname, 'entities', '*.entity.{ts,js}')
    ],
    migrations: [
        join(__dirname, 'migrations', '*.{ts,js}')
    ],
    migrationsTableName: 'migrations',
    migrationsRun: true,
    namingStrategy: new SnakeNamingStrategy()
});

export const initializeDataSource = async (): Promise<DataSource> => {
    try {
        if (!AppDataSource.isInitialized) {
            await AppDataSource.initialize();
            console.log('Data Source has been initialized!');
        }
        return AppDataSource;
    } catch (error) {
        console.error('Error during Data Source initialization:', error);
        throw error;
    }
};
