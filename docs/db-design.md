# Sơ đồ database

PostgreSQL của ứng dụng. Database nội bộ của Keycloak không nằm trong sơ đồ này.

| Bảng | Mục đích |
| --- | --- |
| [`users`](db-design/users.md) | Tài khoản email/mật khẩu hoặc định danh Keycloak. |
| [`auth_sessions`](db-design/auth_sessions.md) | Phiên đăng nhập ứng dụng, có hạn và có thể thu hồi. |
| [`auth_oidc_attempts`](db-design/auth_oidc_attempts.md) | Giao dịch SSO ngắn hạn, dùng một lần. |
| [`migrations`](db-design/migrations.md) | Lịch sử thay đổi schema do TypeORM quản lý. |

```mermaid
erDiagram
    USERS ||--o{ AUTH_SESSIONS : "có phiên"
    USERS {
        uuid id PK
        varchar(254) email UK
        varchar(200) display_name
        varchar(2) preferred_locale "vi hoặc en"
        text password_hash "nullable"
        varchar(512) oidc_issuer "nullable"
        varchar(255) oidc_subject "nullable"
        timestamptz created_at
    }
    AUTH_SESSIONS {
        char(64) token_hash PK
        uuid user_id FK
        timestamptz created_at
        timestamptz expires_at
    }
    AUTH_OIDC_ATTEMPTS {
        char(64) state_hash PK
        char(64) browser_hash
        varchar(128) code_verifier
        varchar(128) nonce
        timestamptz expires_at
    }
    MIGRATIONS {
        integer id PK
        bigint timestamp
        varchar name
    }
```

`users` có ràng buộc duy nhất cho cặp `oidc_issuer` và `oidc_subject`. Mỗi người dùng có mật khẩu nội bộ hoặc định danh SSO, không có cả hai. `auth_oidc_attempts` không liên kết người dùng vì giao dịch được tạo trước khi xác minh danh tính. `migrations` do TypeORM quản lý.
