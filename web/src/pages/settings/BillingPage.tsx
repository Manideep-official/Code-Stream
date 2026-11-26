'use client'

import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { MainLayout } from '../../components/layout'
import { api } from '../../services/api'
import { useAuthStore } from '../../store'
import { CreditCard, AlertCircle, RotateCcw, Settings, CheckCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { formatPrice, formatDate, cn } from '../../lib/utils'

export function BillingPage() {
  const navigate = useNavigate()
  const { setUser } = useAuthStore()
  const [subscription, setSubscription] = useState<any>(null)
  const [plans, setPlans] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingPlans, setLoadingPlans] = useState(true)
  const [customerPortalLoading, setCustomerPortalLoading] = useState(false)

  const syncUser = async () => {
    try {
      const userRes = await api.getCurrentUser()
      if (userRes?.data) setUser(userRes.data)
    } catch {}
  }

  const fetchSubscription = async () => {
    try {
      const response = await api.getCurrentSubscription()
      if (response.success) {
        setSubscription(response.data)
      }
    } catch {
      // Ignore errors
    } finally {
      setLoading(false)
    }
  }

  const fetchPlans = async () => {
    try {
      const response = await api.getPlans()
      const resolvedPlans = response?.results || response?.data || (Array.isArray(response) ? response : [])
      setPlans(resolvedPlans)
    } catch {
      // Ignore errors
    } finally {
      setLoadingPlans(false)
    }
  }

  const handleCancel = async () => {
    if (!confirm('Are you sure you want to cancel your subscription? You\'ll continue to have access until the end of your current billing period.')) return

    try {
      const response = await api.cancelSubscription()
      if (response.success) {
        toast.success('Subscription will be canceled at the end of the current period')
        fetchSubscription()
        syncUser()
      } else {
        toast.error(response.error?.message || 'Failed to cancel subscription')
      }
    } catch {
      toast.error('Failed to cancel subscription')
    }
  }

  const handleReactivate = async () => {
    try {
      const response = await api.reactivateSubscription()
      if (response.success) {
        toast.success('Subscription reactivated')
        fetchSubscription()
        syncUser()
      } else {
        toast.error(response.error?.message || 'Failed to reactivate subscription')
      }
    } catch {
      toast.error('Failed to reactivate subscription')
    }
  }

  const handleSubscribe = async (plan: any) => {
    try {
      const response = await api.createCheckoutSession(plan.id)
      if (response.success && response.data?.url) {
        if (response.data.url.startsWith('/')) {
          navigate(response.data.url)
        } else {
          window.location.href = response.data.url
        }
      } else {
        toast.error(response.error?.message || 'Failed to create checkout session')
      }
    } catch {
      toast.error('Failed to start checkout')
    }
  }

  const handleBillingPortal = async () => {
    setCustomerPortalLoading(true)
    try {
      const response = await api.getCustomerPortalUrl()
      if (response.success && response.data?.url) {
        if (response.data.url.startsWith('/')) {
          toast.success(response.message || 'Billing is managed right here in local testing mode')
        } else {
          window.location.href = response.data.url
        }
      } else {
        toast.error(response.error?.message || 'Failed to open billing portal')
      }
    } catch {
      toast.error('Failed to open billing portal')
    } finally {
      setCustomerPortalLoading(false)
    }
  }

  // Fetch data on mount
  useEffect(() => {
    fetchSubscription()
    fetchPlans()
  }, [])

  return (
    <MainLayout>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-text-primary">Billing & Subscription</h1>
          <p className="text-text-secondary">Manage your subscription and billing details</p>
        </div>

        {/* Current Subscription */}
        <Card className="mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl bg-primary-500/20 flex items-center justify-center">
                <CreditCard className="h-8 w-8 text-primary-500" />
              </div>
              <div>
                {subscription ? (
                  <>
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="text-xl font-semibold text-text-primary">{subscription.plan?.name || 'Active Plan'}</h3>
                      <Badge variant={subscription.status === 'active' ? 'success' : subscription.status === 'trialing' ? 'warning' : 'error'}>
                        {subscription.status_display || subscription.status}
                      </Badge>
                    </div>
                    <p className="text-text-secondary">
                      {subscription.cancel_at_period_end ? (
                        <span className="flex items-center gap-1 text-warning-500">
                          <AlertCircle className="h-4 w-4" />
                          Canceled - Active until {formatDate(subscription.current_period_end)}
                        </span>
                      ) : subscription.status === 'trialing' ? (
                        <span className="flex items-center gap-1">
                          <AlertCircle className="h-4 w-4" />
                          Trial ends {formatDate(subscription.trial_end || subscription.current_period_end)}
                        </span>
                      ) : (
                        <span>Renews on {formatDate(subscription.current_period_end)}</span>
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <h3 className="text-xl font-semibold text-text-primary">No Active Subscription</h3>
                    <p className="text-text-secondary">Choose a plan below to unlock all courses</p>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 lg:ml-auto">
              {subscription && !subscription.cancel_at_period_end && (
                <Button variant="outline" onClick={handleCancel} size="sm">
                  <AlertCircle className="h-4 w-4 mr-1" /> Cancel
                </Button>
              )}
              {subscription && subscription.cancel_at_period_end && (
                <Button variant="primary" onClick={handleReactivate} size="sm">
                  <RotateCcw className="h-4 w-4 mr-1" /> Reactivate
                </Button>
              )}
              <Button variant="outline" onClick={handleBillingPortal} isLoading={customerPortalLoading} size="sm">
                <Settings className="h-4 w-4 mr-1" /> Billing Portal
              </Button>
              {!subscription && (
                <Button size="sm" asChild>
                  <Link to="/pricing">View Plans</Link>
                </Button>
              )}
            </div>
          </div>
        </Card>

        {/* Subscription Details */}
        {subscription && (
          <Card className="mb-6">
            <h3 className="font-semibold text-text-primary mb-4">Subscription Details</h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
              <div>
                <p className="text-text-muted">Plan</p>
                <p className="font-medium text-text-primary">{subscription.plan?.name}</p>
              </div>
              <div>
                <p className="text-text-muted">Billing Cycle</p>
                <p className="font-medium text-text-primary capitalize">{subscription.plan?.interval}</p>
              </div>
              <div>
                <p className="text-text-muted">Amount</p>
                <p className="font-medium text-text-primary">{formatPrice(subscription.plan?.price || 0)}/{subscription.plan?.interval === 'month' ? 'mo' : 'yr'}</p>
              </div>
              <div>
                <p className="text-text-muted">Next Payment</p>
                <p className="font-medium text-text-primary">{formatDate(subscription.current_period_end)}</p>
              </div>
              <div>
                <p className="text-text-muted">Payment Method</p>
                <p className="font-medium text-text-primary">Managed in Billing Portal</p>
              </div>
              <div>
                <p className="text-text-muted">Status</p>
                <p className="font-medium text-text-primary">{subscription.status_display}</p>
              </div>
            </div>
          </Card>
        )}

        {/* Available Plans */}
        <div>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-text-primary">Available Plans</h2>
            {subscription && (
              <Badge variant="outline">Current: {subscription.plan?.name}</Badge>
            )}
          </div>

          {loadingPlans ? (
            <div className="grid md:grid-cols-2 gap-6">
              {[1, 2].map((i) => (
                <Card key={i} className="animate-pulse h-80" />
              ))}
            </div>
          ) : plans.length === 0 ? (
            <Card className="text-center py-12">
              <CreditCard className="h-12 w-12 mx-auto text-text-muted mb-4" />
              <p className="text-text-secondary">No plans available at the moment</p>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {plans.map((plan: any) => (
                <PlanCard
                  key={plan.id}
                  plan={plan}
                  isCurrent={subscription?.plan?.id === plan.id}
                  onSelect={handleSubscribe}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  )
}

function PlanCard({ plan, isCurrent, onSelect }: { plan: any; isCurrent: boolean; onSelect: (plan: any) => void }) {
  const savings = plan.savings_percentage > 0 ? plan.savings_percentage : null

  return (
    <Card className={cn('relative flex flex-col', isCurrent && 'border-primary-500/50 shadow-lg shadow-primary-500/10')}>
      {isCurrent && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge variant="primary">Current Plan</Badge>
        </div>
      )}
      {plan.is_popular && !isCurrent && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge variant="primary">Most Popular</Badge>
        </div>
      )}
      {savings && !isCurrent && (
        <div className="absolute top-4 right-4">
          <Badge variant="success">Save {savings}%</Badge>
        </div>
      )}

      <div className="mb-6">
        <h3 className="text-xl font-semibold text-text-primary">{plan.name}</h3>
        <div className="flex items-baseline gap-1 mt-2">
          <span className="text-4xl font-bold text-text-primary">{formatPrice(plan.price)}</span>
          <span className="text-text-muted">/{plan.interval === 'month' ? 'mo' : 'yr'}</span>
        </div>
        {plan.interval === 'year' && (
          <p className="text-sm text-text-muted mt-1">Billed annually ({formatPrice(plan.price / 12)}/mo equivalent)</p>
        )}
      </div>

      <ul className="space-y-3 mb-6 flex-1">
        {plan.features?.map((feature: string, i: number) => (
          <li key={i} className="flex items-center gap-3 text-text-secondary">
            <CheckCircle className="h-5 w-5 text-success-500 flex-shrink-0" />
            {feature}
          </li>
        ))}
      </ul>

      <Button
        className="w-full"
        variant={isCurrent ? 'ghost' : plan.is_popular ? 'primary' : 'outline'}
        size="lg"
        onClick={() => !isCurrent && onSelect(plan)}
        disabled={isCurrent}
      >
        {isCurrent ? 'Current Plan' : plan.is_popular ? 'Get Started' : 'Select Plan'}
      </Button>
    </Card>
  )
}