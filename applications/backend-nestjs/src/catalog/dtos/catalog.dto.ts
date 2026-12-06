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
