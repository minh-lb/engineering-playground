# Kiểm thử nhật ký hoạt động

| File | Kịch bản và đầu ra mong đợi |
| --- | --- |
| `audit-access.spec.ts` | Khách bị chặn (401); đăng nhập lỗi không ghi thông tin nhập; tài khoản SSO thường bị chặn cả trang và API (403); đăng xuất lưu đúng actor. |
| `audit-session-outage.spec.ts` | Backend tạm ngừng: giữ URL nhật ký, báo lỗi phiên thay vì bắt đăng nhập lại, không lộ dữ liệu; tải lại sau hồi phục. |
| `audit-query.spec.ts` | Tra cứu theo ID và tên sự kiện, phân trang phía máy chủ; mở chi tiết xem giá trước/sau; không lưu văn bản tự do; xóa sản phẩm không xóa lịch sử. |
| `audit-transaction.spec.ts` | Ép insert log SUCCESS lỗi trên một sản phẩm trong DB test: API trả 503, giá giữ nguyên và chỉ có một FAILURE cùng mã truy vết. |

Chạy `npm ci && npm test -- audit-browser` trong `tests/` khi stack đã sẵn sàng. Test transaction chỉ chạy với cơ sở dữ liệu **cô lập và có thể bỏ đi**, qua `AUDIT_ASSERT_COMPOSE=1` trong CI, hoặc `AUDIT_ASSERT_NATIVE=1` với `psql` trỏ đúng database thử nghiệm.

Ca tạm dừng backend dùng `AUTH_VERIFY_COMPOSE_OUTAGE=1` và chạy trên stack CI dành riêng cho kiểm thử.
