import { TableCheck, TableColumn } from 'typeorm';
import type { MigrationInterface, QueryRunner } from 'typeorm';

const table = 'users';
const check = 'users_preferred_locale_check';

export class UserPreferredLocale1796480000001 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      table,
      new TableColumn({
        name: 'preferred_locale',
        type: 'varchar',
        length: '2',
        default: "'vi'",
        isNullable: false,
      }),
    );
    await queryRunner.createCheckConstraint(
      table,
      new TableCheck({
        name: check,
        expression: "\"preferred_locale\" IN ('vi', 'en')",
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropCheckConstraint(table, check);
    await queryRunner.dropColumn(table, 'preferred_locale');
  }
}
