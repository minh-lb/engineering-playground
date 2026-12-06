# Kịch bản E2E đăng nhập

Chạy trên stack Docker Compose với tài khoản demo trong [README](../../README.md#đăng-nhập-thử). Mỗi hàng ghi điều cần làm và kết quả mà Playwright kiểm tra. HTTP 401 nghĩa là yêu cầu không được xác thực.

## Email, mật khẩu và đăng xuất

[Test Playwright](./password-login.spec.ts)

| Bước | Thao tác | Kết quả mong đợi |
| --- | --- | --- |
| 1 | Mở bảng điều khiển khi chưa đăng nhập | Chuyển về trang đăng nhập (`/login`). |
| 2 | Nhập sai mật khẩu rồi bấm Đăng nhập | Ứng dụng từ chối (HTTP 401) và vẫn ở trang đăng nhập. |
| 3 | Nhập đúng mật khẩu rồi bấm Đăng nhập | Mở `/dashboard` và thấy tiêu đề **Bảng điều khiển**. |
| 4 | Kiểm tra hồ sơ và cookie của phiên vừa tạo | API trả đúng email. Cookie không đọc được bằng JavaScript và không được gửi sang Keycloak. |
| 5 | Tải lại bảng điều khiển, rồi để dịch vụ đăng xuất trả lỗi | Trang và phiên vẫn hoạt động; có thể thử lại. |
| 6 | Thử lại với backend thật | Về `/login`; cookie bị xóa, phiên cũ bị từ chối (HTTP 401), trang riêng tư không mở được. |

## Đăng nhập Keycloak và dùng lại hồ sơ

[Test Playwright](./keycloak-session.spec.ts)

| Bước | Thao tác | Kết quả mong đợi |
| --- | --- | --- |
| 1 | Chuẩn bị giữ lượt chuyển hướng từ Keycloak | Lượt chuyển hướng được giữ lại để trình duyệt khác thử trước; kết quả được kiểm tra ở bước 2. |
| 2 | Đăng nhập Keycloak trong trình duyệt ban đầu | Trình duyệt khác bị chuyển về trang báo lỗi SSO. Trình duyệt ban đầu vào bảng điều khiển và nhận đúng hồ sơ SSO. |
| 3 | Dùng lại liên kết trả về từ Keycloak đã được xử lý | Ứng dụng từ chối, kể cả khi có cookie tạm ban đầu. Trình duyệt khác vẫn chưa có phiên (HTTP 401). |
| 4 | Đăng nhập Keycloak trong phiên trình duyệt khác | Vào được bảng điều khiển và nhận lại cùng ID người dùng. |

## Bảo vệ trang đăng nhập

[Test Playwright](./login-security-headers.spec.ts)

| Bước | Thao tác | Kết quả mong đợi |
| --- | --- | --- |
| 1 | Mở trang đăng nhập và kiểm tra chính sách bảo vệ | Trang tải thành công, không cho nhúng, không tự đoán loại nội dung, không gửi địa chỉ trang nguồn và không được lưu trong bộ nhớ đệm. |

## Từ chối lượt quay về từ Keycloak không hợp lệ

[Test Playwright](./invalid-sso-callback.spec.ts)

| Bước | Thao tác | Kết quả mong đợi |
| --- | --- | --- |
| 1 | Mở đường dẫn trả về từ Keycloak với dữ liệu không hợp lệ | Chuyển về trang đăng nhập với dấu hiệu lỗi SSO (`/login?error=sso`). |
| 2 | Kiểm tra phiên sau khi SSO thất bại | Ứng dụng báo chưa đăng nhập (HTTP 401). |

## Ngôn ngữ

| Kịch bản | Các bước chính | Kết quả mong đợi |
| --- | --- | --- |
| [Ngôn ngữ theo tài khoản](./account-language.spec.ts) | Đăng nhập, kiểm tra lưu thất bại không đổi ngôn ngữ, thử lại sang tiếng Anh, tải lại và đăng nhập từ phiên trình duyệt mới. Sau đó đăng nhập tài khoản Keycloak khác. | Tài khoản đã đổi giữ tiếng Anh; tài khoản Keycloak khác vẫn dùng tiếng Việt. Test trả tài khoản demo về tiếng Việt sau khi chạy. |
| [Ngôn ngữ trang đăng nhập và lỗi API](./login-language.spec.ts) | Mở trang đăng nhập, chọn English, rồi gửi thông tin đăng nhập sai với từng ngôn ngữ yêu cầu. | Giao diện chuyển sang tiếng Anh. API giữ cùng HTTP 401 và mã lỗi ở cả hai lần, nhưng nội dung thông báo theo từng ngôn ngữ. |

## Phục hồi khi phản hồi đăng nhập sai định dạng

[Kịch bản Playwright](./login-response-contract.spec.ts)

| Bước | Thao tác | Kết quả mong đợi |
| --- | --- | --- |
| 1 | Giả lập API báo thành công nhưng không trả hồ sơ hợp lệ. | Ứng dụng giữ trang đăng nhập, hiển thị lỗi và không mở trang riêng tư. |
| 2 | Bỏ giả lập và đăng nhập lại với backend thật. | Bảng điều khiển hiển thị. |

## Bố cục trang riêng tư

[Kịch bản Playwright](./private-layout.spec.ts)

| Bước | Thao tác | Kết quả mong đợi |
| --- | --- | --- |
| 1 | Mở Cài đặt khi chưa đăng nhập. | Chuyển về trang đăng nhập, không thấy thông tin tài khoản. |
| 2 | Đăng nhập và mở bảng điều khiển. | Thấy cờ + VI và icon tài khoản; email và nút đăng xuất không xuất hiện ngoài menu. |
| 3 | Rê chuột vào icon, rồi thử mở bằng Enter, di chuyển bằng phím mũi tên và đóng bằng Escape. | Dropdown có tên, email và mục Đăng xuất. Escape đóng menu và trả tiêu điểm về icon. |
| 4 | Chọn Cài đặt rồi quay lại Tổng quan. | Mỗi mục dẫn đến đúng trang và mục hiện tại được đánh dấu. |
| 5 | Mở trên thiết bị cảm ứng rộng 320 px và chạm vào icon tài khoản. | Tiêu đề và điều khiển cùng hàng, điều hướng ở hàng hai; menu mở và trang không cuộn ngang. |


## Validation form và lỗi đăng nhập

| Kịch bản | Các bước chính | Kết quả mong đợi |
| --- | --- | --- |
| [Validation form](./login-form-validation.spec.ts) | Gửi form trống; email chỉ có dấu cách, sai định dạng hoặc thiếu mật khẩu; nhập mật khẩu 130 byte rồi rút về 128 byte. | Các giá trị không hợp lệ báo lỗi ở trường, không gọi API. Đúng ngưỡng được gửi bằng Enter; bỏ khoảng trắng ngoài email nhưng giữ nguyên mật khẩu. |
| [Lỗi dịch vụ](./login-service-errors.spec.ts) | API trả 400/403/429/503 hoặc ngắt kết nối. | Thông báo phù hợp, không rời form, có thể gửi lại. |
| [Đang gửi](./login-pending.spec.ts) | Giữ phản hồi API, thử gửi lần nữa, sau đó trả lỗi. | Form khóa trong khi chờ, chỉ một yêu cầu được gửi, có thể thử lại sau lỗi. |
| [Loading và lỗi kiểm tra phiên](./private-loading-outage.spec.ts) | Dùng cookie thử, tạm dừng backend rồi vào Cài đặt; khôi phục backend và tải lại. | Loading không có dữ liệu riêng tư; timeout hiển thị lỗi. Sau khi phục hồi, phiên sai chuyển về đăng nhập. |

Chạy trường hợp tạm dừng backend trên stack Compose **dành riêng cho kiểm thử**: đặt `AUTH_VERIFY_COMPOSE_OUTAGE=1` trước lệnh chạy Playwright. CI đã bật sẵn. Không chạy trường hợp này trên một stack đang phục vụ người khác.
