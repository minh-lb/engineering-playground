import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AuditLogs1796480000003 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE audit_logs (
        id uuid PRIMARY KEY,
        user_id uuid,
        actor_identifier varchar(255),
        action varchar(50) NOT NULL CHECK (action IN ('LOGIN','LOGOUT','CREATE','UPDATE','DELETE')),
        module varchar(100) NOT NULL CHECK (module IN ('AUTH','CATALOG')),
        resource_type varchar(100) NOT NULL,
        resource_id varchar(255),
        old_values jsonb,
        new_values jsonb,
        status varchar(20) NOT NULL CHECK (status IN ('SUCCESS','FAILURE')),
        error_message text,
        ip_address varchar(45),
        user_agent text,
        request_id varchar(100) NOT NULL UNIQUE,
        created_at timestamptz NOT NULL,
        CHECK ((status = 'SUCCESS' AND error_message IS NULL) OR
               (status = 'FAILURE' AND error_message IS NOT NULL
                 AND old_values IS NULL AND new_values IS NULL))
      )
    `);
    for (const column of ['', 'user_id', 'module', 'action', 'status']) {
      await runner.query(`CREATE INDEX audit_logs_${column || 'time'}_idx
        ON audit_logs (${column ? `${column}, ` : ''}created_at DESC, id DESC)`);
    }
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('DROP TABLE audit_logs');
  }
}
