import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Dev server proxy giống hệt nginx ở production (infra/nginx/nginx.conf): frontend
    // luôn gọi đường dẫn tương đối /api và /ws, nên trình duyệt thấy cùng origin và
    // gateway không cần mở CORS. Dev đi qua Nginx ở cổng 80, vì gateway
    // không publish trực tiếp cổng 8080 ra host.
    proxy: {
      '/api': { target: 'http://localhost:80', changeOrigin: true },
      '/ws': { target: 'ws://localhost:80', ws: true },
    },
  },
})
