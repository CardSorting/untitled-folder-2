import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateInitialSchema1708000000000 implements MigrationInterface {
    name = 'CreateInitialSchema1708000000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Create message_type enum if it doesn't exist
        await queryRunner.query(`
            DO $$ BEGIN
                CREATE TYPE message_type AS ENUM ('message', 'stream', 'error');
            EXCEPTION
                WHEN duplicate_object THEN null;
            END $$;
        `);

        // Create sessions table if it doesn't exist
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS sessions (
                id UUID NOT NULL,
                name VARCHAR(255) NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                message_count INTEGER NOT NULL DEFAULT 0,
                version INTEGER NOT NULL DEFAULT 1,
                CONSTRAINT pk_sessions PRIMARY KEY (id)
            )
        `);

        // Create messages table if it doesn't exist
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS messages (
                id UUID NOT NULL,
                content TEXT NOT NULL,
                sender VARCHAR(255) NOT NULL,
                type message_type NOT NULL DEFAULT 'message',
                timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
                session_id UUID NOT NULL,
                version INTEGER NOT NULL DEFAULT 1,
                CONSTRAINT pk_messages PRIMARY KEY (id),
                CONSTRAINT fk_messages_session FOREIGN KEY (session_id) 
                    REFERENCES sessions(id) ON DELETE CASCADE
            )
        `);

        // Create indexes
        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id)
        `);
        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp)
        `);
        await queryRunner.query(`
            CREATE INDEX IF NOT EXISTS idx_sessions_updated_at ON sessions(updated_at)
        `);

        // Create migrations table if it doesn't exist
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS migrations (
                id SERIAL PRIMARY KEY,
                timestamp BIGINT NOT NULL,
                name VARCHAR(255) NOT NULL
            )
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Drop indexes
        await queryRunner.query(`DROP INDEX IF EXISTS idx_sessions_updated_at`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_messages_timestamp`);
        await queryRunner.query(`DROP INDEX IF EXISTS idx_messages_session_id`);

        // Drop tables
        await queryRunner.query(`DROP TABLE IF EXISTS messages`);
        await queryRunner.query(`DROP TABLE IF EXISTS sessions`);
        await queryRunner.query(`DROP TABLE IF EXISTS migrations`);

        // Drop enum
        await queryRunner.query(`DROP TYPE IF EXISTS message_type`);
    }
}
