# Bảng `auth_sessions`

Lưu các phiên đăng nhập của ứng dụng. Trình duyệt giữ token trong cookie `ep_session`; database chỉ lưu hash để tra cứu và thu hồi phiên.

| Cột | Kiểu PostgreSQL | Dùng để làm gì và vì sao chọn kiểu |
| --- | --- | --- |
| `token_hash` | `char(64)` · PK | Hash SHA-256 dạng hex của token ngẫu nhiên, luôn dài 64 ký tự. Dùng làm khóa tra cứu khi xác minh phiên hoặc khi đăng xuất. |
| `user_id` | `uuid` · FK | Chỉ tới `users.id`. Dùng `uuid` để khớp kiểu khóa chính, và xóa kèm các phiên khi tài khoản bị xóa. |
| `created_at` | `timestamptz` | Mốc ứng dụng cấp phiên, dùng để ghi nhận thời điểm và tính hạn 8 giờ. Kiểu thời gian có múi giờ biểu diễn một mốc tuyệt đối. |
| `expires_at` | `timestamptz` | Mốc hết hạn, được kiểm tra khi tra cứu phiên và dùng khi dọn phiên cũ. So sánh được nhất quán theo thời gian tuyệt đối. |

Có index trên `user_id` và `expires_at`. Khi đăng xuất, ứng dụng xóa bản ghi của phiên đang dùng.

Nguồn: [migration](../../applications/backend-nestjs/src/database/migrations/1796480000000-authentication.ts) · [cấp và thu hồi phiên](../../applications/backend-nestjs/src/auth/services/auth-session.service.ts) · PostgreSQL 18: [UUID](https://www.postgresql.org/docs/18/datatype-uuid.html), [chuỗi](https://www.postgresql.org/docs/18/datatype-character.html), [thời gian](https://www.postgresql.org/docs/18/datatype-datetime.html).

[← Tổng quan cơ sở dữ liệu](../db-design.md)
