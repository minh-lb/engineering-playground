import { Table } from 'typeorm';
import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Authentication1796480000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'users',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            primaryKeyConstraintName: 'users_pkey',
          },
          { name: 'email', type: 'varchar', length: '254' },
          { name: 'display_name', type: 'varchar', length: '200' },
          { name: 'password_hash', type: 'text', isNullable: true },
          {
            name: 'oidc_issuer',
            type: 'varchar',
            length: '512',
            isNullable: true,
          },
          {
            name: 'oidc_subject',
            type: 'varchar',
            length: '255',
            isNullable: true,
          },
          { name: 'created_at', type: 'timestamptz' },
        ],
        uniques: [
          { name: 'users_email_key', columnNames: ['email'] },
          {
            name: 'users_oidc_issuer_oidc_subject_key',
            columnNames: ['oidc_issuer', 'oidc_subject'],
          },
        ],
        checks: [
          {
            name: 'users_check',
            expression: `
              ("password_hash" IS NOT NULL AND "oidc_issuer" IS NULL AND "oidc_subject" IS NULL)
              OR ("password_hash" IS NULL AND "oidc_issuer" IS NOT NULL AND "oidc_subject" IS NOT NULL)
            `,
          },
        ],
      }),
    );
    await queryRunner.createTable(
      new Table({
        name: 'auth_sessions',
        columns: [
          {
            name: 'token_hash',
            type: 'char',
            length: '64',
            isPrimary: true,
            primaryKeyConstraintName: 'auth_sessions_pkey',
          },
          { name: 'user_id', type: 'uuid' },
          { name: 'created_at', type: 'timestamptz' },
          { name: 'expires_at', type: 'timestamptz' },
        ],
        foreignKeys: [
          {
            name: 'auth_sessions_user_id_fkey',
            columnNames: ['user_id'],
            referencedTableName: 'users',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          },
        ],
        indices: [
          { name: 'auth_sessions_user_id_idx', columnNames: ['user_id'] },
          { name: 'auth_sessions_expires_at_idx', columnNames: ['expires_at'] },
        ],
      }),
    );
    await queryRunner.createTable(
      new Table({
        name: 'auth_oidc_attempts',
        columns: [
          {
            name: 'state_hash',
            type: 'char',
            length: '64',
            isPrimary: true,
            primaryKeyConstraintName: 'auth_oidc_attempts_pkey',
          },
          { name: 'browser_hash', type: 'char', length: '64' },
          { name: 'code_verifier', type: 'varchar', length: '128' },
          { name: 'nonce', type: 'varchar', length: '128' },
          { name: 'expires_at', type: 'timestamptz' },
        ],
        indices: [
          {
            name: 'auth_oidc_attempts_expires_at_idx',
            columnNames: ['expires_at'],
          },
        ],
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('auth_oidc_attempts');
    await queryRunner.dropTable('auth_sessions');
    await queryRunner.dropTable('users');
  }
}
