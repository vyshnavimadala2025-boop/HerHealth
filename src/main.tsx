import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from '@/app/App'
import AuthProvider from '@/features/auth/AuthProvider'
import ErrorBoundary from '@/components/shared/ErrorBoundary'
import ThemeProvider from '@/features/theme/ThemeProvider'
import MotionProvider from '@/features/visuals/MotionProvider'
import '@/index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorBoundary>
        <ThemeProvider>
          <MotionProvider>
            <AuthProvider>
              <App />
            </AuthProvider>
          </MotionProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
)
