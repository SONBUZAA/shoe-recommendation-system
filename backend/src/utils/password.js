// Chính sách mật khẩu: 8-72 ký tự (bcrypt chỉ dùng 72 byte đầu), có chữ và số, không thuộc danh sách quá phổ biến
const COMMON = new Set(['12345678', '123456789', '1234567890', 'password', 'password1', 'password123', 'qwertyui', 'qwerty123', 'abc12345', 'iloveyou1', '11111111', '00000000', 'matkhau123', 'admin123']);

function passwordProblem(password) {
    if (typeof password !== 'string') return 'Mật khẩu không hợp lệ';
    if (password.length < 8) return 'Mật khẩu phải từ 8 ký tự';
    if (Buffer.byteLength(password) > 72) return 'Mật khẩu tối đa 72 ký tự';
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Mật khẩu cần có cả chữ và số';
    if (COMMON.has(password.toLowerCase())) return 'Mật khẩu này quá phổ biến, hãy chọn mật khẩu khác';
    return null;
}

module.exports = { passwordProblem };
