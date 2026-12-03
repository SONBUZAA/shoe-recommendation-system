import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Tiêu đề bảo mật cho trang web. Bản build chạy sau máy chủ web riêng thì cấu hình lại các tiêu đề này ở đó (xem SECURITY.md)
const securityHeaders = (apiOrigin, dev) => ({
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  // Chỉ chạy script của chính trang, ảnh và API chỉ từ nguồn đã biết. Bản dev cần inline script và websocket cho tự tải lại
  'Content-Security-Policy': [
    "default-src 'self'",
    dev ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    `img-src 'self' data: blob: ${apiOrigin}`,
    `connect-src 'self' ${apiOrigin}${dev ? ' ws: http://localhost:* http://127.0.0.1:*' : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
})

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiOrigin = new URL(env.VITE_API_URL || 'http://localhost:5000/api').origin
  return {
    plugins: [react(), tailwindcss()],
    server: { headers: securityHeaders(apiOrigin, true) },
    preview: { headers: securityHeaders(apiOrigin, false) },
  }
})
