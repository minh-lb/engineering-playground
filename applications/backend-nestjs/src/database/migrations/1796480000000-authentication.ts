import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Authentication1796480000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE users (
        id uuid PRIMARY KEY,
        email varchar(254) NOT NULL UNIQUE,
        display_name varchar(200) NOT NULL,
        password_hash text,
        oidc_issuer varchar(512),
        oidc_subject varchar(255),
        created_at timestamptz NOT NULL,
        UNIQUE (oidc_issuer, oidc_subject),
        CHECK (
          (password_hash IS NOT NULL AND oidc_issuer IS NULL AND oidc_subject IS NULL)
          OR (password_hash IS NULL AND oidc_issuer IS NOT NULL AND oidc_subject IS NOT NULL)
        )
      );
      CREATE TABLE auth_sessions (
        token_hash char(64) PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at timestamptz NOT NULL,
        expires_at timestamptz NOT NULL
      );
      CREATE INDEX auth_sessions_user_id_idx ON auth_sessions(user_id);
      CREATE INDEX auth_sessions_expires_at_idx ON auth_sessions(expires_at);
      CREATE TABLE auth_oidc_attempts (
        state_hash char(64) PRIMARY KEY,
        browser_hash char(64) NOT NULL,
        code_verifier varchar(128) NOT NULL,
        nonce varchar(128) NOT NULL,
        expires_at timestamptz NOT NULL
      );
      CREATE INDEX auth_oidc_attempts_expires_at_idx ON auth_oidc_attempts(expires_at);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'DROP TABLE auth_oidc_attempts, auth_sessions, users',
    );
  }
}
