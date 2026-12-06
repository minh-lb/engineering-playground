import type {
  CatalogPageInput,
  CategoryListInput,
  ProductListInput,
  CreateCategory,
  CreateProduct,
  UpdateCategory,
  UpdateProduct,
} from '../dtos/catalog.dto.js';
import type { ProductStatus } from '../entities/catalog-records.js';
import { CatalogError } from './catalog-error.js';

function invalid(): never {
  throw new CatalogError('INVALID_INPUT');
}

function object(
  body: unknown,
  keys: readonly string[],
  allowEmpty = false,
): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    return invalid();
  const input = body as Record<string, unknown>;
  const fields = Object.keys(input);
  if (
    (!allowEmpty && !fields.length) ||
    fields.some((key) => !keys.includes(key))
  )
    return invalid();
  return input;
}

export function uuid(input: unknown): string {
  if (
    typeof input !== 'string' ||
    !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(input)
  )
    return invalid();
  return input.toLowerCase();
}

function string(input: unknown, max: number, required: boolean): string {
  if (typeof input !== 'string' || input.includes('\0')) return invalid();
  const value = input.trim();
  if ((required && !value) || value.length > max) return invalid();
  return value;
}

export function price(input: unknown): string {
  if (
    typeof input !== 'string' ||
    !/^(?:0|[1-9]\d{0,16})(?:\.\d{1,2})?$/.test(input)
  )
    return invalid();
  const [whole, fraction = ''] = input.split('.');
  return `${whole}.${fraction.padEnd(2, '0')}`;
}

function sku(input: unknown): string {
  // Validate ASCII before uppercase conversion so Unicode characters cannot silently collide.
  const value = string(input, 100, true);
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(value)) return invalid();
  return value.toUpperCase();
}

function status(input: unknown): ProductStatus {
  if (input === 'ACTIVE' || input === 'INACTIVE') return input;
  return invalid();
}

const categoryKeys = ['name', 'description'];

export function createCategoryInput(body: unknown): CreateCategory {
  const value = object(body, categoryKeys);
  return {
    name: string(value.name, 255, true),
    description:
      value.description === undefined
        ? ''
        : string(value.description, 10000, false),
  };
}

export function updateCategoryInput(body: unknown): UpdateCategory {
  const value = object(body, categoryKeys);
  return {
    ...(Object.hasOwn(value, 'name')
      ? { name: string(value.name, 255, true) }
      : {}),
    ...(Object.hasOwn(value, 'description')
      ? { description: string(value.description, 10000, false) }
      : {}),
  };
}

const productKeys = [
  'categoryId',
  'name',
  'sku',
  'description',
  'price',
  'status',
];

export function createProductInput(body: unknown): CreateProduct {
  const value = object(body, productKeys);
  return {
    categoryId: uuid(value.categoryId),
    name: string(value.name, 255, true),
    sku: sku(value.sku),
    description:
      value.description === undefined
        ? ''
        : string(value.description, 10000, false),
    price: price(value.price),
    status: value.status === undefined ? 'ACTIVE' : status(value.status),
  };
}

export function updateProductInput(body: unknown): UpdateProduct {
  const value = object(body, productKeys);
  return {
    ...(Object.hasOwn(value, 'categoryId')
      ? { categoryId: uuid(value.categoryId) }
      : {}),
    ...(Object.hasOwn(value, 'name')
      ? { name: string(value.name, 255, true) }
      : {}),
    ...(Object.hasOwn(value, 'sku') ? { sku: sku(value.sku) } : {}),
    ...(Object.hasOwn(value, 'description')
      ? { description: string(value.description, 10000, false) }
      : {}),
    ...(Object.hasOwn(value, 'price') ? { price: price(value.price) } : {}),
    ...(Object.hasOwn(value, 'status') ? { status: status(value.status) } : {}),
  };
}

const listKeys = ['page', 'pageSize', 'q'];

function integer(input: unknown, fallback: number, maximum: number): number {
  if (input === undefined) return fallback;
  if (typeof input !== 'string' || !/^[0-9]+$/.test(input)) return invalid();
  const value = Number(input);
  if (value < 1 || value > maximum) return invalid();
  return value;
}

function pageInput(input: Record<string, unknown>): CatalogPageInput {
  const q = input.q === undefined ? '' : string(input.q, 200, false);
  let length = 0;
  for (const _character of q) if (++length > 100) return invalid();
  return {
    page: integer(input.page, 1, 1_000_000),
    pageSize: integer(input.pageSize, 10, 50),
    ...(q ? { q } : {}),
  };
}

export function categoryListInput(query: unknown): CategoryListInput {
  const input = object(query, [...listKeys, 'usage'], true);
  const { usage } = input;
  if (
    usage !== undefined &&
    usage !== 'WITH_PRODUCTS' &&
    usage !== 'WITHOUT_PRODUCTS'
  )
    return invalid();
  return { ...pageInput(input), ...(usage ? { usage } : {}) };
}

export function productListInput(query: unknown): ProductListInput {
  const input = object(query, [...listKeys, 'categoryId', 'status'], true);
  return {
    ...pageInput(input),
    ...(input.categoryId === undefined
      ? {}
      : { categoryId: uuid(input.categoryId) }),
    ...(input.status === undefined ? {} : { status: status(input.status) }),
  };
}
