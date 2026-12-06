# Kiểm thử quản lý sản phẩm và danh mục

Chạy stack bằng `cd applications && docker compose up -d --build --wait`. Sau đó, từ gốc repo:

```sh
npm --prefix tests ci
npm --prefix tests exec -- playwright install chromium
npm --prefix tests test -- catalog-browser
```

Thêm `CATALOG_ASSERT_COMPOSE=1` trước lệnh test để đối chiếu trực tiếp metadata PostgreSQL và object LocalStack. CI luôn bật chế độ này. Mỗi file chạy một kịch bản:

- **catalog-crud**: (1) Tạo và sửa danh mục trong modal; (2) tạo và sửa sản phẩm từ bảng; (3) xem trước, tải hai ảnh và đổi ảnh đại diện trong modal chi tiết; (4) kiểm tra không xóa được danh mục đang dùng; (5) xóa ảnh, sản phẩm rồi danh mục. Mong đợi: giao diện và dữ liệu nhất quán sau mỗi thao tác.
- **catalog-api-storage**: (1) Tạo dữ liệu riêng; (2) từ chối cả lô có ảnh sai, chấp nhận hai ảnh hợp lệ; (3) đối chiếu byte tải về, kiểm tra quyền và object key; (4) xóa ảnh đại diện, kiểm tra ảnh còn lại được chọn và object cũ được dọn.
- **product-list-query**: (1) Tìm theo tên và chuyển trang; (2) kết hợp danh mục/trạng thái và quay về trang 1; (3) tìm chính xác dữ liệu qua SKU và đối chiếu trạng thái trống.
- **category-list-query**: (1) Tìm theo mô tả và chuyển trang; (2) bật từng bộ lọc Có/Chưa có sản phẩm, kiểm tra tổng và các dòng hiển thị.
