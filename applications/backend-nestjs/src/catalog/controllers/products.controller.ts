import type { IncomingImage } from '../utils/catalog-images.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFiles,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  AuditCatalog,
  AuditInterceptor,
} from '../../audit/audit-interceptor.js';
import { CatalogErrorFilter } from '../filters/catalog-error.filter.js';
import { CatalogAccessGuard } from '../guards/catalog-access.guard.js';
import { CatalogService } from '../services/catalog.service.js';
import { imageMaxBytes, productImageLimit } from '../utils/catalog-images.js';
import {
  productListInput,
  createProductInput,
  updateProductInput,
  uuid,
} from '../utils/catalog-input.js';

@Controller('api/catalog/products')
@UseGuards(CatalogAccessGuard)
@UseFilters(CatalogErrorFilter)
@UseInterceptors(AuditInterceptor)
export class ProductsController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(@Query() query: unknown) {
    return this.catalog.listProducts(productListInput(query));
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.catalog.product(uuid(id));
  }

  @AuditCatalog('CREATE', 'PRODUCT')
  @Post()
  create(@Body() body: unknown) {
    return this.catalog.addProduct(createProductInput(body));
  }

  @AuditCatalog('UPDATE', 'PRODUCT')
  @Patch(':id')
  update(@Param('id') id: string, @Body() body: unknown) {
    return this.catalog.changeProduct(uuid(id), updateProductInput(body));
  }

  @AuditCatalog('DELETE', 'PRODUCT')
  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id') id: string): Promise<void> {
    await this.catalog.removeProduct(uuid(id));
  }

  @AuditCatalog('CREATE', 'PRODUCT_IMAGE')
  @Post(':id/images')
  @UseInterceptors(
    FilesInterceptor('images', productImageLimit, {
      limits: {
        fileSize: imageMaxBytes + 1,
        files: productImageLimit,
        fields: 0,
        parts: productImageLimit + 1,
      },
    }),
  )
  upload(@Param('id') id: string, @UploadedFiles() files?: IncomingImage[]) {
    return this.catalog.upload(uuid(id), files);
  }

  @AuditCatalog('UPDATE', 'PRODUCT_IMAGE')
  @Patch(':id/images/:imageId/primary')
  primary(@Param('id') id: string, @Param('imageId') imageId: string) {
    return this.catalog.setPrimary(uuid(id), uuid(imageId));
  }

  @AuditCatalog('DELETE', 'PRODUCT_IMAGE')
  @Delete(':id/images/:imageId')
  removeImage(@Param('id') id: string, @Param('imageId') imageId: string) {
    return this.catalog.removeImage(uuid(id), uuid(imageId));
  }

  @Get(':id/images/:imageId/content')
  @Header('X-Content-Type-Options', 'nosniff')
  async content(
    @Param('id') id: string,
    @Param('imageId') imageId: string,
  ): Promise<StreamableFile> {
    const { image, stream } = await this.catalog.imageContent(
      uuid(id),
      uuid(imageId),
    );
    return new StreamableFile(stream, {
      type: image.contentType,
      length: image.sizeBytes,
    });
  }
}
