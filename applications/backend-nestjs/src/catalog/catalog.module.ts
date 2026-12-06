import { AuditWriterModule } from '../audit/audit-writer.module.js';
import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { CategoriesController } from './controllers/categories.controller.js';
import { ProductsController } from './controllers/products.controller.js';
import { CatalogErrorFilter } from './filters/catalog-error.filter.js';
import { CatalogAccessGuard } from './guards/catalog-access.guard.js';
import { CatalogRepository } from './repositories/catalog.repository.js';
import { CatalogCleanupService } from './services/catalog-cleanup.service.js';
import { CatalogObjectStore } from './services/catalog-object-store.service.js';
import { CatalogService } from './services/catalog.service.js';

@Module({
  imports: [AuditWriterModule, AuthModule, DatabaseModule],
  controllers: [CategoriesController, ProductsController],
  providers: [
    CatalogAccessGuard,
    CatalogErrorFilter,
    CatalogRepository,
    CatalogService,
    CatalogObjectStore,
    CatalogCleanupService,
  ],
})
export class CatalogModule {}
