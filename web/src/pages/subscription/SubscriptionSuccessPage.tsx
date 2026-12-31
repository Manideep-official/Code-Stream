'use client'

import { useEffect, useState } from 'react'
import { useSearchParams, Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { TextLoader } from '../../components/ui/TextLoader'
import { AppShell } from '../../components/layout'
import { api } from '../../services/api'
import { useAuthStore } from '../../store'
import { cn, formatPrice } from '../../lib/utils'
import { CheckCircle, Trophy, PlayCircle, BookOpen, CreditCard, AlertCircle, Settings } from 'lucide-react'

export function SubscriptionSuccessPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const sessionId = searchParams.get('session_id')

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [subscription, setSubscription] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const fetchSubscription = async () => {
      if (!sessionId) {
        if (!cancelled) {
          setError('No session ID provided')
          setLoading(false)
        }
        return
      }

      try {
        let attempts = 0
        const maxAttempts = 10

        while (attempts < maxAttempts && !cancelled) {
          const response = await api.getCurrentSubscription()
          if (cancelled) return
          if (response.success && response.data) {
            setSubscription(response.data)
            try {
              const userRes = await api.getCurrentUser()
              if (!cancelled && userRes?.data) {
                useAuthStore.getState().setUser(userRes.data)
              }
            } catch { }
            setLoading(false)
            return
          }
          attempts++
          await new Promise(resolve => setTimeout(resolve, 1000))
        }

        if (!cancelled) {
          setError('Subscription not found. Please contact support if you believe this is an error.')
          setLoading(false)
        }
      } catch {
        if (!cancelled) {
          setError('Failed to verify subscription')
          setLoading(false)
        }
      }
    }

    fetchSubscription()
    return () => {
      cancelled = true
    }
  }, [sessionId])

  if (loading) {
    return (
      <AppShell>
        <div className={cn('flex items-center justify-center', isAuthenticated ? 'min-h-[70dvh]' : 'min-h-[100dvh] px-4')}>
          <Card className="text-center p-6 sm:p-12 max-w-md w-full">
            <div className="mb-5">
              <TextLoader text="Verifying subscription" variant="ocean" />
            </div>
            <p className="text-sm text-text-secondary">Please wait while we confirm your payment...</p>
          </Card>
        </div>
      </AppShell>
    )
  }

  if (error) {
    return (
      <AppShell>
        <div className={cn('flex items-center justify-center', isAuthenticated ? 'min-h-[70dvh]' : 'min-h-[100dvh] px-4')}>
          <Card className="text-center p-6 sm:p-12 max-w-md w-full">
            <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-error-500/20 flex items-center justify-center">
              <AlertCircle className="h-8 w-8 text-error-500" />
            </div>
            <h2 className="text-2xl font-bold text-text-primary mb-2">Verification Failed</h2>
            <p className="text-text-secondary mb-6">{error}</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button variant="outline" onClick={() => navigate('/pricing')}>View Plans</Button>
              <Button asChild><Link to="/settings/billing">Billing Settings</Link></Button>
            </div>
          </Card>
        </div>
      </AppShell>
    )
  }

  if (!subscription) {
    return null
  }

  return (
    <AppShell>
      <div className={cn('flex items-center justify-center', isAuthenticated ? 'py-6' : 'min-h-[100dvh] py-16 px-4')}>
        <div className="w-full max-w-2xl space-y-6">
          {/* Success Card */}
          <Card className="text-center p-5 sm:p-8">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-success-500/20 flex items-center justify-center animate-pulse">
              <CheckCircle className="h-10 w-10 text-success-500" />
            </div>
            <h1 className="text-3xl font-bold text-text-primary mb-2">Welcome to MadhuTechSkills!</h1>
            <p className="text-text-secondary mb-6">
              Your subscription is now active. You have instant access to all courses.
            </p>

            <div className="flex flex-wrap justify-center gap-3 mb-6">
              <Badge variant="success" className="gap-1">
                <CheckCircle className="h-3 w-3" />
                Active
              </Badge>
              <Badge variant="primary">{subscription.plan?.name || 'Plan'}</Badge>
              {subscription.status === 'trialing' && (
                <Badge variant="warning">Trial</Badge>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4 mb-6 p-4 bg-bg-secondary rounded-lg">
              <div className="text-center">
                <p className="text-2xl font-bold text-text-primary">{formatPrice(Number(subscription.plan?.price || 0), subscription.plan?.currency || 'INR')}</p>
                <p className="text-sm text-text-muted">/{subscription.plan?.interval === 'month' ? 'mo' : 'yr'}</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-text-primary">{subscription.days_remaining}</p>
                <p className="text-sm text-text-muted">Days Remaining</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button size="lg" className="w-full sm:w-auto" asChild>
                <Link to="/courses">
                  <PlayCircle className="h-5 w-5 mr-2" />
                  Start Learning
                </Link>
              </Button>
              <Button variant="outline" size="lg" className="w-full sm:w-auto" asChild>
                <Link to="/dashboard">
                  <BookOpen className="h-5 w-5 mr-2" />
                  My Dashboard
                </Link>
              </Button>
            </div>
          </Card>

          {/* Next Steps */}
          <Card>
            <h2 className="text-xl font-semibold text-text-primary mb-4 flex items-center gap-2">
              <Trophy className="h-6 w-6" />
              What's Next?
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <NextStepCard
                icon={PlayCircle}
                color="text-primary-500"
                title="Explore Courses"
                description="Browse 50+ courses across Python, JavaScript, Java, Go, Rust, and more"
                href="/courses"
              />
              <NextStepCard
                icon={Trophy}
                color="text-warning-500"
                title="Earn Certificates"
                description="Complete courses to earn verified certificates for your portfolio"
                href="/dashboard/certificates"
              />
              <NextStepCard
                icon={BookOpen}
                color="text-accent-500"
                title="Track Progress"
                description="Monitor your learning journey with detailed analytics and streaks"
                href="/dashboard/progress"
              />
              <NextStepCard
                icon={PlayCircle}
                color="text-success-500"
                title="My Enrolled Courses"
                description="Jump directly into your active programming tracks"
                href="/dashboard/courses"
              />
              <NextStepCard
                icon={CreditCard}
                color="text-text-muted"
                title="Billing Settings"
                description="Manage your subscription, payment methods, and invoices"
                href="/settings/billing"
              />
              <NextStepCard
                icon={Settings}
                color="text-text-muted"
                title="Preferences"
                description="Customize playback, notifications, and appearance settings"
                href="/settings"
              />
            </div>
          </Card>

          {/* Subscription Details */}
          {subscription && (
            <Card>
              <h2 className="text-xl font-semibold text-text-primary mb-4 flex items-center gap-2">
                <CreditCard className="h-6 w-6" />
                Subscription Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 text-sm">
                <DetailItem label="Plan" value={subscription.plan?.name} />
                <DetailItem label="Status" value={
                  <Badge variant={subscription.status === 'active' ? 'success' : 'warning'}>
                    {subscription.status_display}
                  </Badge>
                } />
                <DetailItem label="Billing Cycle" value={subscription.plan?.interval === 'month' ? 'Monthly' : 'Annual'} />
                <DetailItem label="Next Payment" value={formatDate(subscription.current_period_end)} />
                <DetailItem label="Auto-Renew" value={subscription.cancel_at_period_end ? 'No' : 'Yes'} />
                <DetailItem label="Payment Method" value="Managed in Billing Portal" />
              </div>
              <div className="mt-4 flex flex-col sm:flex-row flex-wrap gap-3">
                <Button variant="outline" asChild>
                  <Link to="/settings/billing">Manage Subscription</Link>
                </Button>
                <Button variant="ghost" asChild>
                  <Link to="/settings/billing">Update Payment Method</Link>
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </AppShell>
  )
}

function NextStepCard({ icon: Icon, color, title, description, href }: { icon: any; color: string; title: string; description: string; href: string }) {
  return (
    <Link to={href} className="block">
      <Card className="h-full p-6 hover:border-primary-500/50 transition-colors">
        <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center mb-4 bg-bg-secondary', color)}>
          <Icon className="h-6 w-6" />
        </div>
        <h3 className="font-semibold text-text-primary mb-1">{title}</h3>
        <p className="text-sm text-text-secondary">{description}</p>
      </Card>
    </Link>
  )
}

function DetailItem({ label, value }: { label: string; value: string | React.ReactNode }) {
  return (
    <div className="p-3 bg-bg-secondary rounded-lg">
      <p className="text-xs text-text-muted">{label}</p>
      <p className="font-medium text-text-primary">{value}</p>
    </div>
  )
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}