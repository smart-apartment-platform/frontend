import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
import { AuthProvider } from './auth/AuthProvider'
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react'
import { FeedbackProvider, TooltipLayer } from './components/ui'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        {/* motion: gói domAnimation nạp ngay (không layout/drag) — nạp trễ thì modal/toast mở trong vài chục ms đầu bị vô hình; strict = chỉ dùng m.*, không dùng motion.*; reducedMotion theo cài đặt hệ điều hành */}
        <MotionConfig reducedMotion="user">
          <LazyMotion features={domAnimation} strict>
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
