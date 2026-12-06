import { describe, expect, it, vi } from 'vitest';
import type {
  CatalogRepository,
  LockedProductImages,
} from '../repositories/catalog.repository.js';
import type { ProductImage } from '../entities/catalog-records.js';
import type { CatalogCleanupService } from './catalog-cleanup.service.js';
import type { CatalogObjectStore } from './catalog-object-store.service.js';
import { CatalogService } from './catalog.service.js';
import { CatalogError } from '../utils/catalog-error.js';

const productId = '00000000-0000-4000-a000-000000000000';
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWM4YywIAALfARGkjl9xAAAAAElFTkSuQmCC',
  'base64',
);
const file = { mimetype: 'image/png', buffer: png };

function image(index: number, isPrimary = false): ProductImage {
  return {
    id: 'image-' + index,
    productId,
    objectKey: 'key-' + index,
    contentType: 'image/png',
    sizeBytes: png.length,
    isPrimary,
    createdAt: new Date(index),
  };
}

function setup(existing: ProductImage[] = []) {
  const transaction = {
    list: vi.fn(() => Promise.resolve(existing)),
    lockReservations: vi.fn<LockedProductImages['lockReservations']>(),
    publish: vi.fn<LockedProductImages['publish']>(),
    setPrimary: vi.fn<LockedProductImages['setPrimary']>(),
    remove: vi.fn<LockedProductImages['remove']>(),
    touch: vi.fn<LockedProductImages['touch']>(),
  };
  const repo = {
    product: vi.fn(() => ({ images: existing })),
    modifyImages: vi.fn(
      (_id: string, mutate: (items: LockedProductImages) => Promise<void>) =>
        mutate(transaction),
    ),
    reserveObjects: vi.fn<CatalogRepository['reserveObjects']>(),
  };
  const storage = { configured: true, put: vi.fn<CatalogObjectStore['put']>() };
  const cleanup = { trigger: vi.fn() };
  const service = new CatalogService(
    repo as unknown as CatalogRepository,
    storage as unknown as CatalogObjectStore,
    cleanup as unknown as CatalogCleanupService,
  );
  return { service, repo, transaction, storage, cleanup };
}

describe('CatalogService image consistency', () => {
  it('keeps committed cleanup coverage and never publishes a partially uploaded batch', async () => {
    const { service, repo, transaction, storage } = setup();
    storage.put
      .mockResolvedValueOnce()
      .mockRejectedValueOnce(new CatalogError('STORAGE_UNAVAILABLE'));
    await expect(service.upload(productId, [file, file])).rejects.toMatchObject(
      { code: 'STORAGE_UNAVAILABLE' },
    );
    expect(repo.reserveObjects).toHaveBeenCalledTimes(1);
    const [keys] = repo.reserveObjects.mock.calls[0];
    expect(keys).toEqual(storage.put.mock.calls.map(([key]) => key));
    expect(repo.reserveObjects.mock.invocationCallOrder[0]).toBeLessThan(
      storage.put.mock.invocationCallOrder[0],
    );
    expect(transaction.lockReservations).toHaveBeenCalledWith(keys);
    expect(transaction.publish).not.toHaveBeenCalled();
  });

  it('publishes exactly five images with one initial representative', async () => {
    const { service, transaction } = setup();
    await service.upload(
      productId,
      Array.from({ length: 5 }, () => file),
    );
    const [published] = transaction.publish.mock.calls[0];
    expect(published).toHaveLength(5);
    expect(published.map((item) => item.isPrimary)).toEqual([
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  it('rechecks the image count under the transaction lock before writing to S3', async () => {
    const { service, transaction, storage } = setup();
    transaction.list.mockResolvedValue(
      Array.from({ length: 5 }, (_, index) => image(index)),
    );
    await expect(service.upload(productId, [file])).rejects.toMatchObject({
      code: 'IMAGE_LIMIT',
    });
    expect(storage.put).not.toHaveBeenCalled();
  });

  it('promotes the oldest remaining image and triggers asynchronous cleanup after commit', async () => {
    const representative = image(1, true);
    const next = image(2);
    const { service, transaction, cleanup } = setup([
      representative,
      next,
      image(3),
    ]);
    await service.removeImage(productId, representative.id);
    expect(transaction.remove).toHaveBeenCalledWith(representative);
    expect(transaction.setPrimary).toHaveBeenCalledWith(next.id);
    expect(transaction.touch.mock.invocationCallOrder[0]).toBeLessThan(
      cleanup.trigger.mock.invocationCallOrder[0],
    );
  });
});
