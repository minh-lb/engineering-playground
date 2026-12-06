# Thiết kế Audit Log

1. Điểm vào được đánh dấu theo từng nghiệp vụ, tạo mã truy vết ngẫu nhiên phía máy chủ và chỉ nhận danh tính đã kiểm chứng.
2. Ghi SUCCESS bằng cùng EntityManager và transaction với thay đổi PostgreSQL. Nếu insert log lỗi, transaction nghiệp vụ rollback và API không trả thành công. S3 dùng cơ chế đặt chỗ dọn ảnh hiện có khi transaction ảnh rollback.
3. Nghiệp vụ thất bại ghi FAILURE bằng transaction độc lập sau khi rollback. Chỉ lưu mã lỗi biết trước hoặc mã chung; nếu PostgreSQL không thể ghi FAILURE, phát sự kiện lỗi vận hành có mã truy vết, không in payload hoặc stack DB. Cần cảnh báo vận hành cho sự kiện này. Hệ thống không hứa lưu được log khi chính DB ngừng hoạt động.
4. API đọc dùng cùng phiên ứng dụng, kiểm tra lại quyền ở mọi yêu cầu. `AUDIT_READER_EMAILS` là danh sách email đã xác minh, phân cách dấu phẩy, mặc định rỗng. Compose cấp quyền cho tài khoản demo đã seed; chỉ dùng cấu hình đó cho môi trường học tập.
5. Mặc định giữ lịch sử cho đến khi có quy trình lưu trữ/xóa có kiểm soát. Không xóa dây chuyền. Trước khi dùng production cần đặt chính sách thời hạn, lưu trữ, sao lưu và giám sát lỗi ghi phù hợp.

Không thu body, cookie, URL hoặc query gốc, header xác thực, IP chuyển tiếp, chuỗi user-agent tùy ý, mô tả/tên/SKU tự do hoặc object key. Snapshot chỉ gồm các thuộc tính hữu hạn/có kiểu rõ (ngôn ngữ, mã danh mục, giá, trạng thái và metadata ảnh), cùng dấu hiệu thay đổi cho trường văn bản. Định danh actor là bí danh dựa trên UUID, không chứa email.

Yêu cầu bị chặn trước khi vào nghiệp vụ (ví dụ sai Origin, chưa xác thực hoặc vượt giới hạn thu nhận toàn cục ở các endpoint auth công khai) không tạo log nghiệp vụ mới. Dùng giới hạn độc lập ở ingress cho môi trường công khai; các ngân sách thu nhận cục bộ không thay thế kiểm soát lưu lượng triển khai thật. Thử đăng nhập đã được nhận nhưng sai thông tin vẫn ghi FAILURE.
