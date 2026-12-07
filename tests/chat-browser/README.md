# Kiểm thử Chat

Các bài Playwright dùng phiên trình duyệt độc lập cho **Local Demo**, **SSO Demo** (Keycloak thật) và **Chat Demo**. Thử trên database dùng riêng cho kiểm thử, không dùng database có dữ liệu thật.

| Trường hợp | Kết quả cần thấy |
| --- | --- |
| Chat hai người | Không trùng hội thoại; badge báo tin mới; nhận trả lời không reload; xem được lịch sử sau reload. |
| Chat nhóm | Ba tài khoản tham gia; người nhận thấy tên người gửi; mỗi người có mốc đọc riêng; chuyển quyền làm thay đổi đúng các nút quản lý. |
| Phạm vi thành viên | Thêm mới và thêm lại không mở lịch sử cũ. Khi bị xóa cùng lúc có tin gửi, người đó mất quyền đọc/gửi và hội thoại biến mất. Có thể tự rời. |
| Phân trang và đánh dấu đọc | Cursor không thiếu/trùng tin; mốc đọc không lùi. |
| Kết nối lại | Đồng bộ tin bỏ lỡ và không tạo tin trùng khi gửi lại cùng mã. |
| Lỗi phản hồi khi gửi | Server đã lưu nhưng mất phản hồi; người dùng thử lại với cùng mã và lịch sử chỉ có một tin. |

## Local / CI

GitHub Actions khởi tạo tài khoản Chat Demo trong database dùng một lần. Nếu tự chạy, sau khi Compose đã sẵn sàng:

```sh
cd applications
docker compose exec -T db-postgresql psql -X -v ON_ERROR_STOP=1 \
  -U playground -d playground < ../tests/chat-browser/seed.sql
cd ../tests
npm ci
npx playwright install chromium
CHAT_EXPECT_MODE=local npm test -- chat-browser
```

Local dùng đồng bộ REST, không cần LocalStack AppSync hoặc AWS credentials. Các bài local không chứng minh AppSync đã hoạt động.

## AWS sandbox

Dùng một bản backend/frontend chạy với `CHAT_REALTIME_MODE=appsync` và tài khoản thử nghiệm như trên; provision AppSync theo [hướng dẫn AWS](../../docs/system-design/chat-aws.md). CI mặc định không provision hoặc gọi AppSync thật. Nếu dùng origin khác, đặt `AUTH_TEST_BASE_URL` và cấu hình origin tương ứng trong NestJS/Keycloak.

```sh
cd tests
CHAT_EXPECT_MODE=appsync npm test -- chat-browser
```

Chế độ này yêu cầu ticket AppSync cho luồng chat hai người, quan sát xác nhận subscribe và frame realtime trên WebSocket cho cả chat riêng và nhóm; frame không được chứa nội dung tin nhắn. Test vẫn đối chiếu nội dung và quyền qua ứng dụng thật. Playwright không lưu trace chứa ticket ở chế độ AWS.
