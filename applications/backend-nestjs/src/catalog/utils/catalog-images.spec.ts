import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import type { IncomingImage } from './catalog-images.js';
import { imageMaxBytes, validateImages } from './catalog-images.js';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWM4YywIAALfARGkjl9xAAAAAElFTkSuQmCC',
  'base64',
);
const malformedPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRzQAAAAASUVORK5CYII=',
  'base64',
);
const file = (mimetype: string, buffer = png): IncomingImage => ({
  mimetype,
  buffer,
});

describe('catalog image validation', () => {
  it('fully decodes each accepted static raster and returns exact original bytes', async () => {
    const jpeg = await sharp(png).jpeg().toBuffer();
    const webp = await sharp(png).webp().toBuffer();
    const files = [
      file('image/png'),
      file('image/jpeg', jpeg),
      file('image/webp', webp),
    ];
    await expect(validateImages(files)).resolves.toEqual(
      files.map(({ mimetype, buffer }) => ({ contentType: mimetype, buffer })),
    );
  });

  it('rejects a recognized PNG whose pixel stream is malformed', async () => {
    await expect(sharp(malformedPng).metadata()).resolves.toMatchObject({
      format: 'png',
      width: 1,
      height: 1,
    });
    await expect(
      validateImages([file('image/png', malformedPng)]),
    ).rejects.toMatchObject({ code: 'INVALID_IMAGES' });
  });

  it('rejects a truncated PNG even though metadata is readable', async () => {
    const truncatedPng = png.subarray(0, png.length - 14);
    await expect(sharp(truncatedPng).metadata()).resolves.toMatchObject({
      format: 'png',
      width: 1,
      height: 1,
    });
    await expect(
      validateImages([file('image/png', truncatedPng)]),
    ).rejects.toMatchObject({ code: 'INVALID_IMAGES' });
  });

  it('rejects a compressed raster with more than 16 megapixels before full decode', async () => {
    const oversizedRaster = await sharp({
      create: { width: 4001, height: 4000, channels: 3, background: '#fff' },
    })
      .png()
      .toBuffer();
    expect(oversizedRaster.length).toBeLessThan(imageMaxBytes);
    await expect(
      validateImages([file('image/png', oversizedRaster)]),
    ).rejects.toMatchObject({ code: 'INVALID_IMAGES' });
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

  it('bounds simultaneous batches and releases the slot after validation fails', async () => {
    const batches = [
      validateImages([file('image/png', malformedPng)]),
      ...Array.from({ length: 3 }, () => validateImages([file('image/png')])),
    ];
    const finished = Promise.allSettled(batches);
    await expect(validateImages([file('image/png')])).rejects.toMatchObject({
      code: 'IMAGE_VALIDATION_BUSY',
    });
    expect((await finished).map(({ status }) => status)).toEqual([
      'rejected',
      'fulfilled',
      'fulfilled',
      'fulfilled',
    ]);
    await expect(validateImages([file('image/png')])).resolves.toHaveLength(1);
  });
});
