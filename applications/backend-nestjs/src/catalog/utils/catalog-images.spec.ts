import type { IncomingImage } from './catalog-images.js';
import { describe, expect, it } from 'vitest';
import { imageMaxBytes, validateImages } from './catalog-images.js';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRzQAAAAASUVORK5CYII=',
  'base64',
);
const file = (mimetype: string, buffer = png) =>
  ({ mimetype, buffer }) as IncomingImage;

describe('catalog image validation', () => {
  it('accepts a PNG whose signature and content type match', async () => {
    await expect(validateImages([file('image/png')])).resolves.toEqual([
      { contentType: 'image/png', buffer: png },
    ]);
  });

  it('rejects a mismatched type, oversize input, and an empty batch', async () => {
    await expect(validateImages([file('image/jpeg')])).rejects.toMatchObject({
      code: 'INVALID_IMAGES',
    });
    await expect(
      validateImages([file('image/png', Buffer.alloc(imageMaxBytes + 1))]),
    ).rejects.toMatchObject({ code: 'IMAGE_TOO_LARGE' });
    await expect(validateImages([])).rejects.toMatchObject({
      code: 'INVALID_IMAGES',
    });
  });
});
