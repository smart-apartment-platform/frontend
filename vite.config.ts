import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Khi chạy Java service từ host, gateway lắng nghe trực tiếp ở :8080.
  // Production vẫn đi qua Nginx :80 như cấu hình triển khai.
  const proxyTarget = mode === 'development' ? 'http://localhost:8080' : 'http://localhost:80'
  const wsProxyTarget = mode === 'development' ? 'ws://localhost:8080' : 'ws://localhost:80'

  return {
    plugins: [react()],
    server: {
      // Frontend luôn gọi đường dẫn tương đối /api và /ws, nên trình duyệt thấy
      // cùng origin và gateway không cần mở CORS.
      proxy: {
        '/api': { target: proxyTarget, changeOrigin: true },
        '/ws': { target: wsProxyTarget, ws: true },
      },
    },
  }
})
