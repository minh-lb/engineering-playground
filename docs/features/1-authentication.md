# Đăng nhập

Người dùng vào đường dẫn `/login` để đăng nhập bằng **email và mật khẩu** hoặc **SSO Keycloak**.

| Cách đăng nhập | Luồng hoạt động |
| --- | --- |
| Email và mật khẩu | Nhập thông tin và chọn **Đăng nhập**. Nếu hợp lệ, ứng dụng mở `/dashboard`. Nếu nhập sai, ứng dụng báo lỗi chung, không xác nhận email có tồn tại hay không. |
| SSO Keycloak | Chọn **Đăng nhập bằng Keycloak**, rồi xác thực tại Keycloak. Nếu thành công, ứng dụng mở `/dashboard`. Nếu hủy hoặc thất bại, ứng dụng quay lại `/login` và báo lỗi. |

- Truy cập `/dashboard` mà chưa đăng nhập hoặc phiên đã hết hạn: chuyển về `/login`. Nếu dịch vụ phiên tạm thời không khả dụng, trang báo lỗi và cho phép thử lại.
- Tài khoản SSO phải có email đã xác minh. Ứng dụng nhận diện tài khoản Keycloak theo định danh của nhà cung cấp, không tự gộp với tài khoản khác dù trùng email.
- Phiên ứng dụng có hiệu lực tối đa 8 giờ. Đăng xuất sẽ kết thúc phiên này ở Playground, không kết thúc phiên ở Keycloak.
- Ngoài phạm vi: tự tạo tài khoản email/mật khẩu, quên mật khẩu, sửa hồ sơ và phân quyền nghiệp vụ.

## Ngôn ngữ giao diện

- Tiếng Việt là mặc định. Khách có thể đổi ngôn ngữ trên trang đăng nhập cho trình duyệt hiện tại; lựa chọn đó không tạo tài khoản.
- Sau khi đăng nhập bằng mật khẩu hoặc Keycloak, ứng dụng dùng ngôn ngữ đã lưu của tài khoản. Khi đổi ngôn ngữ trong bảng điều khiển, lựa chọn được lưu vào PostgreSQL và áp dụng cả khi đăng nhập trên thiết bị khác. Tài khoản khác không bị ảnh hưởng.
- Thông báo lỗi xác thực hỗ trợ tiếng Việt và tiếng Anh. Mã lỗi dùng trong code không đổi theo ngôn ngữ.

Xem [thiết kế hệ thống](../system-design/1-authentication.md).
