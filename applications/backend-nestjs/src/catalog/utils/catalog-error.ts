import { HttpException } from '@nestjs/common';

export const catalogErrors = {
  INVALID_INPUT: [400, 'Dữ liệu không hợp lệ.', 'Invalid input.'],
  INVALID_CATEGORY: [
    400,
    'Danh mục đã chọn không tồn tại.',
    'The selected category does not exist.',
  ],
  INVALID_IMAGES: [
    400,
    'Chỉ chấp nhận ảnh tĩnh PNG, JPEG hoặc WebP hợp lệ, tối đa 16 megapixel.',
    'Only valid static PNG, JPEG, or WebP images up to 16 megapixels are accepted.',
  ],
  INVALID_ORIGIN: [
    403,
    'Nguồn yêu cầu không hợp lệ.',
    'Invalid request origin.',
  ],
  UNAUTHENTICATED: [401, 'Vui lòng đăng nhập lại.', 'Please sign in again.'],
  CATEGORY_NOT_FOUND: [404, 'Không tìm thấy danh mục.', 'Category not found.'],
  PRODUCT_NOT_FOUND: [404, 'Không tìm thấy sản phẩm.', 'Product not found.'],
  IMAGE_NOT_FOUND: [404, 'Không tìm thấy ảnh.', 'Image not found.'],
  DUPLICATE_SKU: [409, 'SKU đã tồn tại.', 'SKU already exists.'],
  CATEGORY_IN_USE: [
    409,
    'Không thể xóa danh mục đang có sản phẩm.',
    'Cannot delete a category with products.',
  ],
  IMAGE_LIMIT: [
    409,
    'Một sản phẩm chỉ có thể có tối đa 5 ảnh.',
    'A product can have no more than 5 images.',
  ],
  IMAGE_TOO_LARGE: [
    413,
    'Mỗi ảnh chỉ được tối đa 5 MiB.',
    'Each image must be no larger than 5 MiB.',
  ],
  IMAGE_VALIDATION_BUSY: [
    503,
    'Đang có quá nhiều ảnh cần kiểm tra. Vui lòng thử lại.',
    'Image validation is busy. Please try again.',
  ],
  STORAGE_UNAVAILABLE: [
    503,
    'Không thể truy cập kho ảnh lúc này. Vui lòng thử lại.',
    'Image storage is unavailable. Please try again.',
  ],
  DATABASE_UNAVAILABLE: [
    503,
    'Không thể truy cập dữ liệu lúc này. Vui lòng thử lại.',
    'The database is unavailable. Please try again.',
  ],
} as const;

export class CatalogError extends HttpException {
  constructor(readonly code: keyof typeof catalogErrors) {
    const [status, , message] = catalogErrors[code];
    super(message, status);
  }
}
