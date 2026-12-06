# Frontend Next.js

Trang đăng nhập sử dụng Ant Design. Trình duyệt gọi API cùng origin; Next.js chuyển tiếp riêng `/api/auth/*` tới `BACKEND_ORIGIN` (mặc định `http://127.0.0.1:8080` khi chạy ngoài Docker).

```sh
npm ci
npm run dev
```

- `src/app/`: các route, layout và ghép màn hình.
- `src/modules/auth/`: giao diện, các lời gọi API và kiểm tra phiên đăng nhập.
- `src/lib/api/generated/`: SDK Hey API sinh từ `../api-docs/openapi.yaml`.

Khi đổi OpenAPI hoặc nâng bản Hey API:

```sh
npm run sdk:generate
npm run sdk:check
```

Commit các file sinh cùng thay đổi API; không sửa chúng bằng tay. Docker dùng SDK đã commit, không cần tài liệu OpenAPI trong build context. Client trình duyệt dùng cùng origin; kiểm tra phiên phía server dùng URL backend riêng và không cache.

Xem [luồng đăng nhập](../../docs/features/1-authentication.md) và [thiết kế hệ thống](../../docs/system-design/1-authentication.md).

## Kiểm thử giao diện xác thực độc lập

Dùng `NEXT_PUBLIC_AUTH_MOCK=true npm run dev` để xem form xử lý phản hồi mẫu với
`mock@playground.local` / `Playground-mock-2026!`. Tính năng chỉ hoạt động trong
development. Đăng nhập mẫu báo thành công ngay trên form, không tạo cookie
phiên và không mở trang private. Các luồng Keycloak và kiểm tra phiên luôn dùng
backend thật.

`npm test` kiểm tra fixture và adapter riêng cho phiên, lưu ngôn ngữ, đăng xuất.
Adapter chỉ có trạng thái trong bộ nhớ để dùng trong từng kịch bản test. Với backend thật, ngôn ngữ
khách lưu trên trình duyệt; ngôn ngữ tài khoản lưu qua API và độc lập với ngôn
ngữ khách.
