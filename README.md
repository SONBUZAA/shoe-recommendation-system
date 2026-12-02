# LIU TIU DIU - web bán giày

Chạy tất cả trên máy: `..\start-local.ps1` (web http://localhost:5173, API http://localhost:5000).

## Cấu trúc

    backend/
      server.js, app.js      khởi động Express
      scripts/               seed.js (XOÁ và tạo lại database), apply-catalog.js, catalog.js, data/products.json
      src/config/            database, VNPay, promotions.js (lịch khuyến mãi)
      src/routes/            *.routes.js
      src/controllers/       nhận request, trả response
      src/services/          nghiệp vụ; services/ai/ là phần gọi Ollama
      src/models/            Sequelize
      src/uploads/           ảnh sản phẩm, nguồn ảnh trong CREDITS.md
    shoe-store-frontend/src/
      config/                địa chỉ API, tên cửa hàng, danh sách hãng
      components/            ai/, common/, product/, promo/, layouts/
      pages/                 user/, admin/
      hooks/, utils/, context/, api/

## Lệnh thường dùng (trong backend/)

- `npm start` chạy API
- `npm run catalog` cập nhật sản phẩm theo products.json (đặt lại giá và màu, giữ mô tả, không xoá gì)
- `npm run seed` XOÁ toàn bộ dữ liệu rồi tạo lại dữ liệu mẫu

## AI

Dùng Ollama cài ở `D:\Ollama`, model `qwen2.5:3b`. Đổi model bằng `OLLAMA_MODEL` trong `backend/.env`.
Khi Ollama tắt, tìm kiếm và chat vẫn lọc sản phẩm bằng từ khoá.
