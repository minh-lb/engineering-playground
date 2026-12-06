import type {
  Category,
  Product,
  ProductImage,
} from '../entities/catalog-records.js';

export type CreateCategory = Pick<Category, 'name' | 'description'>;
export type UpdateCategory = Partial<CreateCategory>;
export type CreateProduct = Pick<
  Product,
  'categoryId' | 'name' | 'sku' | 'description' | 'price' | 'status'
>;
export type UpdateProduct = Partial<CreateProduct>;
export type ImageView = Omit<ProductImage, 'objectKey' | 'productId'>;
export type ProductView = Product & {
  categoryName: string;
  images: ImageView[];
};

export type CatalogPageInput = {
  page: number;
  pageSize: number;
  q?: string;
};

export type CategoryListInput = CatalogPageInput & {
  usage?: 'WITH_PRODUCTS' | 'WITHOUT_PRODUCTS';
};

export type ProductListInput = CatalogPageInput & {
  categoryId?: Product['categoryId'];
  status?: Product['status'];
};

export type CatalogPage<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
};
