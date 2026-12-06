# Thiết kế Audit Log

Audit Log lấy mẫu từ [bản ghi sự kiện AWS CloudTrail](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-event-reference-record-contents.html): nguồn, tên thao tác, danh tính, tài nguyên, kết quả và mã truy vết. Đây là nhật ký nghiệp vụ của ứng dụng, không gửi dữ liệu lên AWS và không sao chép định dạng CloudTrail.

| Khái niệm | Trường của ứng dụng |
| --- | --- |
| Event ID / Event Time | `id` / `createdAt` (UTC) |
| Event source / Event name | `eventSource` (`auth` hoặc `catalog`) / `eventName` (ví dụ `PasswordLogin`, `CompleteSso`, `UpdateProduct`) |
| User identity / Resources | ID tài khoản đã xác minh hoặc null / loại và ID đối tượng |
| Request ID / Error code | `requestId` do server sinh / mã lỗi an toàn nếu thất bại |
| Thay đổi nghiệp vụ | `oldValues` / `newValues` giới hạn theo allowlist |

## Luồng ghi sự kiện

```mermaid
flowchart TD
    UI["Người dùng thao tác trên frontend"] --> ENTRY["API NestJS: guard xác thực / kiểm tra quyền nếu cần"]
    ENTRY -->|"Được chuyển tiếp"| GLOBAL["Audit interceptor toàn cục: phân loại theo method và route template"]
    ENTRY -->|"Guard từ chối"| DENIED["Trả lỗi bảo vệ API; không phải nghiệp vụ được thực thi"]
    GLOBAL -->|"Đọc thông thường"| READ["Chạy handler, không tạo sự kiện"]
    GLOBAL -->|"Ghi chưa phân loại"| BLOCK["Từ chối trước handler; báo thiếu chính sách"]
    GLOBAL -->|"Nghiệp vụ đã phân loại"| SCOPE["Tạo requestId và phạm vi sự kiện; dùng actor đã xác minh"]
    SCOPE --> HANDLER["Controller gọi nghiệp vụ như bình thường"]
    HANDLER -->|"Thay đổi PostgreSQL"| TX["Cùng transaction: lưu dữ liệu và log SUCCESS với snapshot đã lọc"]
    TX -->|"Commit OK"| SUCCESS["Trả kết quả cho frontend"]
    TX -->|"Lỗi dữ liệu hoặc lỗi insert SUCCESS"| ROLLBACK["Rollback dữ liệu và log SUCCESS"]
    HANDLER -->|"Lỗi nghiệp vụ trước transaction"| FAILURE["Ghi FAILURE riêng, chỉ lưu mã lỗi an toàn"]
    ROLLBACK --> FAILURE
    FAILURE -->|"Ghi được"| ERROR["Trả lỗi gốc đã xử lý, hoặc chuyển hướng lỗi SSO"]
    FAILURE -->|"DB không ghi được"| ALERT["Phát tín hiệu vận hành kèm requestId, không in payload"]
    ALERT --> ERROR
    HANDLER -->|"Bị chặn lúc tiếp nhận hoặc không có thay đổi"| NOEVENT["Không ghi log nghiệp vụ; ví dụ sai Origin hoặc logout khi hết phiên"]
```

Interceptor đăng ký một lần qua `APP_INTERCEPTOR`. Controller không cần decorator hoặc lệnh gọi để mở scope. Chính sách ở `audit-policy.ts` tự nhận các route CRUD theo quy ước của Catalog; endpoint đặc thù như SSO hoặc đổi ảnh đại diện có tên sự kiện riêng. Route ghi mới chưa có chính sách bị chặn để không bỏ sót âm thầm. Route GET phải chỉ đọc, trừ các điểm vào OAuth/SSO đã phân loại rõ.

Repository cung cấp snapshot ngay tại transaction, nơi đọc được dữ liệu cũ đã khóa và dữ liệu mới chính xác. Không suy ra SUCCESS từ HTTP 2xx. Khi bổ sung một biến đổi dữ liệu mới, dùng cùng điểm ghi `AuditWriter.success(manager, change)` trong transaction của module và thêm kiểm thử. Với cập nhật ảnh, cơ chế đặt chỗ hiện có dọn object S3 nếu metadata rollback. Chuyển hướng đến Keycloak thành công chưa phải đăng nhập; chỉ callback xác thực và tạo phiên thành công mới tạo SUCCESS.

## Luồng tra cứu và bộ lọc frontend

```mermaid
sequenceDiagram
    actor Admin as Quản trị viên
    participant Web as Frontend Next.js
    participant API as NestJS Audit API
    participant DB as PostgreSQL
    Admin->>Web: Mở Nhật ký hoạt động
    Web->>API: Kiểm tra phiên trên server
    alt Không kiểm tra được phiên do backend tạm ngừng
        API-->>Web: Kiểm tra phiên không khả dụng
        Web-->>Admin: Báo tải lại và ẩn dữ liệu, không chuyển về đăng nhập
    else Không có quyền đọc
        API-->>Web: Phiên không có quyền hoặc không hợp lệ
        Web-->>Admin: Ẩn menu và chuyển hướng nếu vào URL trực tiếp
    else Có quyền đọc
        Admin->>Web: Đặt bộ lọc rồi bấm Áp dụng
        Web->>API: React Query gọi API danh sách qua SDK
        API->>API: Kiểm tra lại phiên, quyền và bộ lọc
        API->>DB: Tính tổng và đọc trang đã lọc, mới nhất trước
        DB-->>API: Tổng số và các bản ghi trên trang
        API-->>Web: Dữ liệu, kết quả rỗng hoặc mã lỗi
        Web-->>Admin: Hiện bảng, trạng thái rỗng hoặc Thử lại
        Admin->>Web: Mở Chi tiết một bản ghi
        Web->>API: Gọi chi tiết theo ID sự kiện
        API->>API: Kiểm tra lại quyền
        API->>DB: Đọc một bản ghi
        API-->>Web: Nguồn, tên sự kiện, mã truy vết và snapshot
        Web-->>Admin: So sánh dữ liệu trước/sau
    end
```

Bảng dùng ba cột thông tin (Thời gian, Người thực hiện, Nội dung) và cột Hành động mở chi tiết. Nội dung được dịch từ trường sự kiện và kết quả, không hiển thị payload của request. Frontend hỗ trợ lọc theo **Tên sự kiện** chính xác (ví dụ `UpdateProduct`), module, thao tác, trạng thái, ID người dùng, khoảng thời gian và tìm theo mã đối tượng/người dùng. Các điều kiện kết hợp theo AND. Khi áp dụng/xóa bộ lọc, trang quay về 1; bộ lọc được xử lý tại server. Backend vẫn trả 401/403 nếu gọi API trực tiếp mà thiếu phiên/quyền.

## Dữ liệu, phân quyền và vận hành

- `AUDIT_READER_EMAILS` là danh sách email đã xác minh, phân cách dấu phẩy, mặc định rỗng ngoài Compose. Compose chỉ cấp quyền cho tài khoản demo dùng để học.
- Không thu body, cookie, URL hoặc query gốc, header xác thực, IP chuyển tiếp, user-agent tùy ý, mô tả/tên/SKU tự do hoặc object key. Chỉ ghi snapshot theo allowlist, tên sự kiện định trước và UUID/bí danh do server xác định.
- Yêu cầu bị chặn trước khi vào nghiệp vụ (sai Origin, vượt giới hạn thu nhận auth, chưa xác thực) không tạo log nghiệp vụ mới. Đăng nhập đã được nhận nhưng sai thông tin vẫn ghi FAILURE.
- Bản ghi cũ trước khi có trường `eventName` giữ nguyên; không gán tên đoán cho log SSO/ảnh cũ. Bỏ lọc **Tên sự kiện** để thấy cả lịch sử cũ.
- Giữ lịch sử độc lập với dữ liệu gốc, không mở API sửa/xóa hoặc export. Khi triển khai công khai cần bổ sung giới hạn ingress, chính sách lưu giữ và giám sát tín hiệu lỗi ghi log; không thể bảo đảm một bản ghi FAILURE trong PostgreSQL nếu chính DB không khả dụng.
