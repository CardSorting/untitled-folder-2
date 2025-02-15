import { MigrationInterface, QueryRunner } from "typeorm";

export class FixColumnNames1739592140305 implements MigrationInterface {
    name = 'FixColumnNames1739592140305'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "messages" DROP CONSTRAINT "fk_messages_session"`);
        await queryRunner.query(`DROP INDEX "public"."idx_sessions_updated_at"`);
        await queryRunner.query(`DROP INDEX "public"."idx_messages_session_id"`);
        await queryRunner.query(`DROP INDEX "public"."idx_messages_timestamp"`);
        await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "name"`);
        await queryRunner.query(`ALTER TABLE "sessions" ADD "name" character varying NOT NULL`);
        await queryRunner.query(`ALTER TABLE "messages" DROP COLUMN "sender"`);
        await queryRunner.query(`ALTER TABLE "messages" ADD "sender" character varying NOT NULL`);
        await queryRunner.query(`ALTER TYPE "public"."message_type" RENAME TO "message_type_old"`);
        await queryRunner.query(`CREATE TYPE "public"."messages_type_enum" AS ENUM('message', 'stream', 'error')`);
        await queryRunner.query(`ALTER TABLE "messages" ALTER COLUMN "type" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "messages" ALTER COLUMN "type" TYPE "public"."messages_type_enum" USING "type"::"text"::"public"."messages_type_enum"`);
        await queryRunner.query(`ALTER TABLE "messages" ALTER COLUMN "type" SET DEFAULT 'message'`);
        await queryRunner.query(`DROP TYPE "public"."message_type_old"`);
        await queryRunner.query(`CREATE INDEX "IDX_ff71b7760071ed9caba7f02beb" ON "messages" ("session_id") `);
        await queryRunner.query(`ALTER TABLE "messages" ADD CONSTRAINT "FK_ff71b7760071ed9caba7f02beb4" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "messages" DROP CONSTRAINT "FK_ff71b7760071ed9caba7f02beb4"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_ff71b7760071ed9caba7f02beb"`);
        await queryRunner.query(`CREATE TYPE "public"."message_type_old" AS ENUM('message', 'stream', 'error')`);
        await queryRunner.query(`ALTER TABLE "messages" ALTER COLUMN "type" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "messages" ALTER COLUMN "type" TYPE "public"."message_type_old" USING "type"::"text"::"public"."message_type_old"`);
        await queryRunner.query(`ALTER TABLE "messages" ALTER COLUMN "type" SET DEFAULT 'message'`);
        await queryRunner.query(`DROP TYPE "public"."messages_type_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."message_type_old" RENAME TO "message_type"`);
        await queryRunner.query(`ALTER TABLE "messages" DROP COLUMN "sender"`);
        await queryRunner.query(`ALTER TABLE "messages" ADD "sender" character varying(255) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "name"`);
        await queryRunner.query(`ALTER TABLE "sessions" ADD "name" character varying(255) NOT NULL`);
        await queryRunner.query(`CREATE INDEX "idx_messages_timestamp" ON "messages" ("timestamp") `);
        await queryRunner.query(`CREATE INDEX "idx_messages_session_id" ON "messages" ("session_id") `);
        await queryRunner.query(`CREATE INDEX "idx_sessions_updated_at" ON "sessions" ("updated_at") `);
        await queryRunner.query(`ALTER TABLE "messages" ADD CONSTRAINT "fk_messages_session" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}
