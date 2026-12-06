# Cơ sở dữ liệu danh mục và sản phẩm

[← Tổng quan cơ sở dữ liệu](../db-design.md)

PostgreSQL là nguồn chính cho sản phẩm, danh mục và metadata ảnh. Nội dung ảnh được lưu riêng tại S3.

```mermaid
erDiagram
    CATEGORIES ||--o{ PRODUCTS : "phân loại"
    PRODUCTS ||--o{ PRODUCT_IMAGES : "có ảnh"
    CATEGORIES {
        uuid id PK
        varchar(255) name
        text description
        timestamptz created_at
        timestamptz updated_at
    }
    PRODUCTS {
        uuid id PK
        uuid category_id FK
        varchar(255) name
        varchar(100) sku UK
        text description
        numeric(19,2) price
        varchar(20) status
        timestamptz created_at
        timestamptz updated_at
    }
    PRODUCT_IMAGES {
        uuid id PK
        uuid product_id FK
        varchar(1024) object_key UK
        varchar(100) content_type
        bigint size_bytes
        boolean is_primary
        timestamptz created_at
    }
    CATALOG_OBJECT_CLEANUP {
        varchar(1024) object_key PK
        timestamptz available_at
        integer attempts
    }
```

`catalog_object_cleanup` là hàng đợi xóa object bền vững. Bảng cố ý không có khóa ngoại sang ảnh: lịch xóa phải tồn tại sau khi metadata bị xóa và cả khi upload chưa tạo được metadata.

## Data dictionary

| Bảng | Cột | Kiểu | Ý nghĩa |
| --- | --- | --- | --- |
| `categories` | `id` | `uuid` | Khóa chính của danh mục. |
| | `name` | `varchar(255)` | Tên hiển thị, không được để trống. |
| | `description` | `text` | Mô tả; mặc định chuỗi rỗng. |
| | `created_at`, `updated_at` | `timestamptz` | Mốc tạo và cập nhật gần nhất. |
| `products` | `id` | `uuid` | Khóa chính của sản phẩm. |
| | `category_id` | `uuid` | Khóa ngoại bắt buộc tới `categories.id`. |
| | `name` | `varchar(255)` | Tên hiển thị của sản phẩm, không được để trống. |
| | `sku` | `varchar(100)` | Mã duy nhất; backend cắt khoảng trắng đầu/cuối và đổi thành chữ hoa. Chấp nhận chữ ASCII, số, dấu chấm, gạch dưới hoặc gạch nối; ký tự đầu là chữ hoặc số. |
| | `description` | `text` | Mô tả; mặc định chuỗi rỗng. |
| | `price` | `numeric(19,2)` | Số thập phân chính xác, không âm; API dùng chuỗi để không mất độ chính xác. |
| | `status` | `varchar(20)` | `ACTIVE` (mặc định) hoặc `INACTIVE`. |
| | `created_at`, `updated_at` | `timestamptz` | Mốc tạo và cập nhật gần nhất. |
| `product_images` | `id` | `uuid` | Khóa chính của ảnh. |
| | `product_id` | `uuid` | Khóa ngoại bắt buộc tới `products.id`. |
| | `object_key` | `varchar(1024)` | Định danh object trong bucket; không phải URL. |
| | `content_type` | `varchar(100)` | MIME type đã kiểm tra trước khi lưu: JPEG, PNG hoặc WebP. |
| | `size_bytes` | `bigint` | Từ 1 đến 5.242.880 byte. |
| | `is_primary` | `boolean` | Cờ ảnh đại diện, mặc định `false`. |
| | `created_at` | `timestamptz` | Mốc tải ảnh. |
| `catalog_object_cleanup` | `object_key` | `varchar(1024)` | Khóa chính; object cần dọn hoặc object upload đang được giữ chỗ. |
| | `available_at` | `timestamptz` | Thời điểm tác vụ đủ điều kiện thực hiện. |
| | `attempts` | `integer` | Số lần thử, mặc định 0 và không âm. |

## Ràng buộc, index và xóa

- Khóa chính và unique tạo index cho các định danh, SKU và object key. Index `products(category_id)` hỗ trợ lọc theo danh mục; `product_images(product_id, created_at, id)` hỗ trợ đọc ảnh theo thứ tự ổn định. Index trên `catalog_object_cleanup(available_at)` hỗ trợ lấy tác vụ đến hạn.
- Index unique một phần theo `product_id` khi `is_primary` đúng bảo đảm tối đa một ảnh đại diện ở mức cơ sở dữ liệu.
- Khóa ngoại từ sản phẩm dùng `ON DELETE RESTRICT`: không được xóa danh mục đang được tham chiếu. Khóa ngoại từ ảnh dùng `ON DELETE CASCADE`: xóa sản phẩm loại bỏ metadata ảnh liên quan. Backend ghi việc xóa object vào hàng đợi trong cùng giao dịch; xem [thiết kế lưu trữ ảnh](../system-design/catalog-images.md#xử-lý-lỗi-và-nhất-quán).
- Backend giới hạn 5 ảnh mỗi sản phẩm và khóa sản phẩm khi kiểm tra số lượng để không vượt giới hạn khi upload đồng thời.
- TypeORM chạy [migration catalog](../../applications/backend-nestjs/src/database/migrations/1796480000002-catalog.ts) khi backend khởi động. Khi rollback, migration xóa bảng theo thứ tự hàng đợi, metadata ảnh, sản phẩm, danh mục; không dùng rollback để dọn object S3. PostgreSQL dùng `timestamptz` để các mốc thời gian không phụ thuộc múi giờ máy chạy; các bảng nghiệp vụ giữ các kiểu dữ liệu và độ dài quy định trong issue.

Tham khảo PostgreSQL: [kiểu số chính xác](https://www.postgresql.org/docs/18/datatype-numeric.html) · [ràng buộc](https://www.postgresql.org/docs/18/ddl-constraints.html) · [index một phần](https://www.postgresql.org/docs/18/indexes-partial.html).
