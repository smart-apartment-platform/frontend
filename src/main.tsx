import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
import { AuthProvider } from './auth/AuthProvider'
import { LazyMotion, MotionConfig } from 'motion/react'
import { FeedbackProvider, TooltipLayer } from './components/ui'
import './index.css'

// Gói hiệu ứng domAnimation tải sau thành chunk riêng (~17KB gzip) — m.* chỉ chạy hiệu ứng khi gói đã về (vài chục ms đầu).
const loadMotionFeatures = () => import('./components/ui/motionFeatures').then(r => r.default)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        {/* motion: gói domAnimation (không layout/drag) để bundle nhỏ; strict = chỉ dùng m.*, không dùng motion.*; reducedMotion theo cài đặt hệ điều hành */}
        <MotionConfig reducedMotion="user">
          <LazyMotion features={loadMotionFeatures} strict>
            <FeedbackProvider>
              <App />
              <TooltipLayer />
            </FeedbackProvider>
          </LazyMotion>
        </MotionConfig>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
