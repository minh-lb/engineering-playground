# Thiết kế đăng nhập

Next.js hiển thị giao diện Ant Design và dùng SDK sinh từ OpenAPI. Trình duyệt gọi `/api/auth/*` cùng origin tại cổng 3000; Next.js chuyển tiếp tới NestJS. NestJS dùng TypeORM để lưu tài khoản và phiên trong PostgreSQL, còn Keycloak xác thực SSO.

## Email và mật khẩu

```mermaid
sequenceDiagram
    actor B as Trình duyệt
    participant FE as Next.js
    participant BE as NestJS
    participant DB as PostgreSQL
    B->>FE: POST /api/auth/login
    FE->>BE: Chuyển tiếp yêu cầu
    BE->>BE: Kiểm tra origin, dữ liệu và giới hạn thử
    BE->>DB: Nếu yêu cầu hợp lệ, tìm người dùng theo email
    BE->>BE: So khớp mật khẩu với hash
    alt Hợp lệ
        BE->>DB: Lưu hash token của phiên mới
        BE-->>B: Qua Next.js, trả thông tin người dùng và cookie ep_session
        B->>FE: Mở /dashboard
    else Không hợp lệ
        BE-->>B: Qua Next.js, trả mã lỗi
    end
```

## SSO Keycloak

```mermaid
sequenceDiagram
    actor B as Trình duyệt
    participant BE as NestJS qua Next.js
    participant DB as PostgreSQL
    participant KC as Keycloak
    B->>BE: GET /api/auth/sso/start
    BE->>DB: Lưu giao dịch hết hạn sau 10 phút
    BE-->>B: Đặt cookie tạm, 302 tới Keycloak
    B->>KC: Đăng nhập
    KC-->>B: 302 về callback, kèm code và state
    B->>BE: GET /api/auth/sso/callback kèm cookie tạm
    BE->>DB: Kiểm tra state, cookie, hạn và tiêu thụ giao dịch một lần
    BE->>KC: Đổi code bằng PKCE
    KC-->>BE: ID token
    BE->>BE: Xác minh chữ ký, issuer, audience, nonce và email đã xác minh
    alt Xác thực thành công
        BE->>DB: Tìm theo issuer và subject, hoặc tạo tài khoản mới
        BE->>DB: Lưu hash token của phiên ứng dụng
        BE-->>B: Đặt cookie ep_session, 302 tới /dashboard
    else Bất kỳ bước nào thất bại
        BE-->>B: 302 về /login?error=sso
    end
```

Không tự gộp tài khoản vì trùng email. Trong Compose, trình duyệt đến `http://keycloak.localhost:8083`, còn NestJS gọi nội bộ qua `http://keycloak:8080` và vẫn kiểm tra issuer công khai. Host riêng giữ cookie của `localhost` khỏi Keycloak.

## Trang private và đăng xuất

```mermaid
flowchart TD
    Start["Mở trang private"] --> Cookie{"Có cookie phiên?"}
    Cookie -->|Không| Login["Chuyển về /login"]
    Cookie -->|Có| Check["Next.js kiểm tra GET /api/auth/session"]
    Check -->|200| Private["Hiển thị trang private"]
    Check -->|401| Login
    Check -->|Dịch vụ không khả dụng| Error["Báo lỗi, không hiển thị nội dung private"]
    Private --> Logout["POST /api/auth/logout"]
    Logout --> Origin{"Origin hợp lệ?"}
    Origin -->|Không| Forbidden["Từ chối yêu cầu"]
    Origin -->|Có| Revoke["Yêu cầu thu hồi phiên"]
    Revoke -->|Thành công, xóa cookie| Login
    Revoke -->|Dịch vụ không khả dụng| LogoutError["Báo lỗi đăng xuất"]
```

Cookie phiên `ep_session` có hạn tối đa 8 giờ, dùng `HttpOnly`, `SameSite=Lax` và `Secure` khi dùng HTTPS. Đăng xuất khỏi ứng dụng không kết thúc phiên Keycloak.

- [Hợp đồng OpenAPI](../../applications/api-docs/openapi.yaml)
- [Thiết kế cơ sở dữ liệu](../db-design.md)
