# Frontend Next.js

Trang đăng nhập sử dụng Ant Design. Trình duyệt gọi API cùng origin; Next.js chuyển tiếp riêng `/api/auth/*` tới `BACKEND_ORIGIN` (mặc định `http://127.0.0.1:8080` khi chạy ngoài Docker).

```bash
npm ci
npm run dev
```

Khi đổi API, chạy các lệnh sau tại thư mục này:

```bash
npm run sdk:generate
npm run sdk:check
```

SDK dùng hợp đồng trong `../api-docs/openapi.yaml`. Commit file type đã sinh cùng thay đổi OpenAPI; Docker dùng file đó, không cần truy cập thư mục tài liệu khi build.

Xem [luồng đăng nhập](../../docs/features/1-authentication.md) và [thiết kế hệ thống](../../docs/system-design/1-authentication.md).
