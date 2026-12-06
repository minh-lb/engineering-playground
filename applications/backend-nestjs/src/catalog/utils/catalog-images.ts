import { fileTypeFromBuffer } from 'file-type';
import type { ImageContentType } from '../entities/catalog-records.js';
import { CatalogError } from './catalog-error.js';

export const imageMaxBytes = 5 * 1024 * 1024;
export const productImageLimit = 5;
export const imageExtension = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
} as const;

export interface IncomingImage {
  mimetype: string;
  buffer: Buffer;
}

export interface UploadedImage {
  contentType: ImageContentType;
  buffer: Buffer;
}

export async function validateImages(
  files?: IncomingImage[],
): Promise<UploadedImage[]> {
  if (!files?.length) throw new CatalogError('INVALID_IMAGES');
  if (files.length > productImageLimit) throw new CatalogError('IMAGE_LIMIT');
  return Promise.all(
    files.map(async ({ buffer, mimetype }) => {
      if (buffer.length > imageMaxBytes)
        throw new CatalogError('IMAGE_TOO_LARGE');
      const format = await fileTypeFromBuffer(buffer).catch(() => undefined);
      if (!format || format.mime !== mimetype || !isImageType(format.mime)) {
        throw new CatalogError('INVALID_IMAGES');
      }
      return { contentType: format.mime, buffer };
    }),
  );
}

function isImageType(contentType: string): contentType is ImageContentType {
  return Object.hasOwn(imageExtension, contentType);
}
