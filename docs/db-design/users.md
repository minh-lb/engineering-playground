# Bảng `users`

Lưu tài khoản ứng dụng. Mỗi tài khoản có **một** phương thức xác thực: mật khẩu cục bộ hoặc định danh do Keycloak cấp.

| Cột | Kiểu PostgreSQL | Dùng để làm gì và vì sao chọn kiểu |
| --- | --- | --- |
| `id` | `uuid` · PK | Định danh nội bộ được NestJS sinh bằng `randomUUID()`. Kiểu UUID lưu trực tiếp định danh 128 bit và dùng chung kiểu với khóa ngoại từ phiên. |
| `email` | `varchar(254)` · UNIQUE | Dùng để đăng nhập cục bộ và hiển thị hồ sơ. Ứng dụng chuẩn hóa thành chữ thường; giới hạn 254 khớp kiểm tra đầu vào, còn ràng buộc duy nhất ngăn hai tài khoản dùng cùng email. |
| `display_name` | `varchar(200)` | Tên hiển thị trong giao diện. Chuỗi có độ dài biến đổi; giới hạn 200 khớp cách cắt tên nhận từ SSO. |
| `preferred_locale` | `varchar(2)` · NOT NULL, DEFAULT `vi` | Ngôn ngữ giao diện của tài khoản. Hai mã hỗ trợ là `vi` và `en`; ràng buộc `CHECK` giới hạn dữ liệu ở hai giá trị đó. Migration dùng mặc định `vi` cho cả bản ghi hiện có và tài khoản mới. |
| `password_hash` | `text` · nullable | Chứa chuỗi kết quả scrypt gồm phiên bản, salt và hash, không lưu mật khẩu gốc. Dùng `text` để không khóa độ dài vào định dạng băm hiện tại. Để trống với tài khoản SSO. |
| `oidc_issuer` | `varchar(512)` · nullable | URL của nhà phát hành ID token; giới hạn 512 khớp kiểm tra cấu hình issuer. Để trống với tài khoản dùng mật khẩu. |
| `oidc_subject` | `varchar(255)` · nullable | ID người dùng do issuer cấp. Đây là chuỗi opaque, không giả định là UUID; giới hạn 255 khớp kiểm tra claim. Để trống với tài khoản dùng mật khẩu. |
| `created_at` | `timestamptz` | Thời điểm tạo tài khoản. Dùng mốc thời gian tuyệt đối để không phụ thuộc múi giờ của server hoặc IdP. |

Cặp `(oidc_issuer, oidc_subject)` là duy nhất và dùng để nhận diện lần đăng nhập SSO tiếp theo. Ràng buộc `CHECK` tách hai nhóm thông tin xác thực; không tự gộp tài khoản theo email.

Nguồn: [migration](../../applications/backend-nestjs/src/database/migrations/1796480000000-authentication.ts) · [migration ngôn ngữ](../../applications/backend-nestjs/src/database/migrations/1796480000001-user-preferred-locale.ts) · [xử lý tài khoản](../../applications/backend-nestjs/src/auth/services/auth-user.service.ts) · PostgreSQL 18: [UUID](https://www.postgresql.org/docs/18/datatype-uuid.html), [chuỗi](https://www.postgresql.org/docs/18/datatype-character.html), [thời gian](https://www.postgresql.org/docs/18/datatype-datetime.html).

[← Tổng quan cơ sở dữ liệu](../db-design.md)
