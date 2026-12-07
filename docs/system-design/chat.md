# Thiết kế Chat realtime

PostgreSQL giữ dữ liệu chính thức. NestJS kiểm tra phiên đăng nhập, quyền thành viên và quyền chủ nhóm cho mọi truy vấn REST. Next.js dùng React Query để tải dữ liệu. AWS AppSync Events chỉ báo rằng dữ liệu đã đổi; trình duyệt phải tải lại nội dung từ REST.

```mermaid
flowchart LR
    UI["Next.js · React Query"]
    REST["NestJS · Chat REST"]
    PG[("PostgreSQL · Chat + outbox")]
    Worker["NestJS · Outbox worker"]
    AppSync["AWS AppSync Events"]
    Lambda["Lambda authorizer"]
    UI -->|"Session cookie · dữ liệu và vé realtime"| REST
    REST -->|"Giao dịch"| PG
    Worker -->|"Đọc, kiểm tra và đánh dấu outbox"| PG
    Worker -->|"Publish HTTPS · IAM / SigV4"| AppSync
    UI -->|"Connect và subscribe · vé ngắn hạn"| AppSync
    AppSync -->|"Authorize connect / subscribe"| Lambda
    Lambda -->|"HTTPS · xác minh vé và phiên"| REST
    AppSync -->|"WebSocket · chỉ metadata"| UI
```

## Chat cá nhân và nhóm

```mermaid
sequenceDiagram
    participant A as Trình duyệt người gửi
    participant API as NestJS
    participant PG as PostgreSQL
    participant W as Outbox worker
    participant E as AppSync Events
    participant B as Trình duyệt người nhận

    B->>API: Xin vé realtime qua phiên đăng nhập
    B->>E: Kết nối và subscribe /chat/{userId}
    A->>API: Tạo cuộc trò chuyện cá nhân hoặc nhóm
    alt Chat cá nhân
        API->>PG: Chuẩn hóa và lấy hoặc tạo cặp người dùng duy nhất
    else Chat nhóm
        API->>PG: Tạo nhóm cùng OWNER và các MEMBER
    end
    A->>API: Gửi văn bản cùng clientMessageId
    API->>PG: Khóa cuộc trò chuyện, kiểm tra quyền, lưu tin và các dòng outbox
    PG-->>API: Commit
    API-->>A: Tin nhắn đã lưu
    W->>PG: Chọn sự kiện đến hạn, kiểm tra lại quyền và lần tham gia
    W->>E: Publish metadata lên channel từng người còn quyền
    E-->>B: message.created
    B->>API: Tải dữ liệu theo quyền hiện tại
```

Trình duyệt chỉ dùng một channel cá nhân, `/chat/{userId}`, cho cả hai kiểu chat. Với nhóm có N thành viên, một tin có tối đa N lượt publish tính cả người gửi (để đồng bộ các tab). Giới hạn nhóm mặc định 20 thành viên, cấu hình qua `CHAT_MAX_MEMBERS`; tăng giới hạn cũng làm tăng số dòng outbox, lượt publish và chi phí AWS. Subscribe wildcard và publish từ trình duyệt không được phép.

Giữ REST thay vì chuyển sang GraphQL subscriptions để dùng chung quy tắc phân quyền và phân trang sẵn có. AppSync Events chịu trách nhiệm WebSocket và fan-out; không giữ lịch sử, không đảm bảo chính xác một lần và không thay thế truy vấn PostgreSQL.

## Thành viên và race condition

| Hành động | OWNER | MEMBER | Người ngoài / đã rời |
| --- | --- | --- | --- |
| Xem nhóm, danh sách thành viên, lịch sử; gửi/đọc | Có | Có | Không |
| Đổi tên, thêm/xóa thành viên, chuyển quyền | Có | Không | Không |
| Tự rời | Chỉ khi không còn người khác | Có | Không |

```mermaid
sequenceDiagram
    participant O as OWNER hoặc thành viên tự rời
    participant N as NestJS
    participant P as PostgreSQL
    participant U as Trình duyệt bị ảnh hưởng
    O->>N: Thêm, xóa, tự rời hoặc chuyển quyền
    N->>P: Khóa cùng dòng cuộc trò chuyện như thao tác gửi
    alt Thêm mới hoặc thêm lại
        N->>P: Đặt mốc tham gia sau tin cuối và reset mốc đọc
    else Xóa hoặc rời
        N->>P: Đánh dấu đã rời, thêm sự kiện thu hồi không có nội dung
    else Chuyển quyền
        N->>P: Đổi hai vai trò trong cùng giao dịch
    end
    P-->>N: Commit cùng outbox
    N-->>U: Qua realtime hoặc đồng bộ REST, cập nhật quyền
```

- Hai việc gửi và thay đổi thành viên xếp thứ tự trên cùng khóa. Nếu gửi xảy ra trước khi thêm người, tin đó nằm ngoài phạm vi của người mới. Nếu thao tác rời hoàn tất trước, người đó không được thêm vào danh sách nhận.
- Mỗi lần tham gia có một phiên bản riêng. Trước khi publish hoặc retry, worker đối chiếu phiên bản của người nhận với trạng thái hiện tại để bỏ sự kiện từ lần tham gia cũ. Event thu hồi dùng quy tắc riêng, chỉ cần báo thay đổi quyền; không mang nội dung.
- Không thể thu hồi gói WebSocket đã được gửi đi. Gói liên quan quyền truy cập chỉ mang metadata; REST kiểm tra lại quyền trước khi cấp nội dung. Giao diện loại bỏ dữ liệu khỏi bộ nhớ khi biết đã mất quyền.

## Phiên đăng nhập và thông tin được phép truyền

- Backend xác định người gửi từ phiên ứng dụng, không tin ID người gửi trong body. Vé realtime dùng chữ ký HS256, sống 120 giây và kiểm tra issuer, audience, người dùng và phiên. Lambda không cache kết quả và gọi HTTPS về NestJS để xác minh vé cùng phiên hiện tại, dùng bí mật riêng cho lời gọi này. Lambda chỉ cho CONNECT và SUBSCRIBE đúng channel cá nhân.
- Phiên hết hạn hoặc bị thu hồi không cấp vé mới; trình duyệt làm mới vé và kết nối trước khi hết hạn, đóng kết nối và xóa dữ liệu chat khi đăng xuất. Không coi việc hết hạn vé hoặc thu hồi phiên là cơ chế tự ngắt tức thời mọi socket đã được AppSync chấp nhận. Yêu cầu REST vẫn phải qua xác thực; sự kiện không mang nội dung.
- Chỉ vai trò IAM của backend được publish lên namespace chat. Không đặt API key/credential AWS trong frontend. Không ghi nội dung tin, vé realtime hoặc bí mật vào Audit Log hay CloudWatch.

## Sự kiện, retry và đồng bộ

Event có `eventId`, `type`, `conversationId`, `occurredAt` và metadata tối thiểu. Các loại: `message.created`, `conversation.created`, `conversation.updated`, `conversation.read`, `member.added`, `member.removed`, `member.role_changed`. Không đưa nội dung tin nhắn, thông tin phiên hoặc email vào event.

- Worker gửi sau commit. Lỗi tạm thời giữ sự kiện trong outbox và hẹn lần thử tiếp; lỗi gửi không rollback tin đã lưu. Nếu publish thành công nhưng đánh dấu chưa kịp lưu, sự kiện có thể đến lại.
- Trình duyệt coi sự kiện là tín hiệu tải lại, không ghép nội dung từ WebSocket. Khi subscribe lần đầu, kết nối lại hoặc lấy vé mới, tải lại danh sách, unread và tin đang mở. Hợp nhất kết quả theo ID ổn định để không hiển thị trùng khi event đến sai thứ tự, gửi lại hoặc nhiều tab cùng mở.
- Tin nhắn có thứ tự tăng theo từng cuộc trò chuyện. Lịch sử dùng cursor, còn mốc đã đọc chỉ tiến lên và chỉ áp dụng cho tin trong phạm vi thành viên hiện tại.

## Chạy local và nghiệm thu

Compose và CI mặc định dùng chế độ local, không cần credential AWS hoặc LocalStack auth token. Chế độ này đồng bộ qua REST (khoảng 1,25 giây giữa các lần kiểm tra) và không chứng minh giao thức WebSocket, IAM hay Lambda authorizer. LocalStack S3 đang dùng cho Catalog không đồng nghĩa với việc môi trường hiện tại có [AppSync Events](https://docs.localstack.cloud/aws/services/appsync/).

Dùng [hướng dẫn AWS sandbox](chat-aws.md) để kiểm tra AppSync thật: hai phiên trình duyệt chat cá nhân, ba tài khoản chat nhóm, đăng nhập lại/kết nối lại, phân tách channel, thu hồi quyền và lỗi publish. Chỉ chạy sau khi có môi trường AWS được phép sử dụng. Xem thêm [giao thức WebSocket](https://docs.aws.amazon.com/appsync/latest/eventapi/event-api-websocket-protocol.html) và [cấu hình xác thực](https://docs.aws.amazon.com/appsync/latest/eventapi/configure-event-api-auth.html) của AWS.
