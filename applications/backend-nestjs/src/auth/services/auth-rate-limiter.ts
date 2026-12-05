import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const windowMs = 60_000;
const maxKeys = 10_000;

@Injectable()
export class AuthRateLimiter {
  private readonly buckets = new Map<
    string,
    { count: number; expiresAt: number }
  >();
  private nextSweep = 0;

  check(key: string, limit: number): void {
    const now = Date.now();
    if (now >= this.nextSweep) {
      for (const [id, bucket] of this.buckets) {
        if (bucket.expiresAt <= now) this.buckets.delete(id);
      }
      this.nextSweep = now + windowMs;
    }
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.expiresAt <= now) {
      if (!bucket && this.buckets.size >= maxKeys) this.reject();
      bucket = { count: 0, expiresAt: now + windowMs };
      this.buckets.set(key, bucket);
    }
    if (bucket.count >= limit) this.reject();
    bucket.count++;
  }

  private reject(): never {
    throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
  }
}
