# Cơ sở dữ liệu Chat

PostgreSQL lưu cuộc trò chuyện, thành viên, tin nhắn và hàng đợi phát sự kiện. `users` là bảng dùng chung với đăng nhập. Xem [migration TypeORM](../../applications/backend-nestjs/src/database/migrations/1796480000005-chat.ts) và [sơ đồ tổng](../db-design.md).

```mermaid
erDiagram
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
    USERS {
        uuid id PK
    }
    CHAT_CONVERSATIONS {
        uuid id PK
        varchar(6) type "DIRECT hoặc GROUP"
        varchar(100) name "chỉ GROUP"
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
        timestamptz closed_at "nullable; chỉ GROUP"
        bigint last_sequence "mặc định 0"
    }
    CHAT_DIRECT_PAIRS {
        uuid conversation_id PK,FK
        uuid user_low_id FK
        uuid user_high_id FK
    }
    CHAT_MEMBERS {
        uuid conversation_id PK,FK
        uuid user_id PK,FK
        varchar(6) role "OWNER hoặc MEMBER"
        timestamptz joined_at
        timestamptz left_at "nullable; NULL là đang tham gia"
        integer membership_version "mặc định 1"
        bigint joined_after_seq "mặc định 0"
        bigint last_read_seq "mặc định 0"
    }
    CHAT_MESSAGES {
        uuid id PK
        uuid conversation_id FK
        uuid sender_id FK
        uuid client_message_id
        bigint sequence "thứ tự trong cuộc trò chuyện"
        text content
        timestamptz created_at
    }
    CHAT_OUTBOX {
        uuid id PK
        uuid conversation_id FK
        varchar(30) event_type
        uuid recipient_id FK
        integer recipient_membership_version
        boolean inactive_recipient "mặc định false"
        bigint message_sequence "nullable; chỉ message.created"
        timestamptz created_at
        timestamptz published_at "nullable; NULL là chưa xử lý xong"
        integer retry_count "mặc định 0"
        timestamptz next_attempt_at
    }
```

## Ràng buộc và chỉ mục

| Bảng | Khóa, ràng buộc hoặc chỉ mục |
| --- | --- |
| `chat_conversations` | DIRECT không có tên hay mốc đóng; GROUP phải có tên khác rỗng, tối đa 100 ký tự. `last_sequence` không âm. |
| `chat_direct_pairs` | Một cặp duy nhất theo `(user_low_id, user_high_id)`; `user_low_id < user_high_id` loại trừ tự chat và cặp đảo. Constraint trigger kiểm tra lúc commit: DIRECT có đúng hai thành viên đang tham gia, khớp hai đầu cặp và không có OWNER; GROUP không có cặp. |
| `chat_members` | PK ghép `(conversation_id, user_id)` tránh tạo trùng thành viên. `chat_active_owner_idx` là unique index có điều kiện, tối đa một OWNER còn tham gia. Constraint trigger kiểm tra nhóm chưa đóng có đúng một OWNER và nhóm đóng không còn thành viên đang tham gia. `chat_active_member_idx` tìm cuộc trò chuyện của người dùng qua `(user_id, conversation_id)` khi `left_at IS NULL`. |
| `chat_messages` | Unique `(conversation_id, sequence)` hỗ trợ cursor và thứ tự ổn định; unique `(sender_id, client_message_id)` ngăn gửi trùng khi thử lại. Nội dung từ 1 đến 2.000 ký tự, sequence dương. |
| `chat_outbox` | FK ghép `(conversation_id, recipient_id)` tới thành viên tương ứng. `chat_outbox_pending_idx` tìm theo `(next_attempt_at, id)` khi chưa xử lý. `chat_outbox_retention_idx` hỗ trợ dọn các dòng đã xử lý theo `published_at`. Chỉ `message.created` có `message_sequence`; chỉ `member.removed` được đánh dấu đích không còn tham gia. |

Khóa ngoại tới `users` giữ hành vi `NO ACTION` mặc định. Các cặp, thành viên và tin nhắn dùng `ON DELETE CASCADE` theo cuộc trò chuyện, còn outbox cascade theo thành viên. Thao tác rời/đóng nhóm không xóa tin nhắn.

## Đồng thời và phạm vi lịch sử

API khóa dòng cuộc trò chuyện trước khi kiểm tra và thay đổi thành viên hoặc cấp `sequence` cho tin mới. Khi thêm lại, ứng dụng tăng `membership_version`, đặt `joined_after_seq` bằng `last_sequence` hiện tại và đặt `last_read_seq` về cùng mốc. Lịch sử và unread chỉ xét tin có sequence lớn hơn `joined_after_seq`; mốc đọc không lùi và phải trỏ đến tin hợp lệ trong cuộc trò chuyện. So sánh theo sequence thay vì giờ máy khách.

Outbox lưu loại sự kiện, mã người nhận và phiên bản thành viên cùng giao dịch với thay đổi nghiệp vụ, không lưu bản sao nội dung, payload JSON tùy ý, vé realtime hay thông tin xác thực AWS. Đọc và publish được tách khỏi giao dịch ghi; khi retry, các khóa và mốc tham gia cho phép worker kiểm tra lại người nhận.
