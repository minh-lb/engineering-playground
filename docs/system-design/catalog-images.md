# Lưu và hiển thị ảnh sản phẩm

Xem thêm [thiết kế dữ liệu danh mục và sản phẩm](../db-design/catalog.md).

## Kiến trúc

```mermaid
flowchart LR
    Browser["Trình duyệt"] -->|"API cùng origin và cookie phiên"| Next["Next.js"]
    Next --> Nest["NestJS"]
    Nest -->|"Danh mục, sản phẩm, metadata ảnh"| PG["PostgreSQL"]
    Nest -->|"PutObject, GetObject, DeleteObject"| S3["S3 / LocalStack local"]
```

Backend giữ cấu hình và quyền với bucket. Mọi thao tác catalog và đọc ảnh đi qua phiên ứng dụng. Không có bucket public, URL S3 cố định, presigned URL hay AWS credentials trong frontend. Cách này cho phép kiểm tra quyền của phiên trên cả upload lẫn tải ảnh và giữ địa chỉ S3 nội bộ; đổi lại NestJS phải chuyển tiếp byte ảnh.

## Upload

```mermaid
sequenceDiagram
    actor B as Trình duyệt
    participant N as NestJS qua Next.js
    participant P as PostgreSQL
    participant S as S3
    B->>N: POST /api/catalog/products/{id}/images, multipart images
    N->>N: Kiểm tra phiên, origin, dung lượng và giải mã ảnh
    N->>P: Giữ chỗ object key trong hàng đợi cleanup
    N->>P: Khóa sản phẩm và các key đã giữ chỗ, kiểm tra giới hạn
    N->>S: Lưu ảnh theo các key đã giữ chỗ
    alt Hoàn thành
        N->>P: Lưu metadata và bỏ lịch cleanup trong cùng giao dịch
        N-->>B: Trả sản phẩm và danh sách ảnh cập nhật
    else Lỗi upload hoặc giao dịch
        N-->>B: Báo lỗi, không công bố metadata mới
        Note over P,S: Lịch cleanup đã ghi vẫn còn để dọn object tạm
    end
```

Chỉ chấp nhận JPEG, PNG và WebP tĩnh. Backend kiểm tra định dạng theo nội dung, đối chiếu MIME đã khai báo và giải mã toàn bộ điểm ảnh để từ chối tệp hỏng trước khi ghi S3. Giới hạn 5 MiB và 16 triệu điểm ảnh mỗi tệp, tối đa 5 ảnh mỗi sản phẩm. Mỗi tiến trình xử lý một lô giải mã tại một thời điểm và chỉ nhận tối đa bốn lô kể cả lô đang giải mã. Backend tạo object key theo mẫu `products/{product_id}/{image_id}.{ext}`, không lấy tên tệp từ người dùng làm key. Upload không ghi đè ảnh cũ. Ảnh đầu tiên là ảnh đại diện nếu sản phẩm chưa có ảnh; khi xóa ảnh đại diện, chọn ảnh còn lại sớm nhất theo thời điểm tạo rồi ID. Để thay ảnh khi đủ 5 ảnh, phải xóa một ảnh trước.

## Hiển thị

```mermaid
sequenceDiagram
    actor B as Trình duyệt
    participant N as NestJS qua Next.js
    participant P as PostgreSQL
    participant S as S3
    B->>N: Lấy danh sách hoặc chi tiết sản phẩm
    N->>P: Đọc sản phẩm và metadata ảnh
    N-->>B: Metadata gồm ID sản phẩm và ID ảnh
    B->>N: GET /api/catalog/products/{id}/images/{imageId}/content
    N->>P: Xác minh ảnh thuộc sản phẩm
    N->>S: Đọc object theo key
    alt Có ảnh
        S-->>N: Byte ảnh
        N-->>B: Nội dung ảnh đúng MIME type
    else Không có ảnh hoặc lưu trữ lỗi
        N-->>B: Phản hồi lỗi, giao diện hiển thị ảnh thay thế
    end
```

Danh sách hiển thị ảnh đại diện; hộp thoại chi tiết hiển thị các ảnh của sản phẩm. Mở hộp thoại bằng biểu tượng con mắt (**Chi tiết**) trong cột **Thao tác** của dòng sản phẩm. Frontend dựng đường dẫn nội dung từ hai ID; không nhận object key hay URL S3. URL của ứng dụng không cấp quyền riêng và không có thời hạn như presigned URL: backend yêu cầu phiên hợp lệ ở lần tải. Backend trả `Cache-Control: private, no-store` cho catalog và nội dung ảnh để trình duyệt hoặc proxy không tái sử dụng bản sao đã tải.

## Hợp đồng API

Các đường dẫn bên dưới có tiền tố `/api/catalog`. Danh sách trả về `{ items, page, pageSize, total }`, trong đó `total` là số dòng thỏa bộ lọc trước khi phân trang. Mặc định trang 1 và 10 dòng, tối đa 50 dòng/trang. Trang vượt phạm vi trả `items: []` nhưng vẫn giữ `total` để client điều chỉnh. PostgreSQL đếm và lấy dữ liệu từ cùng một snapshot; thứ tự mới nhất trước với ID làm khóa phụ. Giá là chuỗi thập phân không âm, tối đa 17 chữ số phần nguyên và 2 phần lẻ; phản hồi có 2 chữ số phần lẻ. Sản phẩm trả thêm `categoryName` và `images`.

| API | Yêu cầu / phản hồi thành công |
| --- | --- |
| `GET /categories` | `page`, `pageSize`, `q` tìm theo tên/mô tả, `usage=WITH_PRODUCTS\|WITHOUT_PRODUCTS`. |
| `GET /categories/{id}` | Chi tiết danh mục. |
| `POST /categories`, `PATCH /categories/{id}` | Nhận tên và mô tả; trả danh mục đã lưu (`POST 201`, `PATCH 200`). |
| `DELETE /categories/{id}` | Xóa danh mục nếu không có sản phẩm tham chiếu (`204`). |
| `GET /products` | `page`, `pageSize`, `q` tìm theo tên/SKU, `categoryId`, `status=ACTIVE\|INACTIVE`. |
| `GET /products/{id}` | Chi tiết sản phẩm. |
| `POST /products`, `PATCH /products/{id}` | Nhận danh mục, tên, SKU, mô tả, chuỗi giá thập phân và trạng thái; trả sản phẩm đã lưu (`POST 201`, `PATCH 200`). |
| `DELETE /products/{id}` | Xóa sản phẩm và ảnh liên quan (`204`). |
| `POST /products/{id}/images` | `multipart/form-data`, trường `images` lặp lại; trả sản phẩm đã cập nhật (`201`). |
| `PATCH /products/{id}/images/{imageId}/primary` | Đặt ảnh đại diện; trả sản phẩm đã cập nhật. |
| `DELETE /products/{id}/images/{imageId}` | Xóa ảnh; trả sản phẩm đã cập nhật. |
| `GET /products/{id}/images/{imageId}/content` | Luồng byte ảnh; `Content-Type` đúng loại đã xác minh, kèm `X-Content-Type-Options: nosniff`. |

Tìm kiếm tối đa 100 ký tự, không phân biệt hoa thường nhưng giữ nguyên dấu. Các bộ lọc được kết hợp với điều kiện AND; `%` và `_` trong từ khóa là ký tự thường. Tham số sai định dạng trả `400 INVALID_INPUT`.

Xem schema yêu cầu, phản hồi và mã lỗi ở [OpenAPI](../../applications/api-docs/openapi.yaml).

## Xử lý lỗi và nhất quán

- `400` cho dữ liệu sai (kể cả danh mục tham chiếu không hợp lệ, tệp ảnh lỗi, ảnh động hoặc vượt giới hạn điểm ảnh); `413` nếu tệp quá lớn. `401` nếu chưa xác thực, `403` nếu origin sai trên thao tác ghi, `404` nếu tài nguyên không tồn tại.
- `409` cho SKU trùng, danh mục còn sản phẩm hoặc tổng số ảnh của một sản phẩm vượt 5. `503` khi database hoặc S3 tạm không khả dụng, hoặc hàng chờ kiểm tra ảnh đầy. Phản hồi JSON có mã lỗi ổn định để frontend không cần đoán theo nội dung thông báo.
- PostgreSQL và S3 không có giao dịch chung. Backend lưu lịch cleanup bền vững **trước** khi gọi S3, với 15 phút chờ. Giao dịch upload giữ khóa trên các lịch này đến khi công bố metadata, nên worker bỏ qua các lịch đang được dùng. Nếu upload hoặc lưu metadata thất bại, ảnh mới không xuất hiện trong sản phẩm; tác vụ đến hạn sẽ dọn các object tạm.
- Xóa ảnh hoặc sản phẩm xóa metadata và đưa key vào hàng đợi trong cùng giao dịch. Link ảnh mất hiệu lực ngay khi commit; object được xóa nền; worker được kích hoạt khi xóa và kiểm tra hàng đợi mỗi 15 giây. Khi S3 lỗi, worker đặt lại lịch, bắt đầu từ 30 giây và tăng dần tối đa 1 giờ. Nếu PostgreSQL rollback, lịch xóa cũng rollback và ảnh vẫn truy cập được.
- Đặt ảnh đại diện chỉ sửa metadata, không tải lại object. Nếu metadata vẫn tồn tại nhưng object biến mất (`404`) hoặc S3 không khả dụng (`503`), frontend dùng ảnh thay thế thay vì lấy trực tiếp từ storage.

## LocalStack local

| Cấu hình | Giá trị mặc định Compose |
| --- | --- |
| Service / endpoint phía backend | `localstack-s3` / `http://localstack-s3:4566` |
| `S3_BUCKET` | `playground-product-images` |
| `S3_REGION` | `us-east-1` |
| `S3_ENDPOINT` | `http://localstack-s3:4566` |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | `test` / `test`, chỉ dùng local. |

Compose dùng LocalStack Community `4.14.0` chỉ để phát triển; không cần token LocalStack hay tài khoản AWS. Bucket được tạo tự động khi service sẵn sàng. Không công bố cổng S3 ra máy host. Bản Community không giữ bucket hoặc ảnh qua lần khởi động lại emulator; bucket trống được tạo lại, còn metadata trong PostgreSQL vẫn tồn tại. Khi đó trang hiển thị ảnh không khả dụng: xóa ảnh cũ trong hộp thoại chi tiết và tải lại. Không dùng phiên bản emulator này hoặc giá trị giả trên môi trường triển khai thật.

## Kiểm chứng local

1. Chạy `docker compose up -d --build --wait` từ `applications/`. Mở `http://localhost:3000/login` và đăng nhập bằng [tài khoản demo](../../README.md#đăng-nhập-thử).
2. Tạo danh mục và sản phẩm. Ở dòng sản phẩm, bấm biểu tượng con mắt (**Chi tiết**), tải ít nhất hai ảnh hợp lệ và xác nhận cả hai hiện trong hộp thoại. Chọn một ảnh đại diện rồi kiểm tra ảnh đó trên danh sách.
3. Đối chiếu object trong bucket với metadata:

   ```sh
   docker compose exec localstack-s3 awslocal s3 ls s3://playground-product-images/products/ --recursive
   docker compose exec db-postgresql psql -U playground -d playground \
     -c 'SELECT product_id, object_key, content_type, size_bytes, is_primary FROM product_images;'
   ```

4. Sao chép URL nội dung ảnh và mở từ cửa sổ chưa đăng nhập: yêu cầu không được phép. Xóa ảnh và tải lại sản phẩm: ảnh biến mất ngay. Chạy lại lệnh liệt kê bucket sau khi tác vụ dọn dẹp chạy để kiểm tra object không còn.
5. Thử tải tệp không phải ảnh và xóa danh mục vẫn có sản phẩm: giao diện báo lỗi, dữ liệu giữ nguyên.

Tham khảo: [S3 object keys](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-keys.html) · [LocalStack initialization hooks](https://docs.localstack.cloud/aws/customization/advanced/initialization-hooks/).
