import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const DICH_API = process.env.VITE_API_TARGET ?? 'http://localhost:80'
// go2rtc (ảnh trực tiếp camera RTSP) publish cổng 1984 ra host trong docker-compose.infra.yml.
const DICH_GO2RTC = process.env.VITE_GO2RTC_TARGET ?? 'http://localhost:1984'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Dev server proxy giống hệt nginx ở production (infra/nginx/nginx.conf): frontend
    // luôn gọi đường dẫn tương đối /api và /ws, nên trình duyệt thấy cùng origin và
    // gateway không cần mở CORS.
    //
    // Mặc định trỏ vào Nginx cổng 80 — đúng cho kiểu chạy TOÀN BỘ TRONG DOCKER, vì
    // ở đó chỉ nginx publish port ra host, gateway thì không.
    //
    // Nhưng còn một kiểu chạy thứ hai: các dịch vụ Java chạy thẳng trên máy, gateway
    // nghe ở 8080 và KHÔNG có nginx. Kiểu đó đặt VITE_API_TARGET=http://localhost:8080.
    // Thiếu biến này thì proxy trả 502 và mọi lời gọi API từ giao diện đều hỏng,
    // trong khi gọi thẳng gateway vẫn 200 — một triệu chứng rất dễ chẩn nhầm.
    proxy: {
      '/api': { target: DICH_API, changeOrigin: true },
      '/ws': { target: DICH_API.replace(/^http/, 'ws'), ws: true },
      // Bỏ tiền tố: /go2rtc/api/frame.jpeg -> go2rtc:1984/api/frame.jpeg (giống nginx).
      '/go2rtc': { target: DICH_GO2RTC, changeOrigin: true, rewrite: path => path.replace(/^\/go2rtc/, '') },
    },
  },
})
