# Thiết kế đăng nhập

Trình duyệt gọi `/api/auth/*` qua Frontend cùng origin. Frontend chuyển tiếp yêu cầu đến Backend. Backend xác thực, quản lý phiên và ghi dữ liệu vào Database. Keycloak là nhà cung cấp danh tính qua OpenID Connect (OIDC), không thay thế hồ sơ người dùng của ứng dụng.

## Email và mật khẩu

```mermaid
sequenceDiagram
    actor B as Trình duyệt
    participant FE as Frontend
    participant BE as Backend
    participant DB as Database
    B->>FE: POST /api/auth/login
    FE->>BE: Chuyển tiếp yêu cầu
    BE->>BE: Kiểm tra origin, dữ liệu và giới hạn thử
    BE->>DB: Nếu yêu cầu hợp lệ, tìm người dùng theo email
    BE->>BE: So khớp mật khẩu với hash
    alt Hợp lệ
        BE->>DB: Lưu hash token của phiên mới
        BE-->>FE: Trả hồ sơ và cookie ep_session
        FE-->>B: Chuyển tiếp phản hồi
        B->>FE: Mở /dashboard
    else Không hợp lệ
        BE-->>FE: Trả mã lỗi
        FE-->>B: Chuyển tiếp lỗi
    end
```

## SSO Keycloak

```mermaid
sequenceDiagram
    actor B as Trình duyệt
    participant FE as Frontend
    participant BE as Backend
    participant DB as Database
    participant KC as Keycloak
    B->>FE: GET /api/auth/sso/start
    FE->>BE: Chuyển tiếp yêu cầu
    BE->>DB: Lưu giao dịch hết hạn sau 10 phút
    BE-->>FE: Đặt cookie tạm, 302 tới Keycloak
    FE-->>B: Chuyển tiếp cookie và điều hướng
    B->>KC: Đăng nhập
    KC-->>B: 302 về callback, kèm code và state
    B->>FE: GET /api/auth/sso/callback kèm cookie tạm
    FE->>BE: Chuyển tiếp callback và cookie
    BE->>DB: Kiểm tra state, cookie, hạn và tiêu thụ giao dịch một lần
    BE->>KC: Đổi code bằng PKCE
    KC-->>BE: ID token
    BE->>BE: Xác minh chữ ký, issuer, audience, nonce và email đã xác minh
    alt Xác thực thành công
        BE->>DB: Tìm theo issuer và subject hoặc lưu hồ sơ SSO mới
        BE->>DB: Lưu hash token của phiên ứng dụng
        BE-->>FE: Đặt cookie ep_session, 302 tới /dashboard
        FE-->>B: Chuyển tiếp cookie và điều hướng
    else Bất kỳ bước nào thất bại
        BE-->>FE: 302 về /login?error=sso
        FE-->>B: Chuyển tiếp điều hướng
    end
```

Lần đăng nhập SSO thành công đầu tiên lưu email đã xác minh, tên hiển thị và cặp `issuer + subject`, không lưu mật khẩu Keycloak. Lần sau dùng lại hồ sơ theo đúng cặp định danh; không tự gộp tài khoản vì trùng email.

## Trang private và đăng xuất

```mermaid
flowchart TD
    Start["Mở trang private"] --> Cookie{"Có cookie phiên?"}
    Cookie -->|Không| Login["Chuyển về /login"]
    Cookie -->|Có| Check["Frontend kiểm tra GET /api/auth/session qua Backend"]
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

## Lưu ngôn ngữ

Frontend lấy `preferredLocale` từ phiên đã xác thực để hiển thị trang riêng tư. Khách chưa đăng nhập dùng lựa chọn của trình duyệt ứng dụng, mặc định `vi`. Khi lưu ngôn ngữ, Frontend gửi `PATCH /api/auth/preferences` với `{ "locale": "vi" }` hoặc `{ "locale": "en" }`. Backend kiểm tra origin cùng phiên và chỉ cập nhật người dùng gắn với phiên, không nhận ID người dùng từ client.

Thông báo lỗi xác thực dùng `Accept-Language`, mặc định tiếng Việt nếu không yêu cầu ngôn ngữ hỗ trợ. Giữ mã lỗi ổn định để client không phải đọc chuỗi đã dịch. Các luồng điều hướng SSO vẫn chuyển về đường dẫn lỗi để Frontend hiển thị nội dung theo ngôn ngữ hiện tại.

## Khi thay công nghệ

Luồng nghiệp vụ không đổi, nhưng bản triển khai hiện tại không thể đổi framework hoặc Database chỉ bằng cấu hình:

| Thay đổi | Tái sử dụng | Phần cần thay |
| --- | --- | --- |
| Framework Backend, giữ TypeScript và Database | Hợp đồng OpenAPI, SDK và giao diện Frontend, mô hình dữ liệu, giao thức OIDC và kiểm thử trình duyệt | Viết lại phần khởi động, controller HTTP/Express, cấu hình cookie và ánh xạ lỗi; nối lại module, injection và lifecycle. Các service xác thực vẫn dùng decorator, exception và lifecycle của NestJS nên không thể bê nguyên. Có thể giữ schema và TypeORM nếu framework mới tích hợp được. |
| Database | OpenAPI, nghiệp vụ và các interface repository người dùng, phiên và giao dịch SSO | Thay driver, cấu hình kết nối/health check, migration, mapping entity và các adapter. Hiện tại phải thay hoặc kiểm chứng hỗ trợ cho `uuid`, `timestamptz`, insert bỏ qua xung đột và `DELETE … RETURNING` kiểu PostgreSQL. |

Khi chuyển Database, phải giữ ID người dùng, tính duy nhất của email và cặp `issuer + subject`, tính nguyên tử khi xoay phiên và khi tiêu thụ giao dịch OIDC một lần. Nếu cần giữ phiên đang hoạt động, phải chuyển cả hash token và thời hạn; nếu không, cần chủ động yêu cầu đăng nhập lại. Khi thay Backend, giữ nguyên đường dẫn, mã trạng thái, cookie, origin và redirect theo hợp đồng để Frontend không phải sửa. Chạy lại kiểm thử hợp đồng và đầu-cuối với stack mới; giải pháp thay thế chưa được triển khai hoặc kiểm thử.

**Môi trường local hiện tại:** Next.js chuyển tiếp yêu cầu tới NestJS; TypeORM kết nối PostgreSQL. Trình duyệt đến `http://keycloak.localhost:8083`, còn Backend gọi Keycloak qua `http://keycloak:8080` và vẫn xác minh issuer công khai. Host riêng giữ cookie của ứng dụng khỏi Keycloak.

- [Hợp đồng OpenAPI](../../applications/api-docs/openapi.yaml)
- [Thiết kế cơ sở dữ liệu](../db-design.md)
