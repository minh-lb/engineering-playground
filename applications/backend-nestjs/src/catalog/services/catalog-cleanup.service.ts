import { Injectable, Logger } from '@nestjs/common';
import type {
  BeforeApplicationShutdown,
  OnApplicationBootstrap,
} from '@nestjs/common';
import { CatalogRepository } from '../repositories/catalog.repository.js';
import { CatalogObjectStore } from './catalog-object-store.service.js';

@Injectable()
export class CatalogCleanupService
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private running?: Promise<void>;
  private timer?: ReturnType<typeof setInterval>;
  private stopping = false;
  private readonly logger = new Logger(CatalogCleanupService.name);

  constructor(
    private readonly repo: CatalogRepository,
    private readonly store: CatalogObjectStore,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.store.configured || !process.env.PGHOST) return;
    this.timer = setInterval(() => this.trigger(), 15_000);
    this.timer.unref();
    this.trigger();
  }

  trigger(): void {
    if (this.running || this.stopping || !this.store.configured) return;
    this.running = this.drain()
      .catch(() =>
        this.logger.warn('Catalog object cleanup temporarily unavailable'),
      )
      .finally(() => {
        this.running = undefined;
      });
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.stopping = true;
    clearInterval(this.timer);
    await this.running;
  }

  private async drain(): Promise<void> {
    for (let count = 0; count < 20 && !this.stopping; count++) {
      if (!(await this.repo.cleanupNext((key) => this.store.remove(key))))
        return;
    }
  }
}
