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
