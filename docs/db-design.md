# Sơ đồ database

PostgreSQL của ứng dụng. Database nội bộ của Keycloak không nằm trong sơ đồ này.

| Bảng | Mục đích |
| --- | --- |
| [`users`](db-design/users.md) | Tài khoản email/mật khẩu hoặc định danh Keycloak. |
| [`auth_sessions`](db-design/auth_sessions.md) | Phiên đăng nhập ứng dụng, có hạn và có thể thu hồi. |
| [`auth_oidc_attempts`](db-design/auth_oidc_attempts.md) | Giao dịch SSO ngắn hạn, dùng một lần. |
| [`audit_logs`](db-design/audit-logs.md) | Nhật ký nghiệp vụ, lưu độc lập với đối tượng gốc. |
| [`migrations`](db-design/migrations.md) | Lịch sử thay đổi schema do TypeORM quản lý. |
| [`categories`](db-design/catalog.md#data-dictionary) | Danh mục để phân loại sản phẩm. |
| [`products`](db-design/catalog.md#data-dictionary) | Thông tin sản phẩm, giá, SKU và trạng thái. |
| [`product_images`](db-design/catalog.md#data-dictionary) | Metadata ảnh, object key S3 và ảnh đại diện. |
| [`catalog_object_cleanup`](db-design/catalog.md#data-dictionary) | Hàng đợi bền vững để dọn object ảnh. |

| [`chat_conversations`](db-design/chat.md) | Cuộc trò chuyện cá nhân hoặc nhóm. |
| [`chat_direct_pairs`](db-design/chat.md) | Cặp người dùng duy nhất cho chat cá nhân. |
| [`chat_members`](db-design/chat.md) | Vai trò, trạng thái tham gia, mốc lịch sử và mốc đọc. |
| [`chat_messages`](db-design/chat.md) | Tin nhắn và thứ tự trong mỗi cuộc trò chuyện. |
| [`chat_outbox`](db-design/chat.md) | Hàng đợi metadata để phát sự kiện tới từng người nhận. |

```mermaid
erDiagram
    USERS ||--o{ AUTH_SESSIONS : "có phiên"
    USERS ||--o{ CHAT_CONVERSATIONS : "tạo"
    USERS ||--o{ CHAT_DIRECT_PAIRS : "đầu thấp"
    USERS ||--o{ CHAT_DIRECT_PAIRS : "đầu cao"
    USERS ||--o{ CHAT_MEMBERS : "tham gia"
    USERS ||--o{ CHAT_MESSAGES : "gửi"
    USERS ||--o{ CHAT_OUTBOX : "nhận"
    CHAT_CONVERSATIONS ||--o| CHAT_DIRECT_PAIRS : "cặp DIRECT"
    CHAT_CONVERSATIONS ||--o{ CHAT_MEMBERS : "có thành viên"
    CHAT_CONVERSATIONS ||--o{ CHAT_MESSAGES : "chứa tin nhắn"
    CHAT_MEMBERS ||--o{ CHAT_OUTBOX : "đích theo lần tham gia"
    CATEGORIES ||--o{ PRODUCTS : "phân loại"
    PRODUCTS ||--o{ PRODUCT_IMAGES : "có ảnh"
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
    AUDIT_LOGS {
        uuid id PK
        uuid user_id "nullable; không FK"
        varchar(255) actor_identifier
        varchar(50) action
        varchar(100) event_name "nullable cho lịch sử cũ"
        varchar(100) module
        varchar(100) resource_type
        varchar(255) resource_id
        jsonb old_values
        jsonb new_values
        varchar(20) status
        text error_message "mã lỗi an toàn"
        varchar(45) ip_address
        text user_agent "nhóm trình duyệt"
        varchar(100) request_id UK
        timestamptz created_at
    }
    MIGRATIONS {
        integer id PK
        bigint timestamp
        varchar name
    }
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

`users` có ràng buộc duy nhất cho cặp `oidc_issuer` và `oidc_subject`. Mỗi người dùng có mật khẩu nội bộ hoặc định danh SSO, không có cả hai. `auth_oidc_attempts` không liên kết người dùng vì giao dịch được tạo trước khi xác minh danh tính. `migrations` do TypeORM quản lý.

Catalog dùng quan hệ danh mục → sản phẩm → metadata ảnh. Hàng đợi `catalog_object_cleanup` không có khóa ngoại để vẫn dọn được object sau khi metadata bị xóa. Xem [thiết kế dữ liệu catalog](db-design/catalog.md) để biết ràng buộc, index và quy tắc xóa.

Chat dùng sequence tăng theo từng cuộc trò chuyện, không dùng thời gian máy khách làm mốc lịch sử. Xem [ERD Chat theo từng trường](db-design/chat.md) để biết các khóa ghép, trạng thái thành viên và chỉ mục outbox.
