# ReDoc CE

Phiên bản: **3.3.0**. Nguồn: [gói npm redoc@3.3.0](https://www.npmjs.com/package/redoc/v/3.3.0), file `package/bundles/redoc.standalone.js`.
Giấy phép MIT: `LICENSE.redoc`.

Bundle được lưu nén để giảm kích thước repo. Dockerfile giải nén khi build; trình duyệt tải bundle từ Nginx thay vì CDN.

SHA-256 của bundle sau giải nén: `c27c560ea76b4ce81a5731b15fdf7d83c10643640b3929cb719e66807f464524`.

Khi nâng phiên bản, đối chiếu SHA-512 của tarball với `dist.integrity` trên npm, cập nhật bundle và giấy phép từ cùng tarball, rồi chạy lại ReDoc với các request ngoài localhost bị chặn:

```sh
tarball=redoc-3.3.0.tgz
tar -xOf "$tarball" package/bundles/redoc.standalone.js | gzip -n -9 > redoc.standalone.js.gz
tar -xOf "$tarball" package/LICENSE > LICENSE.redoc
gzip -dc redoc.standalone.js.gz | sha256sum
```

Từ thư mục `applications/`, dùng `docker compose up -d --build api-docs` để cài bundle mới vào image.
