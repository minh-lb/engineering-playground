import { EntitySchema } from 'typeorm';
import type {
  Category,
  ObjectCleanup,
  Product,
  ProductImage,
} from './catalog-records.js';

const id = { type: 'uuid', primary: true } as const;
const dates = {
  createdAt: { name: 'created_at', type: 'timestamptz' },
  updatedAt: { name: 'updated_at', type: 'timestamptz' },
} as const;

export const categories = new EntitySchema<Category>({
  name: 'Category',
  tableName: 'categories',
  columns: {
    id,
    name: { type: 'varchar', length: 255 },
    description: { type: 'text', default: '' },
    ...dates,
  },
});

export const products = new EntitySchema<Product>({
  name: 'Product',
  tableName: 'products',
  columns: {
    id,
    categoryId: { name: 'category_id', type: 'uuid' },
    name: { type: 'varchar', length: 255 },
    sku: { type: 'varchar', length: 100 },
    description: { type: 'text', default: '' },
    price: { type: 'decimal', precision: 19, scale: 2 },
    status: { type: 'varchar', length: 20, default: 'ACTIVE' },
    ...dates,
  },
});

export const productImages = new EntitySchema<ProductImage>({
  name: 'ProductImage',
  tableName: 'product_images',
  columns: {
    id,
    productId: { name: 'product_id', type: 'uuid' },
    objectKey: { name: 'object_key', type: 'varchar', length: 1024 },
    contentType: { name: 'content_type', type: 'varchar', length: 100 },
    sizeBytes: {
      name: 'size_bytes',
      type: 'bigint',
      transformer: {
        to: (value: number) => value,
        from: (value: string) => Number(value),
      },
    },
    isPrimary: { name: 'is_primary', type: 'boolean', default: false },
    createdAt: dates.createdAt,
  },
});

export const objectCleanup = new EntitySchema<ObjectCleanup>({
  name: 'ObjectCleanup',
  tableName: 'catalog_object_cleanup',
  columns: {
    objectKey: {
      name: 'object_key',
      type: 'varchar',
      length: 1024,
      primary: true,
    },
    availableAt: { name: 'available_at', type: 'timestamptz' },
    attempts: { type: 'integer', default: 0 },
  },
});
