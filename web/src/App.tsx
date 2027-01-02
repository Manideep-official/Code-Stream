import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { QueryProvider } from './context/QueryProvider'
import { ThemeProvider } from './context/ThemeProvider'
import { AuthProvider } from './context/AuthProvider'
import { Toaster } from 'react-hot-toast'
import { MainLayout, AuthLayout } from './components/layout'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/auth/LoginPage'
import { RegisterPage } from './pages/auth/RegisterPage'
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage'
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage'
import { OAuthCallbackPage } from './pages/auth/OAuthCallbackPage'
import { CourseCatalogPage } from './pages/courses/CourseCatalogPage'
import { CourseDetailPage } from './pages/courses/CourseDetailPage'
import { CoursePlayerPage } from './pages/courses/CoursePlayerPage'
import { DashboardPage } from './pages/dashboard/DashboardPage'
import { MyCoursesPage } from './pages/dashboard/MyCoursesPage'
import { ContinueWatchingPage } from './pages/dashboard/ContinueWatchingPage'
import { CertificatesPage } from './pages/dashboard/CertificatesPage'
import { ProgressPage } from './pages/dashboard/ProgressPage'
import { QuizHistoryPage } from './pages/dashboard/QuizHistoryPage'
import { LocalOutboxPage } from './pages/dev/LocalOutboxPage'
import { SettingsPage } from './pages/settings/SettingsPage'
import { BillingPage } from './pages/settings/BillingPage'
import { ProfilePage } from './pages/settings/ProfilePage'
import { SubscriptionSuccessPage } from './pages/subscription/SubscriptionSuccessPage'
import { PricingPage } from './pages/subscription/PricingPage'
import { CodePlaygroundPage } from './pages/playground/CodePlaygroundPage'
import { InfoPage } from './pages/InfoPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { TextLoader } from './components/ui/TextLoader'
import { useAuthStore } from './store'

function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuthStore()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-primary">
        <TextLoader text="Loading your workspace" variant="ocean" />
      </div>
    )
  }

  if (!isAuthenticated) {
    const callbackUrl = `${location.pathname}${location.search}`
    return <Navigate to={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`} replace />
  }

  return <Outlet />
}

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <QueryProvider>
        <ThemeProvider>
          <BrowserRouter>
            <AuthProvider>
              <div className="min-h-screen bg-bg-primary text-text-primary">
                <Routes>
                  {/* Public & Learner routes */}
                  <Route path="/" element={<MainLayout><HomePage /></MainLayout>} />
                  <Route path="/courses" element={<CourseCatalogPage />} />
                  <Route path="/courses/:slug" element={<CourseDetailPage />} />
                  <Route path="/playground" element={<CodePlaygroundPage />} />
                  <Route path="/pricing" element={<PricingPage />} />
                  <Route path="/login" element={<AuthLayout><LoginPage /></AuthLayout>} />
                  <Route path="/register" element={<AuthLayout><RegisterPage /></AuthLayout>} />
                  <Route path="/forgot-password" element={<AuthLayout><ForgotPasswordPage /></AuthLayout>} />
                  <Route path="/reset-password" element={<AuthLayout><ResetPasswordPage /></AuthLayout>} />
                  <Route path="/verify-email" element={<AuthLayout><VerifyEmailPage /></AuthLayout>} />
                  <Route path="/auth/callback" element={<OAuthCallbackPage />} />
                  <Route path="/subscription/success" element={<SubscriptionSuccessPage />} />
                  <Route path="/certificates" element={<CertificatesPage verifyOnly />} />
                  <Route path="/certificates/verify" element={<CertificatesPage verifyOnly />} />
                  <Route path="/certificates/verify/:certificateId" element={<CertificatesPage verifyOnly />} />
                  <Route path="/verify/:certificateId" element={<CertificatesPage verifyOnly />} />
                  {import.meta.env.DEV && (
                    <Route path="/dev/outbox" element={<LocalOutboxPage />} />
                  )}
                  <Route path="/about" element={<InfoPage page="about" />} />
                  <Route path="/docs" element={<InfoPage page="docs" />} />
                  <Route path="/help" element={<InfoPage page="help" />} />
                  <Route path="/contact" element={<InfoPage page="contact" />} />
                  <Route path="/privacy" element={<InfoPage page="privacy" />} />
                  <Route path="/terms" element={<InfoPage page="terms" />} />
                  <Route path="/cookies" element={<InfoPage page="cookies" />} />
                  <Route path="/status" element={<InfoPage page="status" />} />

                  {/* Protected learner routes */}
                  <Route element={<ProtectedRoute />}>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/dashboard/courses" element={<MyCoursesPage />} />
                    <Route path="/dashboard/continue" element={<ContinueWatchingPage />} />
                    <Route path="/dashboard/quizzes" element={<QuizHistoryPage />} />
                    <Route path="/dashboard/certificates" element={<CertificatesPage />} />
                    <Route path="/dashboard/progress" element={<ProgressPage />} />
                    <Route path="/courses/:slug/learn" element={<CoursePlayerPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/settings/profile" element={<ProfilePage />} />
                    <Route path="/settings/billing" element={<BillingPage />} />
                  </Route>

                  {/* Catch-all 404 route */}
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </div>
              <Toaster
                position="bottom-right"
                toastOptions={{
                  style: {
                    background: 'var(--color-bg-card)',
                    color: 'var(--color-text-primary)',
                    border: '1px solid var(--color-border-primary)',
                    borderRadius: '12px',
                    fontFamily: 'var(--font-sans)',
                  },
                }}
              />
            </AuthProvider>
          </BrowserRouter>
        </ThemeProvider>
      </QueryProvider>
    </MotionConfig>
  )
}

export default App
