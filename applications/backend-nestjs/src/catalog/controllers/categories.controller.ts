import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  AuditCatalog,
  AuditInterceptor,
} from '../../audit/audit-interceptor.js';
import { CatalogErrorFilter } from '../filters/catalog-error.filter.js';
import { CatalogAccessGuard } from '../guards/catalog-access.guard.js';
import { CatalogService } from '../services/catalog.service.js';
import {
  categoryListInput,
  createCategoryInput,
  updateCategoryInput,
  uuid,
} from '../utils/catalog-input.js';

@Controller('api/catalog/categories')
@UseGuards(CatalogAccessGuard)
@UseFilters(CatalogErrorFilter)
@UseInterceptors(AuditInterceptor)
export class CategoriesController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(@Query() query: unknown) {
    return this.catalog.listCategories(categoryListInput(query));
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.catalog.category(uuid(id));
  }

  @AuditCatalog('CREATE', 'CATEGORY')
  @Post()
  create(@Body() body: unknown) {
    return this.catalog.addCategory(createCategoryInput(body));
  }

  @AuditCatalog('UPDATE', 'CATEGORY')
  @Patch(':id')
  update(@Param('id') id: string, @Body() body: unknown) {
    return this.catalog.changeCategory(uuid(id), updateCategoryInput(body));
  }

  @AuditCatalog('DELETE', 'CATEGORY')
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id') id: string): Promise<void> {
    await this.catalog.removeCategory(uuid(id));
  }
}
