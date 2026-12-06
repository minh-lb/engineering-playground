export type ProductStatus = 'ACTIVE' | 'INACTIVE';
export type ImageContentType = 'image/png' | 'image/jpeg' | 'image/webp';

export interface Category {
  id: string;
  name: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Product {
  id: string;
  categoryId: string;
  name: string;
  sku: string;
  description: string;
  price: string;
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductImage {
  id: string;
  productId: string;
  objectKey: string;
  contentType: ImageContentType;
  sizeBytes: number;
  isPrimary: boolean;
  createdAt: Date;
}

export interface ObjectCleanup {
  objectKey: string;
  availableAt: Date;
  attempts: number;
}
