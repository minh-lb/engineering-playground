import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Injectable } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { Readable } from 'node:stream';
import type { UploadedImage } from '../utils/catalog-images.js';
import { CatalogError } from '../utils/catalog-error.js';

const timeoutMs = 10_000;

@Injectable()
export class CatalogObjectStore implements OnApplicationShutdown {
  private client?: S3Client;

  get configured(): boolean {
    return Boolean(process.env.S3_BUCKET);
  }

  private location(key: string) {
    const bucket = process.env.S3_BUCKET;
    if (!bucket) throw new CatalogError('STORAGE_UNAVAILABLE');
    return { Bucket: bucket, Key: key };
  }

  private api(): S3Client {
    const { S3_REGION, S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } =
      process.env;
    if (Boolean(S3_ACCESS_KEY_ID) !== Boolean(S3_SECRET_ACCESS_KEY))
      throw new CatalogError('STORAGE_UNAVAILABLE');
    this.client ??= new S3Client({
      region: S3_REGION ?? 'us-east-1',
      ...(S3_ENDPOINT ? { endpoint: S3_ENDPOINT, forcePathStyle: true } : {}),
      ...(S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY
        ? {
            credentials: {
              accessKeyId: S3_ACCESS_KEY_ID,
              secretAccessKey: S3_SECRET_ACCESS_KEY,
            },
          }
        : {}),
      maxAttempts: 2,
    });
    return this.client;
  }

  async put(key: string, file: UploadedImage): Promise<void> {
    try {
      await this.api().send(
        new PutObjectCommand({
          ...this.location(key),
          Body: file.buffer,
          ContentLength: file.buffer.length,
          ContentType: file.contentType,
        }),
        { abortSignal: AbortSignal.timeout(timeoutMs) },
      );
    } catch {
      throw new CatalogError('STORAGE_UNAVAILABLE');
    }
  }

  async stream(key: string): Promise<Readable> {
    try {
      const result = await this.api().send(
        new GetObjectCommand(this.location(key)),
        { abortSignal: AbortSignal.timeout(timeoutMs) },
      );
      if (!(result.Body instanceof Readable))
        throw new Error('Invalid S3 body');
      return result.Body;
    } catch (error) {
      if (
        error instanceof Error &&
        (error.name === 'NoSuchKey' || error.name === 'NotFound')
      )
        throw new CatalogError('IMAGE_NOT_FOUND');
      throw new CatalogError('STORAGE_UNAVAILABLE');
    }
  }

  async remove(key: string): Promise<void> {
    await this.api().send(new DeleteObjectCommand(this.location(key)), {
      abortSignal: AbortSignal.timeout(timeoutMs),
    });
  }

  onApplicationShutdown(): void {
    this.client?.destroy();
  }
}
