# AppSync Events: AWS sandbox

Chế độ mặc định của Docker Compose và CI dùng REST polling để kiểm thử chat mà không cần AWS credentials. Stack giữ LocalStack Community cho S3. Không dùng LocalStack đó thay cho AppSync Events: [tài liệu LocalStack](https://docs.localstack.cloud/aws/services/appsync/) liệt kê Events API ở gói Ultimate trở lên. Kiểm thử local **không** xác nhận AWS thật.

## Tạo sandbox riêng

1. Dùng tài khoản/profile sandbox, AWS CLI v2 và một region hỗ trợ AppSync Events + Lambda Node.js 24. Chuẩn bị nơi chạy NestJS, Next.js, PostgreSQL và Keycloak bằng cấu hình sandbox, có HTTPS công khai hoặc mạng cho phép Lambda gọi HTTPS tới backend. Không dùng database hay thông tin đăng nhập thật. Hạn chế ingress, không cho internet truy cập PostgreSQL.
2. Tạo hai giá trị riêng bằng `node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64url"))'`. Dùng kho bí mật của backend cho cả hai. Đưa một giá trị (chuỗi thô, không gói JSON) vào AWS Secrets Manager ở cùng region để làm `SessionCheckSecretId`. Không gửi giá trị qua tham số CloudFormation hoặc commit vào repo. Giá trị thứ hai chỉ ở backend để ký token.
3. Từ thư mục gốc repo, render và deploy thủ công. Dùng profile sandbox và đúng region cho cả hai lệnh:

   ```sh
   stack=engineering-chat-sandbox
   template="$(mktemp)"
   node infrastructure/chat/render-stack.mjs > "$template"
   aws cloudformation deploy --profile "$AWS_PROFILE" --region "$AWS_REGION" \
     --stack-name "$stack" --template-file "$template" --capabilities CAPABILITY_IAM \
     --parameter-overrides \
       "SessionCheckUrl=https://<backend-sandbox>/api/chat/realtime/internal/session" \
       "SessionCheckSecretId=<tên-secret-trong-secrets-manager>"
   rm -f "$template"
   aws cloudformation describe-stacks --profile "$AWS_PROFILE" --region "$AWS_REGION" \
     --stack-name "$stack" --query 'Stacks[0].Outputs' --output table
   ```

4. Dùng [mẫu biến môi trường](../../infrastructure/chat/backend.env.example) để cấu hình NestJS. Gán `CHAT_APPSYNC_HTTP_URL`, `CHAT_APPSYNC_WS_URL`, `CHAT_REALTIME_AUDIENCE` từ các output tương ứng. Đưa secret thứ nhất vào `CHAT_REALTIME_INTROSPECTION_SECRET` và secret thứ hai vào `CHAT_REALTIME_JWT_KEY`. Gắn managed policy `PublisherPolicyArn` **chỉ** vào execution role của NestJS; backend dùng credential chain của AWS SDK. Không đưa AWS access keys hoặc secret vào frontend. Backend dùng các URL mặc định do AppSync tạo, không dùng custom domain.
5. Triển khai backend/frontend rồi chạy các kịch bản dưới đây. Reverse proxy phải chuyển route kiểm tra session tới NestJS với TLS và **không** log header `Authorization`, body hoặc token ở route này. Không bật CloudWatch field/debug logs cho AppSync. Lambda chỉ ghi mã lỗi chung, không ghi token, cookie, ID hay nội dung.

## Kiểm tra nghiệm thu AWS thật

Chạy bộ [Playwright chat](../../tests/chat-browser/README.md) với sandbox đã có fixture test:

```sh
cd tests
CHAT_EXPECT_MODE=appsync AUTH_TEST_BASE_URL=https://frontend-sandbox.example.com npm test -- chat-browser
```

Bộ test phải thấy AppSync đã subscribe và giao ít nhất một event thực tế ở các luồng chat. Không tính polling thành đạt nghiệm thu AWS. Kịch bản cần xác nhận:

- Hai tài khoản trong hai browser context, tạo cùng một chat 1-1 và gửi tin. Tin đến ở phía kia không tải lại. Xác nhận trình duyệt đã subscribe thành công qua `wss://…appsync-realtime-api.…/event/realtime` và nhận frame dữ liệu. Không lưu/gửi handshake hoặc token trong video.
- Ít nhất ba tài khoản trong ba browser context, tạo nhóm và kiểm tra gửi/nhận, tên người gửi, unread/read, đổi tên, thêm/xóa thành viên, chuyển OWNER và rời nhóm. Kiểm tra riêng người được thêm lại chỉ thấy lịch sử từ lần tham gia mới.
- Chạy test phân quyền: JWT hợp lệ chỉ đăng ký được channel đúng user; subscription wildcard và publish bằng auth browser phải bị từ chối; chỉ role backend được publish vào namespace `chat`.
- Kiểm tra ngắt/kết nối WebSocket, refetch lịch sử/list, gửi lại với cùng ID, mất kết nối publish rồi phục hồi. Đối chiếu số retry của outbox, rồi xác nhận tin PostgreSQL hiển thị đúng một lần và nội dung chỉ đến qua REST.
- Kiểm tra sau logout: ticket cũ không thể mở kết nối/đăng ký lại; frontend đóng WebSocket. AWS AppSync Events không cung cấp cơ chế để ứng dụng thu hồi ngay subscription đã thiết lập. Phần còn lại có thể sống tới khi ngắt kết nối hoặc giới hạn 24 giờ của AWS; TTL 120 giây không tự đóng socket cũ. Wire chỉ có metadata, và API REST không cho session đã thu hồi đọc nội dung.

Để chạy test authorizer và kiểm tra template mà không gọi AWS:

```sh
node --test infrastructure/chat/authorizer.test.cjs
node infrastructure/chat/render-stack.mjs > /tmp/engineering-chat-stack.json
cfn-lint /tmp/engineering-chat-stack.json  # nếu đã cài cfn-lint
```

## Theo dõi và dọn tài nguyên

- Xem CloudWatch `AWS/AppSync`, dimension `EventAPIId`, và cảnh báo `5XXError` của stack. Đối chiếu với outbox retry log của backend. Log group Lambda tự hết hạn sau 7 ngày. Cảnh báo mặc định không tự gửi notification; thêm SNS riêng nếu sandbox cần.
- Có thể phát sinh phí AppSync theo lượt xử lý event, lượt phát tới subscriber và thời lượng kết nối; mỗi tin nhắn phát một lần cho mỗi người nhận. Lambda chạy lúc connect/subscribe, và Secrets Manager, CloudWatch, hạ tầng chạy ứng dụng cũng có thể tính phí. Đặt ngân sách, giữ nhóm nhỏ khi kiểm thử và xem [AWS AppSync pricing](https://aws.amazon.com/appsync/pricing/) trước khi deploy.
- Khi hoàn tất, tắt worker/backend sandbox, tháo output policy khỏi execution role rồi chạy `aws cloudformation delete-stack --stack-name "$stack" --profile "$AWS_PROFILE" --region "$AWS_REGION"` và `aws cloudformation wait stack-delete-complete` với cùng stack/profile/region. Sau khi xác nhận xóa stack, dọn kho secrets và hạ tầng ứng dụng đã tạo riêng cho sandbox. Không xóa tài nguyên dùng chung.
