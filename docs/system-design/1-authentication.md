# Thiết kế đăng nhập

**Thành phần:** Next.js (Ant Design và SDK sinh từ OpenAPI), NestJS (TypeORM), PostgreSQL và Keycloak. Frontend chuyển tiếp `/api/auth/*` tới NestJS qua cùng origin, để trình duyệt dùng cookie phiên mà không cần giữ token trong JavaScript.

| Luồng | Xử lý |
| --- | --- |
| Email/mật khẩu | `POST /api/auth/login` kiểm tra origin, giới hạn số lần thử và đối chiếu mật khẩu với hash. Nếu hợp lệ, NestJS tạo phiên với token ngẫu nhiên, lưu hash token vào PostgreSQL và đặt cookie `ep_session` (`HttpOnly`, `SameSite=Lax`, `Secure` khi dùng HTTPS). |
| SSO | `GET /api/auth/sso/start` tạo yêu cầu xác thực ngắn hạn, rồi chuyển trình duyệt tới Keycloak. `GET /api/auth/sso/callback` tiêu thụ yêu cầu một lần, kiểm tra state, dùng PKCE đổi code và kiểm tra nonce, issuer, audience của ID token. Nếu email đã xác minh, NestJS tìm theo cặp issuer/subject hoặc tạo tài khoản mới nếu email chưa được dùng, rồi cấp phiên ứng dụng. |
| Trang private | Layout phía server kiểm tra phiên qua `GET /api/auth/session` trước khi render. Nếu phiên không hợp lệ/hết hạn, chuyển sang `/login`; khi dịch vụ phiên không khả dụng, hiển thị lỗi thay vì nội dung private. |
| Đăng xuất | `POST /api/auth/logout` kiểm tra origin, xóa phiên phía server và cookie. Không gửi yêu cầu đăng xuất tới Keycloak. |

Trong Compose, trình duyệt đăng nhập tại `http://keycloak.localhost:8083`. Dùng tên máy riêng giúp cookie phiên của `localhost` không bị gửi tới Keycloak. NestJS gọi Keycloak qua `http://keycloak:8080` trong mạng nội bộ nhưng vẫn kiểm tra issuer công khai. Tài khoản demo email/mật khẩu được tạo bằng cấu hình seed dành riêng cho phát triển.

- [Hợp đồng OpenAPI](../../applications/api-docs/openapi.yaml)
- [Thiết kế cơ sở dữ liệu](../db-design.md)
