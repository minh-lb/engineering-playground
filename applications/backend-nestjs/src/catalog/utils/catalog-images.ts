import sharp from 'sharp';
import type { ImageContentType } from '../entities/catalog-records.js';
import { CatalogError } from './catalog-error.js';

export const imageMaxBytes = 5 * 1024 * 1024;
export const imageMaxPixels = 16_000_000;
export const productImageLimit = 5;
export const imageExtension = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
} as const;
const acceptedFormats = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
} as const;

// Decoding produces up to one 4-byte-per-pixel raster at a time in this process.
// Disable the libvips operation cache and limit further work before it queues.
sharp.cache(false);
sharp.concurrency(1);
const maxAdmittedBatches = 4;
let admittedBatches = 0;
let decodeTurn = Promise.resolve();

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
  for (const { buffer, mimetype } of files) {
    if (buffer.length > imageMaxBytes)
      throw new CatalogError('IMAGE_TOO_LARGE');
    if (!buffer.length || !Object.hasOwn(imageExtension, mimetype))
      throw new CatalogError('INVALID_IMAGES');
  }

  if (admittedBatches >= maxAdmittedBatches)
    throw new CatalogError('IMAGE_VALIDATION_BUSY');
  admittedBatches++;
  const previous = decodeTurn;
  let release!: () => void;
  decodeTurn = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;

  try {
    const validated: UploadedImage[] = [];
    for (const file of files) validated.push(await decodeImage(file));
    return validated;
  } finally {
    admittedBatches--;
    release();
  }
}

async function decodeImage({
  buffer,
  mimetype,
}: IncomingImage): Promise<UploadedImage> {
  try {
    const image = sharp(buffer, {
      failOn: 'warning',
      limitInputPixels: imageMaxPixels,
    });
    const { format, width, height, pages } = await image.metadata();
    const contentType =
      format && Object.hasOwn(acceptedFormats, format)
        ? acceptedFormats[format as keyof typeof acceptedFormats]
        : undefined;
    if (
      !contentType ||
      contentType !== mimetype ||
      !width ||
      !height ||
      width * height > imageMaxPixels ||
      (pages !== undefined && pages !== 1) ||
      (contentType === 'image/png' && hasPngAnimation(buffer))
    ) {
      throw new CatalogError('INVALID_IMAGES');
    }
    // Header parsing alone accepts truncated PNGs/JPEGs. Materialize every pixel
    // and reject any decoder warning or error before letting S3 see the bytes.
    await image.toColourspace('srgb').raw({ depth: 'uchar' }).toBuffer();
    return { contentType, buffer };
  } catch {
    throw new CatalogError('INVALID_IMAGES');
  }
}

function hasPngAnimation(buffer: Buffer): boolean {
  // libvips PNG metadata may only describe APNG's default image.
  // Scan bounded PNG chunk headers to reject hidden animation frames.
  for (let offset = 8; offset + 12 <= buffer.length;) {
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    if (type === 'acTL' || type === 'fcTL' || type === 'fdAT') return true;
    if (type === 'IEND') return false;
    offset += buffer.readUInt32BE(offset) + 12;
  }
  return false;
}
