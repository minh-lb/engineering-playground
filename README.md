# engineering-playground

## Chạy local với Docker Compose

```sh
cd applications
docker compose up -d --build --wait
```

| Service | Địa chỉ mặc định |
| --- | --- |
| Frontend Next.js | http://localhost:3000/login |
| Backend NestJS | http://localhost:8080 (`GET /` trả lời chào theo ngôn ngữ) |
| ReDoc | http://localhost:8081 |
| Swagger UI | http://localhost:8082 |
| Keycloak (dev) | http://keycloak.localhost:8083 |
| PostgreSQL | `db-postgresql:5432` trên mạng Compose, không mở cổng ra host |
| LocalStack S3 | `localstack-s3:4566` trên mạng Compose, không mở cổng ra host |

Frontend và backend chạy ở chế độ phát triển, chỉ công bố cổng lên loopback của máy host. Sửa `frontend-nextjs/src/`, `frontend-nextjs/public/` hoặc `backend-nestjs/src/` không cần build lại image. Khi sửa dependency, cấu hình hoặc các file không được mount, chạy lại `docker compose up -d --build --wait`.

Xem log: `docker compose logs -f frontend-nextjs backend-nestjs`. Dừng các service: `docker compose down`.

ReDoc và Swagger UI liệt kê các API xác thực, danh mục, sản phẩm, ảnh, nhật ký hoạt động và chat thực tế của ứng dụng.

### Giới hạn tài nguyên local

| Service | CPU tối đa | RAM tối đa |
| --- | ---: | ---: |
| `frontend-nextjs` | 1 | 2 GiB |
| `backend-nestjs` | 1 | 768 MiB |
| `db-postgresql` | 1 | 512 MiB |
| `api-docs` | 0,25 | 64 MiB |
| `swagger-ui` | 0,25 | 128 MiB |
| `keycloak` | 1 | 1.280 MiB |
| `localstack-s3` | 1 | 768 MiB |

Đây là mức trần cho từng container dev, không phải mức dành riêng. Mỗi service mặc định giới hạn tối đa 1 CPU để Docker daemon có 1 CPU vẫn tạo được container; khi chạy cùng lúc, các service chia sẻ CPU đó. Kiểm tra mức dùng thực tế với `docker stats`; nếu frontend bị dừng vì hết RAM khi biên dịch, tăng `mem_limit` của riêng service đó.

### PostgreSQL

NestJS kết nối tới database `playground` qua mạng Compose. Kiểm tra kết nối bằng:

```sh
curl --fail http://localhost:8080/health/db
docker compose exec db-postgresql psql -U playground -d playground
```

`/health/db` chạy một truy vấn SQL: trả `{"status":"ok"}` khi truy vấn thành công, hoặc HTTP 503 khi database chưa sẵn sàng. Dữ liệu lưu trong volume `postgres-data`; `docker compose down` không xóa dữ liệu. **`docker compose down -v` sẽ xóa volume và dữ liệu.**

Mật khẩu mặc định chỉ dành cho local dev. Có thể đặt biến `POSTGRES_PASSWORD` trước lần khởi tạo đầu tiên; đổi biến sau khi volume đã có dữ liệu không đổi mật khẩu role trong PostgreSQL.

### Kiểm tra pull request

GitHub Actions chạy 3 job song song: **Frontend verification** (lint, typecheck, build), **Backend verification** (lint, unit test, E2E, build) và **Docker Compose verification** (khởi động cả 7 service, kiểm thử đăng nhập, quản lý sản phẩm, Audit Log và chat trong Chromium, xác minh lưu/xóa ảnh trên LocalStack S3, kết nối PostgreSQL và giới hạn tài nguyên). Khi Compose thất bại, job in trạng thái và log service để dễ tìm lỗi.

Để chạy Playwright tại máy, khởi động Compose trước rồi chạy từ thư mục gốc:

```sh
cd tests
npm ci
npx playwright install chromium
npm test
```

Cấu hình chung ở `tests/playwright.config.ts`; các kịch bản được nhóm theo tính năng trong các file `*.spec.ts`. Xem [các bước và kết quả mong đợi](tests/auth-browser/README.md) mà không cần đọc mã test.

### Đăng nhập thử

Mở `http://localhost:3000/login` (không đổi `localhost` thành `127.0.0.1`). Keycloak chuyển về `http://localhost:3000/api/auth/sso/callback`.

| Cách đăng nhập | Email mẫu | Mật khẩu mẫu |
| --- | --- | --- |
| Email + mật khẩu | `local@playground.local` | `Playground-local-2026!` |
| Nút Keycloak | `sso@playground.local` | `Playground-sso-2026!` |

Đây là tài khoản demo, không dùng trên môi trường công khai. Keycloak chạy ở chế độ phát triển, chỉ mở cổng loopback và lưu trạng thái ở volume `keycloak-data`. Lần đăng nhập SSO thành công đầu tiên tạo hồ sơ trong bảng `users` của PostgreSQL: email đã xác minh, tên hiển thị và định danh Keycloak (`issuer` + `subject`). Ứng dụng không lưu mật khẩu Keycloak; lần đăng nhập sau dùng lại đúng hồ sơ, không gộp với tài khoản khác chỉ vì trùng email. Đăng xuất khỏi ứng dụng không đồng thời đăng xuất khỏi Keycloak.

- [Nghiệp vụ đăng nhập](docs/features/1-authentication.md)
- [Thiết kế đăng nhập](docs/system-design/1-authentication.md)
- [Sơ đồ database](docs/db-design.md)

### Quản lý danh mục và sản phẩm

Sau khi đăng nhập, mở [danh mục](http://localhost:3000/categories) để tạo danh mục trước, sau đó mở [sản phẩm](http://localhost:3000/products) để tạo sản phẩm. Trong cột **Thao tác**, bấm biểu tượng con mắt (**Chi tiết**) để mở hộp thoại và quản lý ảnh ngay tại danh sách. Mỗi sản phẩm có tối đa 5 ảnh JPEG, PNG hoặc WebP tĩnh, mỗi ảnh tối đa 5 MiB và 16 triệu điểm ảnh.

Hai bảng phân trang từ server, mặc định 10 dòng. Sản phẩm tìm theo tên hoặc SKU và lọc theo danh mục/trạng thái; danh mục tìm theo tên hoặc mô tả và lọc theo việc đã có sản phẩm.

Compose tự tạo bucket ảnh trên LocalStack S3, không cần tài khoản AWS hoặc token LocalStack. PostgreSQL giữ metadata; LocalStack Community chỉ dùng để thử nghiệm, ảnh mất khi khởi động lại emulator. Có thể xóa metadata ảnh cũ từ giao diện rồi tải lại ảnh. Khi cần xem các object đã lưu, từ `applications/`:

```sh
docker compose exec localstack-s3 awslocal s3 ls s3://playground-product-images/products/ --recursive
```

- [Sơ đồ và cấu trúc database catalog](docs/db-design/catalog.md)
- [Luồng ảnh, cấu hình LocalStack và các bước kiểm chứng](docs/system-design/catalog-images.md)
- [Video CRUD và ảnh (MP4)](docs/demo/issue-10-catalog.mp4) · [Video phân trang, lọc và tìm kiếm (MP4)](docs/demo/issue-10-catalog-pagination.mp4) · [Kịch bản Playwright](tests/catalog-browser/README.md)

### Nhật ký hoạt động

Đăng nhập bằng tài khoản demo email/mật khẩu và chọn **Nhật ký hoạt động**. Dùng ID người thực hiện hoặc ID đối tượng để tìm, lọc theo tên sự kiện (ví dụ `UpdateProduct`), kết quả hoặc thời gian, rồi mở **Chi tiết** để xem thay đổi trước/sau. Tài khoản Keycloak demo không có quyền xem. Để thay danh sách người được xem, đặt `AUDIT_READER_EMAILS` (phân cách bằng dấu phẩy); giá trị rỗng tắt quyền đọc cho mọi tài khoản.

- [Nghiệp vụ](docs/features/audit-log.md) · [Thiết kế](docs/system-design/audit-log.md) · [Kịch bản Playwright](tests/audit-browser/README.md)
- [Video demo lọc UpdateProduct và xem giá trước/sau (MP4)](docs/demo/issue-13-audit-log.mp4)

### Chat cá nhân và nhóm

Mở [Chat](http://localhost:3000/chat) sau khi đăng nhập. Để thử chat cá nhân, mở hai cửa sổ có phiên riêng, đăng nhập hai tài khoản demo (email/mật khẩu và Keycloak) rồi tìm người kia theo tên. Để thử các quyền trong nhóm hoặc chạy bộ Playwright chat, thêm tài khoản thứ ba vào **database local dùng để kiểm thử**. Chạy từ thư mục gốc sau khi Compose đã sẵn sàng:

```sh
docker compose -f applications/docker-compose.yml exec -T db-postgresql \
  psql -X -v ON_ERROR_STOP=1 -U playground -d playground < tests/chat-browser/seed.sql
```

Tài khoản bổ sung: `chat-demo@playground.local` / `Playground-chat-2026!`. Chạy riêng chat với `cd tests && CHAT_EXPECT_MODE=local npm test -- chat-browser` sau khi đã cài trình duyệt theo hướng dẫn ở trên.

Compose đặt `CHAT_REALTIME_MODE=local` để đồng bộ qua REST, không cần tài khoản AWS, AppSync hoặc `LOCALSTACK_AUTH_TOKEN`. Đây không phải kiểm thử AppSync. Để kiểm tra kết nối WebSocket, Lambda authorizer và IAM thật, dùng AWS sandbox được cấp phép; CI mặc định không tạo tài nguyên AWS.

- [Video demo chat local (MP4)](docs/demo/issue-16-chat.mp4) · [Kịch bản Playwright](tests/chat-browser/README.md)
- [Nghiệp vụ](docs/features/chat.md) · [Thiết kế và luồng](docs/system-design/chat.md) · [ERD và ràng buộc](docs/db-design/chat.md)
- [Triển khai, nghiệm thu và dọn dẹp AWS sandbox](docs/system-design/chat-aws.md)

### Ngôn ngữ và mock frontend

Trang đăng nhập mặc định dùng tiếng Việt; khách có thể đổi sang English trên trình duyệt hiện tại. Sau khi đăng nhập, bảng điều khiển dùng ngôn ngữ đã lưu trong PostgreSQL của tài khoản. Đổi ngôn ngữ tại đây áp dụng cả cho các lần đăng nhập sau. Backend nhận `Accept-Language` cho thông báo; các giá trị dùng để xử lý như mã lỗi HTTP và `status: "ok"` không được dịch.

React Query quản lý các thao tác của người dùng trên frontend; trang riêng tư vẫn kiểm tra phiên ở server. Để xem trước giao diện đăng nhập bằng dữ liệu mock mà không cần chạy backend:

```sh
cd applications/frontend-nextjs
npm ci
NEXT_PUBLIC_AUTH_MOCK=true npm run dev
```

Mở `http://localhost:3000/login`, nhập `mock@playground.local` / `Playground-mock-2026!` để xem trạng thái thành công; mật khẩu khác cho trạng thái lỗi. Mock chỉ chạy trong chế độ phát triển, không tạo phiên thật và không mở trang riêng tư. Luồng Keycloak dùng dịch vụ thật.

### Giới hạn bảo mật của môi trường local

Không đưa Docker Compose, tài khoản seed hoặc Keycloak dev này lên môi trường công khai. Khi triển khai thật, dùng HTTPS, tài khoản và bí mật riêng, và giới hạn đăng nhập tại ingress tin cậy. Bộ đếm trong Backend chỉ có hiệu lực trong một tiến trình; nhiều người dùng qua cùng proxy có thể chia sẻ giới hạn theo địa chỉ. Backend không tự tin cậy địa chỉ do client gửi trong header chuyển tiếp.
