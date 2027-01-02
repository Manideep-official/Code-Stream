'use client'

import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { DashboardLayout } from '../../components/layout'
import { api } from '../../services/api'
import { useAuthStore } from '../../store'
import { CreditCard, AlertCircle, RotateCcw, Settings, CheckCircle, History, Receipt } from 'lucide-react'
import toast from 'react-hot-toast'
import { formatPrice, formatDate, cn } from '../../lib/utils'

export function BillingPage() {
  const navigate = useNavigate()
  const { setUser } = useAuthStore()
  const [subscription, setSubscription] = useState<any>(null)
  const [history, setHistory] = useState<any[]>([])
  const [events, setEvents] = useState<any[]>([])
  const [plans, setPlans] = useState<any[]>([])
  const [loadingPlans, setLoadingPlans] = useState(true)
  const [customerPortalLoading, setCustomerPortalLoading] = useState(false)

  const syncUser = async () => {
    try {
      const userRes = await api.getCurrentUser()
      if (userRes?.data) setUser(userRes.data)
    } catch {}
  }

  const fetchAll = async () => {
    try {
      const [subRes, histRes, evtRes, plansRes] = await Promise.all([
        api.getCurrentSubscription(),
        api.getSubscriptionHistory(),
        api.getMyBillingEvents(),
        api.getPlans(),
      ])
      if (subRes?.success) setSubscription(subRes.data)
      setHistory(histRes?.data || [])
      setEvents(evtRes?.data || [])
      setPlans(plansRes?.results || plansRes?.data || (Array.isArray(plansRes) ? plansRes : []))
    } catch {
      toast.error('Failed to load billing information')
    } finally {
      setLoadingPlans(false)
    }
  }

  const handleCancel = async () => {
    if (!confirm("Are you sure you want to cancel your subscription? You'll keep access until the end of your current period.")) return
    try {
      const response = await api.cancelSubscription()
      if (response.success) {
        toast.success('Subscription will cancel at the end of the current period')
        await fetchAll()
        await syncUser()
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
        toast.success('Subscription reactivated!')
        await fetchAll()
        await syncUser()
      } else {
        toast.error(response.error?.message || 'Failed to reactivate subscription')
      }
    } catch {
      toast.error('Failed to reactivate subscription')
    }
  }

  const handleSubscribe = async (plan: any) => {
    try {
      const origin = window.location.origin
      const response = await api.createCheckoutSession(
        plan.id,
        `${origin}/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
        `${origin}/settings/billing`
      )
      if (response.success && response.data?.url) {
        if (response.data.url.startsWith(origin)) {
          navigate(response.data.url.replace(origin, ''))
        } else if (response.data.url.startsWith('/')) {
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
      const origin = window.location.origin
      const response = await api.getCustomerPortalUrl(`${origin}/settings/billing`)
      if (response.success && response.data?.url) {
        if (response.data.url.startsWith(origin) || response.data.url.startsWith('/')) {
          toast.success(response.message || 'Local billing mode active — manage plans and history right here!')
        } else {
          window.location.href = response.data.url
        }
      }
    } catch {
      toast.error('Failed to open billing portal')
    } finally {
      setCustomerPortalLoading(false)
    }
  }

  useEffect(() => {
    fetchAll()
  }, [])

  return (
    <DashboardLayout>
      <div className="max-w-5xl space-y-8">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-primary-600 font-semibold mb-1">
            Membership
          </p>
          <h1 className="font-display text-3xl font-bold text-text-primary">Billing & Invoices</h1>
          <p className="text-text-muted mt-1">Manage your all-access pass, review history, and inspect billing events.</p>
        </div>

        {/* Current Subscription */}
        <Card className="p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-teal-100 flex items-center justify-center shrink-0">
                <CreditCard className="h-7 w-7 text-primary-600" />
              </div>
              <div>
                {subscription ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2.5 mb-1">
                      <h3 className="font-display text-xl font-bold text-text-primary">
                        {subscription.plan?.name || 'Active Plan'}
                      </h3>
                      <Badge variant={subscription.status === 'active' ? 'success' : subscription.status === 'trialing' ? 'warning' : 'error'}>
                        {subscription.status_display || subscription.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-text-secondary">
                      {subscription.cancel_at_period_end ? (
                        <span className="inline-flex items-center gap-1.5 text-warning-600 font-medium">
                          <AlertCircle className="h-4 w-4" />
                          Cancels at period end — access active until {formatDate(subscription.current_period_end)}
                        </span>
                      ) : (
                        <span>Next renewal on {formatDate(subscription.current_period_end)} ({subscription.days_remaining} days remaining)</span>
                      )}
                    </p>
                  </>
                ) : (
                  <>
                    <h3 className="font-display text-xl font-bold text-text-primary">No Active Subscription</h3>
                    <p className="text-sm text-text-muted">Activate a plan below to unlock every course, quiz, and certificate.</p>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {subscription && !subscription.cancel_at_period_end && (
                <Button variant="outline" onClick={handleCancel} size="sm">
                  <AlertCircle className="h-4 w-4" /> Cancel Renewal
                </Button>
              )}
              {subscription && subscription.cancel_at_period_end && (
                <Button variant="primary" onClick={handleReactivate} size="sm">
                  <RotateCcw className="h-4 w-4" /> Reactivate
                </Button>
              )}
              <Button variant="outline" onClick={handleBillingPortal} isLoading={customerPortalLoading} size="sm">
                <Settings className="h-4 w-4" /> Billing Portal
              </Button>
              {!subscription && (
                <Button size="sm" asChild>
                  <Link to="/pricing">Compare Plans</Link>
                </Button>
              )}
            </div>
          </div>
        </Card>

        {/* Payment Status Summary Box */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {(() => {
            const paymentState = !subscription
              ? { label: 'Unpaid / Free', tone: 'ghost' as const, dot: 'bg-text-muted', note: 'No active billing cycle' }
              : subscription.status === 'active'
                ? { label: 'Paid', tone: 'success' as const, dot: 'bg-success-500', note: subscription.cancel_at_period_end ? 'Auto-renew disabled' : 'Payment confirmed' }
                : subscription.status === 'trialing'
                  ? { label: 'Trial Active', tone: 'warning' as const, dot: 'bg-warning-500', note: 'Billing starts after trial' }
                  : subscription.status === 'past_due'
                    ? { label: 'Past Due', tone: 'error' as const, dot: 'bg-error-500', note: 'Payment action required' }
                    : { label: subscription.status_display || subscription.status, tone: 'error' as const, dot: 'bg-error-500', note: 'Check billing details' }

            const latestRef = history[0]?.stripe_subscription_id || events[0]?.event_type_display || '—'
            return (
              <>
                <Card className="p-4 flex flex-col justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Payment Status</p>
                  <div className="flex items-center gap-2">
                    <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', paymentState.dot)} aria-hidden="true" />
                    <Badge variant={paymentState.tone}>{paymentState.label}</Badge>
                  </div>
                  <p className="text-xs text-text-muted">{paymentState.note}</p>
                </Card>
                <Card className="p-4 flex flex-col justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Current Charge</p>
                  <p className="font-display text-2xl font-bold text-text-primary">
                    {subscription?.plan
                      ? formatPrice(Number(subscription.plan.price), subscription.plan.currency || 'INR')
                      : '₹0'}
                  </p>
                  <p className="text-xs text-text-muted">
                    {subscription?.plan
                      ? `Billed per ${subscription.plan.interval === 'year' ? 'year' : 'month'}`
                      : 'Plans start at ₹49/mo'}
                  </p>
                </Card>
                <Card className="p-4 flex flex-col justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    {subscription?.cancel_at_period_end ? 'Access Until' : 'Next Renewal'}
                  </p>
                  <p className="font-display text-lg font-bold text-text-primary">
                    {subscription?.current_period_end ? formatDate(subscription.current_period_end) : '—'}
                  </p>
                  <p className="text-xs text-text-muted">
                    {subscription?.days_remaining != null ? `${subscription.days_remaining} day(s) remaining` : 'No upcoming charge'}
                  </p>
                </Card>
                <Card className="p-4 flex flex-col justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">Latest Reference</p>
                  <p className="font-mono text-xs font-semibold text-text-primary truncate" title={String(latestRef)}>
                    {String(latestRef)}
                  </p>
                  <p className="text-xs text-text-muted">
                    {history.length} invoice{history.length === 1 ? '' : 's'} recorded
                  </p>
                </Card>
              </>
            )
          })()}
        </div>

        {/* Available Plans */}
        <div>
          <h2 className="font-display text-2xl font-bold text-text-primary mb-4">All-Access Plans</h2>
          {loadingPlans ? (
            <div className="grid md:grid-cols-2 gap-6">
              {[1, 2].map((i) => <Card key={i} className="animate-pulse h-64" />)}
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {plans.map((plan: any) => {
                const isCurrent = subscription?.plan?.id === plan.id
                return (
                  <Card
                    key={plan.id}
                    className={cn(
                      'relative overflow-visible flex flex-col p-6 h-full',
                      isCurrent && 'border-2 border-primary-500 shadow-lg'
                    )}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-display text-xl font-bold text-text-primary">{plan.name}</h3>
                      {isCurrent ? (
                        <Badge variant="primary">Current Plan</Badge>
                      ) : plan.savings_percentage > 0 ? (
                        <Badge variant="success">Save {plan.savings_percentage}%</Badge>
                      ) : null}
                    </div>
                    <div className="flex items-baseline gap-1 mb-4">
                      <span className="font-display text-3xl font-bold text-text-primary">{formatPrice(Number(plan.price), plan.currency || 'INR')}</span>
                      <span className="text-text-muted text-sm">/{plan.interval === 'month' ? 'mo' : 'yr'}</span>
                    </div>
                    <ul className="space-y-2 mb-6 flex-1">
                      {(plan.features || []).map((f: string, i: number) => (
                        <li key={i} className="flex items-center gap-2 text-sm text-text-secondary capitalize">
                          <CheckCircle className="h-4 w-4 text-primary-500 shrink-0" />
                          {String(f).replace(/_/g, ' ')}
                        </li>
                      ))}
                    </ul>
                    <Button
                      className="w-full"
                      variant={isCurrent ? 'secondary' : plan.is_popular ? 'primary' : 'outline'}
                      disabled={isCurrent}
                      onClick={() => !isCurrent && handleSubscribe(plan)}
                    >
                      {isCurrent ? 'Active Plan' : `Switch to ${plan.name}`}
                    </Button>
                  </Card>
                )
              })}
            </div>
          )}
        </div>

        {/* Subscription History */}
        <Card className="p-6">
          <h2 className="font-display text-xl font-bold text-text-primary mb-4 flex items-center gap-2">
            <History className="h-5 w-5 text-primary-500" />
            Subscription History
          </h2>
          {history.length === 0 ? (
            <p className="text-sm text-text-muted">No past subscriptions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-bg-secondary text-text-muted text-xs uppercase tracking-wider border-b border-border-primary">
                  <tr>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Period</th>
                    <th className="px-4 py-3">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-primary">
                  {history.map((sub: any) => (
                    <tr key={sub.id} className="hover:bg-bg-secondary/60">
                      <td className="px-4 py-3 font-semibold text-text-primary">{sub.plan?.name}</td>
                      <td className="px-4 py-3 font-mono text-text-primary">
                        {formatPrice(Number(sub.plan?.price || 0), sub.plan?.currency || 'INR')}/{sub.plan?.interval === 'year' ? 'yr' : 'mo'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={sub.status === 'active' ? 'success' : sub.status === 'trialing' ? 'warning' : 'ghost'}>
                          {sub.status_display || sub.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-text-muted text-xs">
                        {formatDate(sub.current_period_start)} – {formatDate(sub.current_period_end)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-text-muted">
                        {sub.stripe_subscription_id}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Billing Events Audit Log */}
        <Card className="p-6">
          <h2 className="font-display text-xl font-bold text-text-primary mb-4 flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary-500" />
            Billing Activity & Audit Log
          </h2>
          {events.length === 0 ? (
            <p className="text-sm text-text-muted">No billing events recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {events.map((evt: any) => (
                <div
                  key={evt.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-bg-secondary border border-border-primary text-sm"
                >
                  <div className="flex items-start sm:items-center gap-3">
                    <Badge variant="primary" size="sm">{evt.event_type_display || evt.event_type}</Badge>
                    <span className="text-text-primary font-medium">{evt.description}</span>
                  </div>
                  <span className="text-xs font-mono text-text-muted">
                    {new Date(evt.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </DashboardLayout>
  )
}
