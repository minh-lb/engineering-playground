import { Table } from 'typeorm';
import type { MigrationInterface, QueryRunner } from 'typeorm';

const id = { name: 'id', type: 'uuid', isPrimary: true };
const name = { name: 'name', type: 'varchar', length: '255' };
const description = { name: 'description', type: 'text', default: "''" };
const dates = [
  { name: 'created_at', type: 'timestamptz' },
  { name: 'updated_at', type: 'timestamptz' },
];

export class Catalog1796480000002 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.createTable(
      new Table({
        name: 'categories',
        columns: [id, name, description, ...dates],
        checks: [
          {
            name: 'categories_name_not_blank',
            expression: 'length(btrim(name)) > 0',
          },
        ],
      }),
    );
    await runner.createTable(
      new Table({
        name: 'products',
        columns: [
          id,
          { name: 'category_id', type: 'uuid' },
          name,
          { name: 'sku', type: 'varchar', length: '100' },
          description,
          { name: 'price', type: 'numeric', precision: 19, scale: 2 },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            default: "'ACTIVE'",
          },
          ...dates,
        ],
        uniques: [{ name: 'products_sku_unique', columnNames: ['sku'] }],
        foreignKeys: [
          {
            name: 'products_category_fk',
            columnNames: ['category_id'],
            referencedTableName: 'categories',
            referencedColumnNames: ['id'],
            onDelete: 'RESTRICT',
          },
        ],
        indices: [
          { name: 'products_category_idx', columnNames: ['category_id'] },
        ],
        checks: [
          {
            name: 'products_price_nonnegative',
            expression: "price >= 0 AND price <> 'NaN'::numeric",
          },
          {
            name: 'products_status_valid',
            expression: "status IN ('ACTIVE', 'INACTIVE')",
          },
          {
            name: 'products_name_not_blank',
            expression: 'length(btrim(name)) > 0',
          },
          {
            name: 'products_sku_normalized',
            expression: "sku ~ '^[A-Z0-9][A-Z0-9._-]*$'",
          },
        ],
      }),
    );
    await runner.createTable(
      new Table({
        name: 'product_images',
        columns: [
          id,
          { name: 'product_id', type: 'uuid' },
          { name: 'object_key', type: 'varchar', length: '1024' },
          { name: 'content_type', type: 'varchar', length: '100' },
          { name: 'size_bytes', type: 'bigint' },
          { name: 'is_primary', type: 'boolean', default: false },
          dates[0],
        ],
        uniques: [
          {
            name: 'product_images_object_key_unique',
            columnNames: ['object_key'],
          },
        ],
        foreignKeys: [
          {
            name: 'product_images_product_fk',
            columnNames: ['product_id'],
            referencedTableName: 'products',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          },
        ],
        indices: [
          {
            name: 'product_images_product_order_idx',
            columnNames: ['product_id', 'created_at', 'id'],
          },
          {
            name: 'product_images_one_primary_idx',
            columnNames: ['product_id'],
            isUnique: true,
            where: 'is_primary = true',
          },
        ],
        checks: [
          {
            name: 'product_images_size_valid',
            expression: 'size_bytes BETWEEN 1 AND 5242880',
          },
          {
            name: 'product_images_content_type_valid',
            expression:
              "content_type IN ('image/png','image/jpeg','image/webp')",
          },
        ],
      }),
    );
    await runner.createTable(
      new Table({
        name: 'catalog_object_cleanup',
        columns: [
          {
            name: 'object_key',
            type: 'varchar',
            length: '1024',
            isPrimary: true,
          },
          { name: 'available_at', type: 'timestamptz' },
          { name: 'attempts', type: 'integer', default: 0 },
        ],
        indices: [
          {
            name: 'catalog_object_cleanup_available_idx',
            columnNames: ['available_at'],
          },
        ],
        checks: [
          {
            name: 'catalog_object_cleanup_attempts_valid',
            expression: 'attempts >= 0',
          },
        ],
      }),
    );
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.dropTable('catalog_object_cleanup');
    await runner.dropTable('product_images');
    await runner.dropTable('products');
    await runner.dropTable('categories');
  }
}
