import { AuditWriter } from '../../audit/audit-writer.js';
import {
  imageSnapshot,
  productSnapshot,
  textChanges,
} from '../utils/catalog-audit.js';
import { Injectable } from '@nestjs/common';
import { In, LessThanOrEqual, QueryFailedError } from 'typeorm';
import type { EntityManager, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { DatabaseService } from '../../database/services/database.service.js';
import type {
  CatalogPage,
  CatalogPageInput,
  CategoryListInput,
  ProductListInput,
  ProductView,
  UpdateCategory,
  UpdateProduct,
} from '../dtos/catalog.dto.js';
import {
  categories,
  objectCleanup,
  productImages,
  products,
} from '../entities/catalog-entities.js';
import type {
  Category,
  ObjectCleanup,
  Product,
  ProductImage,
} from '../entities/catalog-records.js';
import { CatalogError } from '../utils/catalog-error.js';

const imageOrder = { createdAt: 'ASC', id: 'ASC' } as const;
function literalContains(q: string): string {
  return `%${q.replace(/[!%_]/g, '!$&')}%`;
}

async function readPage<T extends ObjectLiteral>(
  query: SelectQueryBuilder<T>,
  { page, pageSize }: CatalogPageInput,
): Promise<CatalogPage<T>> {
  // Its caller runs this and subsequent metadata reads on one PostgreSQL snapshot.
  const total = await query.getCount();
  const offset = (page - 1) * pageSize;
  const items =
    offset < total
      ? await query
          .orderBy(`${query.alias}.createdAt`, 'DESC')
          .addOrderBy(`${query.alias}.id`, 'ASC')
          .offset(offset)
          .limit(pageSize)
          .getMany()
      : [];
  return { items, page, pageSize, total };
}

function fail(error: unknown): never {
  if (error instanceof CatalogError) throw error;
  if (error instanceof QueryFailedError) {
    const detail = error.driverError as { code?: string; constraint?: string };
    if (detail.code === '23505' && detail.constraint === 'products_sku_unique')
      throw new CatalogError('DUPLICATE_SKU');
    if (detail.code === '23503' && detail.constraint === 'products_category_fk')
      throw new CatalogError('INVALID_CATEGORY');
  }
  throw new CatalogError('DATABASE_UNAVAILABLE');
}

export interface LockedProductImages {
  list(): Promise<ProductImage[]>;
  lockReservations(keys: string[]): Promise<void>;
  publish(images: ProductImage[]): Promise<void>;
  setPrimary(imageId: string): Promise<void>;
  remove(image: ProductImage): Promise<void>;
  touch(): Promise<void>;
}

async function enqueueDeletion(
  manager: EntityManager,
  keys: string[],
): Promise<void> {
  if (!keys.length) return;
  await manager
    .getRepository(objectCleanup)
    .createQueryBuilder()
    .insert()
    .values(
      keys.map((objectKey) => ({
        objectKey,
        availableAt: new Date(),
        attempts: 0,
      })),
    )
    .orIgnore()
    .execute();
}

@Injectable()
export class CatalogRepository {
  constructor(
    private readonly database: DatabaseService,
    private readonly audit: AuditWriter,
  ) {}

  private async run<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      return fail(error);
    }
  }

  listCategories(input: CategoryListInput): Promise<CatalogPage<Category>> {
    return this.run(() =>
      this.database.data.transaction('REPEATABLE READ', async (manager) => {
        const query = manager
          .getRepository(categories)
          .createQueryBuilder('category');
        if (input.q) {
          query.andWhere(
            "(category.name ILIKE :q ESCAPE '!' OR category.description ILIKE :q ESCAPE '!')",
            { q: literalContains(input.q) },
          );
        }
        if (input.usage) {
          const relatedProducts = query
            .subQuery()
            .select('1')
            .from(products, 'related')
            .where('related.categoryId = category.id')
            .getQuery();
          const exists =
            input.usage === 'WITH_PRODUCTS' ? 'EXISTS' : 'NOT EXISTS';
          query.andWhere(`${exists} ${relatedProducts}`);
        }
        return readPage(query, input);
      }),
    );
  }

  category(id: string): Promise<Category> {
    return this.run(async () => {
      const row = await this.database.data
        .getRepository(categories)
        .findOneBy({ id });
      if (!row) throw new CatalogError('CATEGORY_NOT_FOUND');
      return row;
    });
  }

  createCategory(category: Category): Promise<Category> {
    return this.run(() =>
      this.database.data.transaction(async (manager) => {
        await manager.getRepository(categories).insert(category);
        await this.audit.success(manager, { resourceId: category.id });
        return category;
      }),
    );
  }

  updateCategory(id: string, patch: UpdateCategory): Promise<Category> {
    return this.run(() =>
      this.database.data.transaction(async (manager) => {
        const store = manager.getRepository(categories);
        const row = await store.findOne({
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!row) throw new CatalogError('CATEGORY_NOT_FOUND');
        const updatedAt = new Date();
        await store.update({ id }, { ...patch, updatedAt });
        const updated = { ...row, ...patch, updatedAt };
        await this.audit.success(manager, {
          resourceId: id,
          oldValues: { updatedAt: row.updatedAt.toISOString() },
          newValues: {
            updatedAt: updatedAt.toISOString(),
            changedTextFields: textChanges(row, updated),
          },
        });
        return updated;
      }),
    );
  }

  removeCategory(id: string): Promise<void> {
    return this.run(() =>
      this.database.data.transaction(async (manager) => {
        try {
          const result = await manager.getRepository(categories).delete({ id });
          if (!result.affected) throw new CatalogError('CATEGORY_NOT_FOUND');
          await this.audit.success(manager, { resourceId: id });
        } catch (error) {
          if (
            error instanceof QueryFailedError &&
            (error.driverError as { constraint?: string }).constraint ===
              'products_category_fk'
          ) {
            throw new CatalogError('CATEGORY_IN_USE');
          }
          throw error;
        }
      }),
    );
  }

  listProducts(input: ProductListInput): Promise<CatalogPage<ProductView>> {
    return this.run(() =>
      this.database.data.transaction('REPEATABLE READ', async (manager) => {
        const query = manager
          .getRepository(products)
          .createQueryBuilder('product');
        if (input.categoryId)
          query.andWhere('product.categoryId = :categoryId', {
            categoryId: input.categoryId,
          });
        if (input.status)
          query.andWhere('product.status = :status', { status: input.status });
        if (input.q) {
          query.andWhere(
            "(product.name ILIKE :q ESCAPE '!' OR product.sku ILIKE :q ESCAPE '!')",
            { q: literalContains(input.q) },
          );
        }
        const page = await readPage(query, input);
        return { ...page, items: await this.views(manager, page.items) };
      }),
    );
  }

  product(id: string): Promise<ProductView> {
    return this.run(() =>
      this.database.data.transaction('REPEATABLE READ', async (manager) => {
        const row = await manager.getRepository(products).findOneBy({ id });
        if (!row) throw new CatalogError('PRODUCT_NOT_FOUND');
        const [view] = await this.views(manager, [row]);
        return view;
      }),
    );
  }

  createProduct(product: Product): Promise<ProductView> {
    return this.run(() =>
      this.database.data.transaction(async (manager) => {
        await manager.getRepository(products).insert(product);
        await this.audit.success(manager, {
          resourceId: product.id,
          newValues: productSnapshot(product),
        });
        const [view] = await this.views(manager, [product]);
        return view;
      }),
    );
  }

  updateProduct(id: string, patch: UpdateProduct): Promise<ProductView> {
    return this.run(() =>
      this.database.data.transaction(async (manager) => {
        const product = await this.lockProduct(manager, id);
        const updatedAt = new Date();
        await manager
          .getRepository(products)
          .update({ id }, { ...patch, updatedAt });
        const updated = { ...product, ...patch, updatedAt };
        const [view] = await this.views(manager, [updated]);
        await this.audit.success(manager, {
          resourceId: id,
          oldValues: productSnapshot(product),
          newValues: {
            ...productSnapshot(updated),
            changedTextFields: textChanges(product, updated),
          },
        });
        return view;
      }),
    );
  }

  removeProduct(id: string): Promise<void> {
    return this.run(() =>
      this.database.data.transaction(async (manager) => {
        const product = await this.lockProduct(manager, id);
        const images = await manager
          .getRepository(productImages)
          .findBy({ productId: id });
        await enqueueDeletion(
          manager,
          images.map((image) => image.objectKey),
        );
        await manager.getRepository(products).delete({ id });
        await this.audit.success(manager, {
          resourceId: id,
          oldValues: {
            ...productSnapshot(product),
            ...imageSnapshot(id, images),
          },
        });
      }),
    );
  }

  reserveObjects(keys: string[], availableAt: Date): Promise<void> {
    return this.run(async () => {
      await this.database.data
        .getRepository(objectCleanup)
        .insert(
          keys.map((objectKey) => ({ objectKey, availableAt, attempts: 0 })),
        );
    });
  }

  image(productId: string, id: string): Promise<ProductImage> {
    return this.run(async () => {
      const image = await this.database.data
        .getRepository(productImages)
        .findOneBy({ productId, id });
      if (!image) throw new CatalogError('IMAGE_NOT_FOUND');
      return image;
    });
  }

  modifyImages(
    id: string,
    operation: (images: LockedProductImages) => Promise<void>,
  ): Promise<ProductView> {
    return this.run(() =>
      this.database.data.transaction(async (manager) => {
        const product = await this.lockProduct(manager, id);
        const store = manager.getRepository(productImages);
        const jobs = manager.getRepository(objectCleanup);
        const list = () =>
          store.find({ where: { productId: id }, order: imageOrder });
        const before = await list();
        await operation({
          list,
          lockReservations: async (keys) => {
            const locked = await jobs
              .createQueryBuilder('cleanup')
              .where({ objectKey: In(keys) })
              .setLock('pessimistic_write')
              .getMany();
            if (locked.length !== keys.length)
              throw new CatalogError('STORAGE_UNAVAILABLE');
          },
          publish: async (images) => {
            await store.insert(images);
            await jobs.delete({
              objectKey: In(images.map((item) => item.objectKey)),
            });
          },
          setPrimary: async (imageId) => {
            await store.update(
              { productId: id, isPrimary: true },
              { isPrimary: false },
            );
            await store.update(
              { id: imageId, productId: id },
              { isPrimary: true },
            );
          },
          remove: async (image) => {
            await enqueueDeletion(manager, [image.objectKey]);
            await store.delete({ id: image.id, productId: id });
          },
          touch: async () => {
            product.updatedAt = new Date();
            await manager
              .getRepository(products)
              .update({ id }, { updatedAt: product.updatedAt });
          },
        });
        const [view] = await this.views(manager, [product]);
        await this.audit.success(manager, {
          oldValues: imageSnapshot(id, before),
          newValues: imageSnapshot(id, view.images),
        });
        return view;
      }),
    );
  }

  cleanupNext(remove: (key: string) => Promise<void>): Promise<boolean> {
    return this.run(() =>
      this.database.data.transaction(async (manager) => {
        const jobs = manager.getRepository(objectCleanup);
        const row: ObjectCleanup | null = await jobs
          .createQueryBuilder('cleanup')
          .where({ availableAt: LessThanOrEqual(new Date()) })
          .orderBy('cleanup.availableAt', 'ASC')
          .addOrderBy('cleanup.objectKey', 'ASC')
          .setLock('pessimistic_write')
          .setOnLocked('skip_locked')
          .limit(1)
          .getOne();
        if (!row) return false;
        try {
          await remove(row.objectKey);
        } catch {
          const attempts = Math.min(row.attempts + 1, 20);
          const retrySeconds = Math.min(30 * 2 ** (attempts - 1), 3600);
          await jobs.update(
            { objectKey: row.objectKey },
            {
              attempts,
              availableAt: new Date(Date.now() + retrySeconds * 1000),
            },
          );
          return true;
        }
        await jobs.delete({ objectKey: row.objectKey });
        return true;
      }),
    );
  }

  private async lockProduct(
    manager: EntityManager,
    id: string,
  ): Promise<Product> {
    const row = await manager
      .getRepository(products)
      .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!row) throw new CatalogError('PRODUCT_NOT_FOUND');
    return row;
  }

  private async views(
    manager: EntityManager,
    rows: Product[],
  ): Promise<ProductView[]> {
    if (!rows.length) return [];
    const categoryRows = await manager
      .getRepository(categories)
      .findBy({ id: In([...new Set(rows.map((row) => row.categoryId))]) });
    const names = new Map(categoryRows.map((row) => [row.id, row.name]));
    const imageRows = await manager.getRepository(productImages).find({
      where: { productId: In(rows.map((row) => row.id)) },
      order: imageOrder,
    });
    const images = new Map<string, ProductView['images']>();
    for (const { productId, objectKey: _objectKey, ...image } of imageRows) {
      const items = images.get(productId) ?? [];
      items.push(image);
      images.set(productId, items);
    }
    return rows.map((row) => {
      const categoryName = names.get(row.categoryId);
      if (categoryName === undefined)
        throw new CatalogError('DATABASE_UNAVAILABLE');
      return { ...row, categoryName, images: images.get(row.id) ?? [] };
    });
  }
}
