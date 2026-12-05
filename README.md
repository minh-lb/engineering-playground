# engineering-playground

## Chạy local với Docker Compose

```sh
cd applications
docker compose up -d --build --wait
```

| Service | Địa chỉ mặc định |
| --- | --- |
| Frontend Next.js | http://localhost:3000 |
| Backend NestJS | http://localhost:8080 (trả về `Hello World!` ở `GET /`) |
| ReDoc | http://localhost:8081 |
| Swagger UI | http://localhost:8082 |

Frontend và backend chạy ở chế độ phát triển, chỉ công bố cổng lên loopback của máy host. Sửa `frontend-nextjs/app/`, `frontend-nextjs/public/` hoặc `backend-nestjs/src/` không cần build lại image. Khi sửa dependency, cấu hình hoặc các file không được mount, chạy lại `docker compose up -d --build --wait`.

Xem log: `docker compose logs -f frontend-nextjs backend-nestjs`. Dừng các service: `docker compose down`.

Backend hiện là ứng dụng khởi tạo; các API CRUD trong bộ tài liệu mẫu chưa có handler tương ứng.
