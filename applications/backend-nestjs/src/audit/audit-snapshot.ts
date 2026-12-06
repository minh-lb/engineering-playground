import type { AuditResource, Snapshot } from './audit-record.js';

const ids = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const allowedTextFields = ['name', 'sku', 'description'];
const keys = {
  SESSION: [],
  USER: ['preferredLocale'],
  CATEGORY: ['updatedAt', 'changedTextFields'],
  PRODUCT: [
    'categoryId',
    'price',
    'status',
    'changedTextFields',
    'productId',
    'primaryImageId',
    'imageIds',
  ],
  PRODUCT_IMAGE: ['productId', 'primaryImageId', 'imageIds'],
} satisfies Record<AuditResource, string[]>;

function allowed(key: string, value: unknown): boolean {
  switch (key) {
    case 'categoryId':
    case 'productId':
      return typeof value === 'string' && ids.test(value);
    case 'primaryImageId':
      return value === null || (typeof value === 'string' && ids.test(value));
    case 'imageIds':
      return (
        Array.isArray(value) &&
        value.length <= 5 &&
        value.every((id: unknown) => typeof id === 'string' && ids.test(id))
      );
    case 'price':
      return typeof value === 'string' && /^\d{1,17}\.\d{2}$/.test(value);
    case 'status':
      return value === 'ACTIVE' || value === 'INACTIVE';
    case 'preferredLocale':
      return value === 'vi' || value === 'en';
    case 'updatedAt':
      return (
        typeof value === 'string' &&
        /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)
      );
    case 'changedTextFields':
      return (
        Array.isArray(value) &&
        value.length <= 3 &&
        value.every(
          (field: unknown) =>
            typeof field === 'string' && allowedTextFields.includes(field),
        )
      );
    default:
      return false;
  }
}

export function allowedSnapshot(
  resource: AuditResource,
  snapshot?: Snapshot,
): Snapshot | null {
  if (!snapshot) return null;
  const entries = Object.entries(snapshot).filter(
    ([key, value]) =>
      (keys[resource] as string[]).includes(key) && allowed(key, value),
  );
  return entries.length ? Object.fromEntries(entries) : null;
}
