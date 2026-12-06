# Nhật ký hoạt động

Quản trị viên mở **Nhật ký hoạt động** để biết ai đã thao tác, lúc nào, trên đối tượng nào và kết quả ra sao. Trang hỗ trợ tìm theo mã người dùng, bí danh hoặc mã đối tượng; lọc theo tên sự kiện, thao tác, module, trạng thái và thời gian; phân trang phía máy chủ. Bảng có **Thời gian**, **Người thực hiện**, **Nội dung** và **Hành động**. Nội dung diễn giải thao tác và kết quả theo ngôn ngữ giao diện, ví dụ “Cập nhật sản phẩm: Thành công”; ứng dụng không lưu thêm văn bản tự do. Chọn **Chi tiết** để xem mã truy vết và các trường được phép ghi trước/sau.

- Phạm vi: đăng nhập mật khẩu và SSO, đăng xuất, đổi ngôn ngữ, tạo/sửa/xóa sản phẩm và danh mục, tải/xóa/đổi ảnh đại diện.
- Đăng nhập lỗi khi chưa xác minh danh tính không ghi email nhập vào. Lượt xem trang và yêu cầu đọc không được ghi.
- Không có thao tác sửa/xóa hay xuất nhật ký. Nhật ký bắt đầu từ khi bật tính năng, không truy hồi các thao tác cũ.
- Đăng xuất khi không còn phiên hoạt động là thao tác rỗng, không ghi nhật ký.
- Quyền đọc do cấu hình máy chủ quản lý. Giá trị mặc định bên ngoài Compose là không cấp quyền cho ai.

Xem [thiết kế hệ thống](../system-design/audit-log.md) và [schema](../db-design/audit-logs.md).
