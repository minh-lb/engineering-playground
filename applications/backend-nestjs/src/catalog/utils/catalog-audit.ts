import type {
  Category,
  Product,
  ProductImage,
} from '../entities/catalog-records.js';
import type { Snapshot } from '../../audit/audit-record.js';

export function productSnapshot({
  categoryId,
  price,
  status,
}: Product): Snapshot {
  return { categoryId, price, status };
}

export function textChanges(
  before: Category | Product,
  after: Category | Product,
): string[] {
  const fields = (['name', 'description'] as const).filter(
    (key) => before[key] !== after[key],
  );
  return 'sku' in before && 'sku' in after && before.sku !== after.sku
    ? [...fields, 'sku']
    : fields;
}

export function imageSnapshot(
  productId: string,
  images: Pick<ProductImage, 'id' | 'isPrimary'>[],
): Snapshot {
  return {
    productId,
    imageIds: images.map(({ id }) => id),
    primaryImageId: images.find(({ isPrimary }) => isPrimary)?.id ?? null,
  };
}
