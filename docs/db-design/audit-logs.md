# audit_logs

Bảng append-only ở tầng API. `user_id` giữ giá trị lịch sử thay vì khóa ngoại (xóa người dùng không thay đổi log). Tương tự, `resource_id` là định danh lịch sử. `created_at` dùng `timestamptz`; API trả ISO 8601 UTC. Các index bắt đầu bằng thời gian hoặc bắt đầu bằng user/module/action/status rồi đến thời gian và ID. Cặp thời gian và ID tạo thứ tự phân trang xác định.

Xem [ERD và từ điển các cột](../db-design.md) và [chính sách ghi/đọc](../system-design/audit-log.md).

`event_name` là tên thao tác ổn định (ví dụ `UpdateProduct`), được hỗ trợ bởi index phân trang riêng. Bản ghi tạo trước migration này giữ `NULL`; không suy đoán dữ liệu lịch sử. API trả `eventSource` từ cột `module` (dạng chữ thường).
