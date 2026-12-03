# Bảo mật

Tóm tắt các lớp bảo vệ của hệ thống và những việc cần làm khi đưa lên máy chủ thật.

## Đã có trong mã nguồn

| Mối đe doạ | Cách xử lý |
|---|---|
| Dò mật khẩu, spam | Giới hạn số lần gọi: đăng nhập tối đa 8 lần sai / 15 phút cho mỗi email (và 30 lần / IP), đăng ký 10 / giờ, quên mật khẩu 8 / 15 phút, toàn API 600 / phút / IP |
| Dò email có tài khoản hay không | Đăng nhập luôn báo cùng một câu, thời gian phản hồi như nhau; xin mã quên mật khẩu phản hồi giống nhau cho email lạ và email thật |
| Mật khẩu yếu | Từ 8 ký tự, có cả chữ và số, không thuộc danh sách phổ biến, tối đa 72 ký tự (áp dụng đăng ký, đổi mật khẩu, quên mật khẩu, admin tạo/sửa người dùng) |
| Token bị lộ sau khi đổi mật khẩu | Đổi hoặc đặt lại mật khẩu thì mọi token cũ hết hiệu lực. JWT ghim thuật toán HS256, hạn 1 ngày |
| Tải lên file độc hại | Chỉ JPG/PNG: kiểm tra đuôi, loại file và **nội dung thật** (chữ ký file); đuôi lưu theo loại ảnh đã kiểm tra, không lấy từ client; tối đa 5 MB |
| XSS qua file tải lên | Thư mục `/uploads` chỉ phục vụ `.jpg/.jpeg/.png`, kèm `X-Content-Type-Options: nosniff` |
| Trang web lạ gọi API | CORS chỉ cho phép `CLIENT_URL` |
| Clickjacking, đoán kiểu nội dung | Tiêu đề `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, CSP cho API, HSTS khi `NODE_ENV=production` |
| Lộ chi tiết lỗi | Lỗi máy chủ chỉ trả câu chung; chi tiết lỗi của admin chỉ hiện khi không chạy production |
| Dữ liệu đơn hàng bẩn | Kiểm tra kiểu, độ dài, số điện thoại, địa chỉ khi đặt hàng; email đơn hàng đã escape HTML |
| Lộ mã quên mật khẩu | Mã chỉ trả thẳng về màn hình khi chủ động đặt `ALLOW_DEV_CODES=true` (mặc định tắt) |
| Thư viện có lỗ hổng | Đã cập nhật; còn 2 cảnh báo mức vừa của `uuid` (do `sequelize`), không bị khai thác qua mã nguồn này |
| Chiếm quyền | Vai trò kiểm tra lại từ database ở mỗi yêu cầu; tài khoản tự đăng ký luôn là khách; VNPAY kiểm tra chữ ký HMAC-SHA512 |

## Cần làm khi chạy thật

1. **Thu hồi mật khẩu ứng dụng Gmail** đã từng dán vào cuộc trò chuyện, tạo cái mới và chỉ để trong `backend/.env` (file này đã được git bỏ qua).
2. Đặt `JWT_SECRET` ngẫu nhiên dài (xem `.env.example`), `NODE_ENV=production`, `CLIENT_URL` đúng tên miền thật.
3. Chạy sau **HTTPS** (Nginx, Caddy hoặc dịch vụ hosting). Không chạy HTTP thuần ngoài Internet.
4. **Database:** tạo tài khoản riêng có mật khẩu cho ứng dụng thay vì `root` không mật khẩu; chỉ cho MariaDB nghe ở `127.0.0.1`.
5. Điền `VNP_TMNCODE`, `VNP_HASHSECRET` thật và đặt `VNPAY_DEMO=false`.
6. Đổi mật khẩu tài khoản mẫu `admin@local.test` và `user@local.test` (hoặc xoá) trước khi mở ra ngoài.
7. Giới hạn số lần gọi hiện lưu trong bộ nhớ một máy chủ. Nếu chạy nhiều máy chủ, thay bằng Redis.

## Hạn chế đã biết

- Token đăng nhập lưu ở `localStorage` của trình duyệt (dễ bị đánh cắp nếu có lỗ hổng XSS). Giao diện React đã tránh `innerHTML` nên rủi ro thấp; chuyển sang cookie `HttpOnly` là hướng nâng cấp tiếp theo.
- Frontend chưa có Content-Security-Policy; nên thêm ở máy chủ web khi triển khai.
- Chưa có xác thực hai bước và chưa có nhật ký kiểm toán thao tác admin.

Phát hiện lỗ hổng: báo riêng cho chủ cửa hàng, không đăng công khai.
