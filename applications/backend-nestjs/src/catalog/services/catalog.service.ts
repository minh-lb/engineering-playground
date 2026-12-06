import type { IncomingImage } from '../utils/catalog-images.js';
import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  CategoryListInput,
  CreateCategory,
  ProductListInput,
  CreateProduct,
  UpdateCategory,
  UpdateProduct,
} from '../dtos/catalog.dto.js';
import type { ProductImage } from '../entities/catalog-records.js';
import { CatalogRepository } from '../repositories/catalog.repository.js';
import { CatalogError } from '../utils/catalog-error.js';
import {
  imageExtension,
  productImageLimit,
  validateImages,
} from '../utils/catalog-images.js';
import { CatalogCleanupService } from './catalog-cleanup.service.js';
import { CatalogObjectStore } from './catalog-object-store.service.js';

const reservationDelayMs = 15 * 60 * 1000;

@Injectable()
export class CatalogService {
  constructor(
    private readonly repo: CatalogRepository,
    private readonly objects: CatalogObjectStore,
    private readonly cleanup: CatalogCleanupService,
  ) {}

  listCategories(input: CategoryListInput) {
    return this.repo.listCategories(input);
  }

  category(id: string) {
    return this.repo.category(id);
  }

  addCategory(value: CreateCategory) {
    const now = new Date();
    return this.repo.createCategory({
      ...value,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    });
  }

  changeCategory(id: string, value: UpdateCategory) {
    return this.repo.updateCategory(id, value);
  }

  removeCategory(id: string) {
    return this.repo.removeCategory(id);
  }

  listProducts(input: ProductListInput) {
    return this.repo.listProducts(input);
  }

  product(id: string) {
    return this.repo.product(id);
  }

  addProduct(input: CreateProduct) {
    const now = new Date();
    return this.repo.createProduct({
      ...input,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    });
  }

  changeProduct(id: string, value: UpdateProduct) {
    return this.repo.updateProduct(id, value);
  }

  async removeProduct(id: string): Promise<void> {
    await this.repo.removeProduct(id);
    this.cleanup.trigger();
  }

  async upload(id: string, raw?: IncomingImage[]) {
    const files = await validateImages(raw);
    if (!this.objects.configured) throw new CatalogError('STORAGE_UNAVAILABLE');
    const product = await this.repo.product(id);
    if (product.images.length + files.length > productImageLimit)
      throw new CatalogError('IMAGE_LIMIT');

    const images = files.map((file): ProductImage => {
      const imageId = randomUUID();
      return {
        id: imageId,
        productId: id,
        objectKey: `products/${id}/${imageId}.${imageExtension[file.contentType]}`,
        contentType: file.contentType,
        sizeBytes: file.buffer.length,
        isPrimary: false,
        createdAt: new Date(),
      };
    });
    const keys = images.map((image) => image.objectKey);
    // Commit cleanup coverage before the first write. A lost response or process exit cannot orphan an untracked key.
    await this.repo.reserveObjects(
      keys,
      new Date(Date.now() + reservationDelayMs),
    );

    return this.repo.modifyImages(id, async (transaction) => {
      const current = await transaction.list();
      if (current.length + files.length > productImageLimit)
        throw new CatalogError('IMAGE_LIMIT');
      // Hold reservations until the metadata commit to exclude the cleanup worker during a delayed upload.
      await transaction.lockReservations(keys);
      for (const [index, image] of images.entries())
        await this.objects.put(image.objectKey, files[index]);
      images[0].isPrimary = current.length === 0;
      await transaction.publish(images);
      await transaction.touch();
    });
  }

  setPrimary(id: string, imageId: string) {
    return this.repo.modifyImages(id, async (transaction) => {
      const target = (await transaction.list()).find(
        (image) => image.id === imageId,
      );
      if (!target) throw new CatalogError('IMAGE_NOT_FOUND');
      await transaction.setPrimary(imageId);
      await transaction.touch();
    });
  }

  async removeImage(id: string, imageId: string) {
    const product = await this.repo.modifyImages(id, async (transaction) => {
      const existing = await transaction.list();
      const target = existing.find((image) => image.id === imageId);
      if (!target) throw new CatalogError('IMAGE_NOT_FOUND');
      await transaction.remove(target);
      const next = existing.find((image) => image.id !== imageId);
      if (target.isPrimary && next) await transaction.setPrimary(next.id);
      await transaction.touch();
    });
    this.cleanup.trigger();
    return product;
  }

  async imageContent(id: string, imageId: string) {
    const image = await this.repo.image(id, imageId);
    return { image, stream: await this.objects.stream(image.objectKey) };
  }
}
