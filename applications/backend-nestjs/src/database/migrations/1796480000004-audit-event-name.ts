import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AuditEventName1796480000004 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    // Existing LOGIN and image events cannot all be distinguished reliably.
    await runner.query(`ALTER TABLE audit_logs ADD COLUMN event_name varchar(100)
      CHECK (event_name ~ '^[A-Z][A-Za-z0-9]*$')`);
    await runner.query(`CREATE INDEX audit_logs_event_name_idx
      ON audit_logs (event_name, created_at DESC, id DESC) WHERE event_name IS NOT NULL`);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('DROP INDEX audit_logs_event_name_idx');
    await runner.query('ALTER TABLE audit_logs DROP COLUMN event_name');
  }
}
