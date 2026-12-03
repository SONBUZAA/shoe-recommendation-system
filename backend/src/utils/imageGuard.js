const fs = require('fs');

// Kiểm tra nội dung thật của file (không tin phần mở rộng hay Content-Type do client gửi)
const SIGNATURES = [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], [0xff, 0xd8, 0xff]];
const looksLikeImage = (file) => {
    try {
        const fd = fs.openSync(file, 'r');
        const buf = Buffer.alloc(8);
        fs.readSync(fd, buf, 0, 8, 0);
        fs.closeSync(fd);
        return SIGNATURES.some((sig) => sig.every((b, i) => buf[i] === b));
    } catch { return false; }
};

// Chạy sau multer: file nào không phải JPG/PNG thật thì xoá và từ chối cả yêu cầu
function imageGuard(req, res, next) {
    const files = req.file ? [req.file] : Array.isArray(req.files) ? req.files : Object.values(req.files || {}).flat();
    if (files.every((f) => looksLikeImage(f.path))) return next();
    for (const f of files) fs.unlink(f.path, () => {});
    return next(Object.assign(new Error('Tệp tải lên không phải ảnh JPG hoặc PNG hợp lệ'), { code: 'BAD_IMAGE', status: 400 }));
}

module.exports = imageGuard;
