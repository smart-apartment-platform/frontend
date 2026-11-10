import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// go2rtc (ảnh trực tiếp camera RTSP) publish cổng 1984 ra host trong docker-compose.infra.yml.
const DICH_GO2RTC = process.env.VITE_GO2RTC_TARGET ?? 'http://localhost:1984'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Dev server proxy giống hệt nginx ở production (infra/nginx/nginx.conf): frontend
  // luôn gọi đường dẫn tương đối /api và /ws, nên trình duyệt thấy cùng origin và
  // gateway không cần mở CORS.
  //
  // Mặc định khi `npm run dev`: dịch vụ Java chạy thẳng trên máy, gateway nghe ở 8080.
  // Chạy TOÀN BỘ TRONG DOCKER thì chỉ nginx publish port ra host — đặt
  // VITE_API_TARGET=http://localhost:80. Sai đích thì proxy trả 502 và mọi lời gọi API từ
  // giao diện đều hỏng, trong khi gọi thẳng gateway vẫn 200 — rất dễ chẩn nhầm.
  const dichApi = process.env.VITE_API_TARGET ?? (mode === 'development' ? 'http://localhost:8080' : 'http://localhost:80')

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': { target: dichApi, changeOrigin: true },
        '/ws': { target: dichApi.replace(/^http/, 'ws'), ws: true },
        // Bỏ tiền tố: /go2rtc/api/frame.jpeg -> go2rtc:1984/api/frame.jpeg (giống nginx).
        // ws: video trực tiếp đi qua /go2rtc/api/ws (WebSocket + MSE, xem phatGo2rtc). GIỮ Host
        // (changeOrigin: false): go2rtc chỉ nhận WebSocket khi host của Origin trùng Host — như nginx.
        '/go2rtc': { target: DICH_GO2RTC, changeOrigin: false, ws: true, rewrite: path => path.replace(/^\/go2rtc/, '') },
      },
    },
  }
})
