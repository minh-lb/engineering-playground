# Bảng `migrations`

TypeORM tự tạo và quản lý bảng này để biết những migration nào đã chạy. Không dùng bảng này để lưu dữ liệu nghiệp vụ.

| Cột | Kiểu PostgreSQL | Dùng để làm gì và vì sao chọn kiểu |
| --- | --- | --- |
| `id` | `integer` · PK, tự tăng | ID bản ghi lịch sử. TypeORM dùng dãy số tăng dần để sắp thứ tự bản ghi và xác định bản ghi chạy gần nhất. |
| `timestamp` | `bigint` | Mốc phiên bản lấy từ hậu tố số trong tên class migration, không phải thời điểm thực chạy. Giá trị 13 chữ số không vừa `integer` 32 bit. |
| `name` | `varchar` | Tên class migration để so khớp các migration đã chạy. Kiểu chuỗi biến độ dài không áp giới hạn riêng. |

Nguồn: [MigrationExecutor của TypeORM 0.3.31](https://github.com/typeorm/typeorm/blob/0.3.31/src/migration/MigrationExecutor.ts) và [ánh xạ kiểu PostgreSQL](https://github.com/typeorm/typeorm/blob/0.3.31/src/driver/postgres/PostgresDriver.ts) · PostgreSQL 18: [số nguyên](https://www.postgresql.org/docs/18/datatype-numeric.html), [chuỗi](https://www.postgresql.org/docs/18/datatype-character.html).

[← Tổng quan cơ sở dữ liệu](../db-design.md)
