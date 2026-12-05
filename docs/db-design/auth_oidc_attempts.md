# Bảng `auth_oidc_attempts`

Giữ trạng thái cần thiết cho một lần đăng nhập SSO. Giao dịch được tạo trước khi biết người dùng là ai, nên không có khóa ngoại tới `users`.

| Cột | Kiểu PostgreSQL | Dùng để làm gì và vì sao chọn kiểu |
| --- | --- | --- |
| `state_hash` | `char(64)` · PK | Hash SHA-256 dạng hex của `state` trong callback, luôn dài 64 ký tự. Dùng để tìm giao dịch mà không lưu `state` gốc. |
| `browser_hash` | `char(64)` | Hash SHA-256 dạng hex của token tạm trong cookie `ep_oidc`, cũng dài 64 ký tự. Giúp chấp nhận callback từ đúng trình duyệt đã bắt đầu SSO. |
| `code_verifier` | `varchar(128)` | Giá trị gốc dùng khi đổi authorization code qua PKCE. Cần giữ nguyên chuỗi để gửi tới Keycloak; kiểu biến độ dài có giới hạn 128. |
| `nonce` | `varchar(128)` | Đối chiếu với claim trong ID token. Dùng chuỗi biến độ dài có giới hạn vì giá trị được thư viện OIDC sinh ngẫu nhiên. |
| `expires_at` | `timestamptz` | Hạn giao dịch là 10 phút kể từ lúc bắt đầu. Dùng mốc thời gian tuyệt đối để PostgreSQL kiểm tra khi tiêu thụ giao dịch và dọn bản ghi cũ. |

Callback chỉ tiêu thụ được bản ghi một lần và chỉ khi hash của cả `state` lẫn cookie tạm khớp, giao dịch chưa hết hạn.

Nguồn: [migration](../../applications/backend-nestjs/src/database/migrations/1796480000000-authentication.ts) · [xử lý SSO](../../applications/backend-nestjs/src/auth/services/auth-oidc.service.ts) · PostgreSQL 18: [chuỗi](https://www.postgresql.org/docs/18/datatype-character.html), [thời gian](https://www.postgresql.org/docs/18/datatype-datetime.html).

[← Tổng quan cơ sở dữ liệu](../db-design.md)
