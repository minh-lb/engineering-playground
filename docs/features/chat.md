# Chat cá nhân và nhóm

Mở **Chat** sau khi đăng nhập bằng email/mật khẩu hoặc Keycloak. Tính năng này hỗ trợ tin nhắn văn bản, không hỗ trợ tệp, ảnh, gọi thoại/video, thông báo đang gõ hay sửa/xóa tin nhắn.

## Bắt đầu trò chuyện

- **Cá nhân:** Tìm người theo tên hiển thị rồi chọn để nhắn tin. Cùng một cặp người dùng luôn mở lại cùng cuộc trò chuyện, kể cả khi cả hai bắt đầu đồng thời.
- **Nhóm:** Đặt tên và chọn người tham gia. Người tạo là chủ nhóm (OWNER), những người được chọn là thành viên (MEMBER). Tin nhắn nhóm hiển thị tên người gửi.
- **Đọc và gửi:** Danh sách ưu tiên cuộc trò chuyện có tin gần nhất và hiển thị số tin chưa đọc. Mở một cuộc trò chuyện để xem tin mới, tải trang tin cũ hoặc gửi tin. Nếu gửi thất bại, có thể thử lại cùng tin; nếu máy chủ đã lưu thành công thì không tạo lần gửi thứ hai.

## Quyền trong nhóm

| Thao tác | Chủ nhóm (OWNER) | Thành viên (MEMBER) |
| --- | --- | --- |
| Xem danh sách thành viên, đọc, gửi và đánh dấu đã đọc | Có | Có |
| Đổi tên, thêm hoặc xóa thành viên khác | Có | Không |
| Chuyển quyền sở hữu cho thành viên đang hoạt động | Có | Không |
| Tự rời nhóm | Phải chuyển quyền trước nếu còn thành viên khác | Có |

Nếu người cuối cùng rời nhóm, nhóm đóng. Chat cá nhân không có các thao tác quản lý thành viên.

Người mới vào hoặc quay lại chỉ thấy tin nhắn từ lần tham gia hiện tại. Sau khi rời hoặc bị xóa, họ không còn đọc được lịch sử hay gửi tin vào nhóm; ứng dụng bỏ cuộc trò chuyện khỏi danh sách và không hiển thị nội dung đã lưu trong bộ nhớ của trang. Nội dung người dùng đã đọc hoặc sao chép trước khi mất quyền không thể thu hồi.

Khi kết nối gián đoạn, ứng dụng đọc lại danh sách và tin nhắn từ máy chủ; không tạo bản sao của tin đã nhận. Xem [thiết kế hệ thống](../system-design/chat.md) và [thiết kế database](../db-design/chat.md).
