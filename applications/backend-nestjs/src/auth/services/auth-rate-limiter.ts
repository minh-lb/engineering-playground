import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

const windowMs = 60_000;
const maxKeys = 10_000;

type Limit = readonly [key: string, max: number];
type Bucket = { count: number; expiresAt: number };

@Injectable()
export class AuthRateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private nextSweep = 0;

  check(...limits: Limit[]): void {
    const now = Date.now();
    if (now >= this.nextSweep) {
      for (const [id, bucket] of this.buckets) {
        if (bucket.expiresAt <= now) this.buckets.delete(id);
      }
      this.nextSweep = now + windowMs;
    }
    const admitted = new Map<string, Bucket>();
    let size = this.buckets.size;
    for (const [key, max] of limits) {
      const stored = this.buckets.get(key);
      const bucket =
        admitted.get(key) ??
        (stored && stored.expiresAt > now
          ? stored
          : { count: 0, expiresAt: now + windowMs });
      if (!stored && !admitted.has(key) && ++size > maxKeys) this.reject();
      if (bucket.count >= max) this.reject();
      admitted.set(key, { ...bucket, count: bucket.count + 1 });
    }
    // Commit all counters only if the request passes every applicable limit.
    for (const [key, bucket] of admitted) this.buckets.set(key, bucket);
  }

  private reject(): never {
    throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
  }
}
