# Backend Java (Spring Boot + H2)

Bản backend thứ hai của LIU TIU DIU, **cùng API** với bản Node.js trong `../backend`, nên frontend React dùng nguyên,
chỉ đổi địa chỉ server. Dữ liệu lưu bằng **H2** (một file, không cần cài MariaDB).

## Chạy

Từ thư mục gốc (cạnh `start-local.bat`): bấm đúp **`start-local-java.bat`**, hoặc

```powershell
./start-local.ps1 -Java        # Spring Boot + H2, cổng 5001, frontend tự trỏ sang đây
./start-local.ps1              # quay lại bản Node + MariaDB, cổng 5000
```

Chạy riêng backend: `mvn spring-boot:run` (cần JDK 17 và Maven; thư viện tải về `D:\maven-repo`, xem `.mvn/maven.config`).

## Xem và sửa dữ liệu H2

Mở http://localhost:5001/h2-console rồi nhập:

| Ô | Giá trị |
|---|---|
| JDBC URL | `jdbc:h2:file:./data/shopdb;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;MODE=MySQL;IGNORECASE=TRUE` |
| User Name | `sa` |
| Password | để trống |

Dữ liệu nằm ở `data/shopdb.mv.db`. Xoá thư mục `data/` rồi chạy lại là có database mới, tự nạp
tài khoản mẫu và 66 sản phẩm.

Tài khoản mẫu (mật khẩu `password123`): `admin@local.test` (quản trị), `user@local.test` (khách).

## Cấu hình

Đọc chung `../backend/.env`: `JWT_SECRET`, `SMTP_*` (Gmail), `VNP_*` / `VNPAY_DEMO`, `OLLAMA_*`.
Nhờ dùng chung `JWT_SECRET`, token đăng nhập của hai bản dùng được cho nhau.
Ảnh dùng chung thư mục `../backend/src/uploads`.

Thêm trong `application.properties`: `JAVA_PORT` (mặc định 5001), `CLIENT_URL` (mặc định http://localhost:5173).

## Cấu trúc

```
src/main/java/com/liutiudiu/shop/
  config/   Auth (JWT + BCrypt), Uploads (lưu ảnh), VnpayConfig, WebConfig
  db/       Db (truy cập H2), Seeder (dữ liệu mẫu)
  service/  đơn hàng, giỏ hàng, đánh giá, khuyến mãi, gợi ý, email
  service/ai/  Ollama, bộ lọc tiếng Việt, tìm kiếm, chat, công cụ admin
  web/      các controller REST (/api/...)
src/main/resources/  schema.sql, products.json, promotions.json, vnpay-demo.html
```

## Khác với bản Node

- Hai bản có **database riêng**: đơn hàng, tài khoản tạo ở bản này không có ở MariaDB và ngược lại.
- Giá sản phẩm, mô tả mặc định lấy từ `products.json` (mô tả đã sửa trong MariaDB không được chép sang).
- Khuyến mãi đọc từ `promotions.json` (bản sao của `backend/src/config/promotions.js`), sửa ở cả hai nơi nếu đổi lịch.
