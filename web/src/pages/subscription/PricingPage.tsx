'use client'

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { AppShell } from '../../components/layout'
import { api, queryKeys } from '../../services/api'
import { useAuthStore } from '../../store'
import {
  CheckCircle,
  Shield,
  Code,
  Globe,
  Zap,
  Award,
  ChevronDown,
  BookOpen,
} from 'lucide-react'
import { formatPrice, cn } from '../../lib/utils'
import toast from 'react-hot-toast'

const features = [
  { icon: BookOpen, title: 'All-Access Library', description: 'Every programming track across C, Python, Java, JavaScript & more.' },
  { icon: Zap, title: 'Adaptive Video Playback', description: 'Smooth HD streaming, speed controls, progress sync, and seamless resume.' },
  { icon: Code, title: 'Code-First Learning', description: 'Syntax-ready code snippets, downloadable resources, and quizzes.' },
  { icon: Award, title: 'Verified Certificates', description: 'Cryptographically verifiable certificates issued automatically on completion.' },
  { icon: Globe, title: 'Cross-Platform Sync', description: 'Start on desktop, continue seamlessly across devices.' },
  { icon: Shield, title: 'Enterprise Security', description: 'JWT authentication, role-based access control, and protected streaming.' },
]

const faqs = [
  {
    q: 'Does one subscription really unlock all courses?',
    a: 'Yes. One MadhuTechSkills membership unlocks every published course, module, quiz, lab file, and certificate—with zero individual course purchases.',
  },
  {
    q: 'Can I cancel anytime?',
    a: 'Yes, you can cancel your subscription at any time from your Billing Settings. You will continue to have full access until the end of your current billing period.',
  },
  {
    q: 'Can I preview courses before subscribing?',
    a: 'Yes! Every course includes free preview lessons so you can test the instructor style and player quality before upgrading.',
  },
  {
    q: 'Can I switch plans later?',
    a: 'Yes, you can upgrade between Monthly and Annual plans from your Billing page at any time.',
  },
]

export function PricingPage() {
  const navigate = useNavigate()
  const { isAuthenticated, hasActiveSubscription } = useAuthStore()
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly')
  const [subscribingId, setSubscribingId] = useState<number | null>(null)
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  const { data: plansData, isLoading } = useQuery({
    queryKey: queryKeys.subscriptions.plans,
    queryFn: () => api.getPlans(),
  })

  const plans = plansData?.results || plansData?.data || (Array.isArray(plansData) ? plansData : [])

  const handleSubscribe = async (plan: any) => {
    if (!isAuthenticated) {
      toast('Please sign in first to activate your subscription')
      navigate('/login?callbackUrl=/pricing')
      return
    }

    setSubscribingId(plan.id)
    try {
      const origin = window.location.origin
      const response = await api.createCheckoutSession(
        plan.id,
        `${origin}/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
        `${origin}/pricing`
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
        toast.error(response.error?.message || 'Failed to start checkout')
      }
    } catch {
      toast.error('Failed to start checkout. Please try again.')
    } finally {
      setSubscribingId(null)
    }
  }

  return (
    <AppShell>
      <div className={cn(isAuthenticated && 'space-y-8')}>
        {isAuthenticated ? (
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-primary-600 font-semibold mb-1">
                Membership
              </p>
              <h1 className="text-3xl font-bold text-text-primary">Plans & Pricing</h1>
              <p className="text-text-secondary mt-1">
                One subscription unlocks every course, quiz, lab file, and certificate.
              </p>
            </div>
            {hasActiveSubscription && (
              <Badge variant="success" size="lg" className="gap-1.5 self-start sm:self-auto">
                <CheckCircle className="h-4 w-4" aria-hidden="true" />
                Active Membership
              </Badge>
            )}
          </div>
        ) : (
          <div className="hero-gradient border-b border-border-primary py-16">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 text-center max-w-3xl">
              <Badge variant="primary" size="lg" className="mb-5">
                <Zap className="h-4 w-4" />
                All-Access Membership · Cancel Anytime
              </Badge>
              <h1 className="text-4xl sm:text-5xl font-extrabold text-navy-900 mb-5">
                Simple, Transparent <span className="text-primary-600">Pricing</span>
              </h1>
              <p className="text-lg text-text-muted max-w-2xl mx-auto">
                One subscription. Unlimited access to every programming course, interactive quiz, and certificate on MadhuTechSkills.
              </p>
            </div>
          </div>
        )}

        <div className={cn(!isAuthenticated && 'container mx-auto px-4 sm:px-6 lg:px-8 py-14')}>
        {/* Billing Toggle */}
        <div className={cn('max-w-md mx-auto', isAuthenticated ? 'mb-8' : 'mb-12')}>
          <div className="bg-bg-secondary border border-border-primary rounded-xl p-1.5 flex">
            <button
              onClick={() => setBillingCycle('monthly')}
              className={cn(
                'flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all cursor-pointer',
                billingCycle === 'monthly' ? 'bg-white text-navy-900 shadow-sm' : 'text-text-muted hover:text-navy-900'
              )}
            >
              Monthly Billing
            </button>
            <button
              onClick={() => setBillingCycle('annual')}
              className={cn(
                'flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all cursor-pointer',
                billingCycle === 'annual' ? 'bg-white text-navy-900 shadow-sm' : 'text-text-muted hover:text-navy-900'
              )}
            >
              Annual <span className="ml-1.5 text-xs text-primary-600 font-bold">Best Value</span>
            </button>
          </div>
        </div>

        {/* Plans Grid */}
        <div className="max-w-5xl mx-auto">
          {isLoading ? (
            <div className="grid md:grid-cols-2 gap-8 mb-16">
              {[1, 2].map((i) => (
                <Card key={i} className="animate-pulse h-80 p-8" />
              ))}
            </div>
          ) : plans.length === 0 ? (
            <Card className="p-8 text-center mb-16 max-w-xl mx-auto">
              <h3 className="text-xl font-bold text-navy-900 mb-2">Membership plans are being refreshed</h3>
              <p className="text-sm text-text-muted mb-5">
                Plans start at ₹49/month for unlimited access. Please check back shortly or contact support.
              </p>
              <Button variant="outline" onClick={() => window.location.reload()}>
                Retry Loading Plans
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-20 pt-4">
              {plans.map((plan: any) => {
                const isSelectedCycle =
                  (billingCycle === 'annual' && plan.interval === 'year') ||
                  (billingCycle === 'monthly' && plan.interval === 'month')
                return (
                  <Card
                    key={plan.id}
                    className={cn(
                      'relative overflow-visible flex flex-col p-6 sm:p-8 h-full transition-all',
                      isSelectedCycle && 'border-2 border-primary-600 shadow-lg ring-1 ring-primary-500/15'
                    )}
                  >
                    {plan.is_popular && (
                      <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-10 whitespace-nowrap">
                        <Badge variant="primary" size="md" className="shadow-sm border border-primary-300/60">
                          Most Popular
                        </Badge>
                      </div>
                    )}

                    <div className="mb-6">
                      <h3 className="text-xl font-bold text-navy-900">{plan.name}</h3>
                      <div className="flex items-baseline gap-1 mt-3">
                        <span className="text-4xl font-extrabold text-navy-900">{formatPrice(Number(plan.price), plan.currency || 'INR')}</span>
                        <span className="text-text-muted">/{plan.interval === 'year' ? 'year' : 'month'}</span>
                      </div>
                      {plan.interval === 'year' && (
                        <p className="text-sm text-primary-700 font-medium mt-1">
                          {formatPrice(Number(plan.price) / 12, plan.currency || 'INR')}/mo billed annually
                        </p>
                      )}
                      {plan.description && (
                        <p className="text-sm text-text-muted mt-2">{plan.description}</p>
                      )}
                    </div>

                    <ul className="space-y-3 mb-8 flex-1">
                      {(plan.features || []).map((feature: string, i: number) => (
                        <li key={i} className="flex items-center gap-3 text-sm text-text-secondary">
                          <CheckCircle className="h-5 w-5 text-primary-600 flex-shrink-0" />
                          <span className="capitalize">{String(feature).replace(/_/g, ' ')}</span>
                        </li>
                      ))}
                    </ul>

                    {hasActiveSubscription ? (
                      <Button variant="outline" size="lg" className="w-full" asChild>
                        <Link to="/settings/billing">Manage Active Subscription</Link>
                      </Button>
                    ) : (
                      <Button
                        className="w-full"
                        variant={isSelectedCycle ? 'primary' : 'outline'}
                        size="lg"
                        isLoading={subscribingId === plan.id}
                        onClick={() => handleSubscribe(plan)}
                      >
                        Activate {plan.name}
                      </Button>
                    )}
                  </Card>
                )
              })}
            </div>
          )}

          {/* Included Features */}
          <div className="mb-20">
            <h2 className="text-3xl font-extrabold text-navy-900 text-center mb-10">
              Everything Included in Your Pass
            </h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feature) => (
                <Card key={feature.title} className="p-6 h-full">
                  <div className="w-12 h-12 mb-4 rounded-xl bg-teal-100 text-primary-600 flex items-center justify-center">
                    <feature.icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-bold text-navy-900 mb-2">{feature.title}</h3>
                  <p className="text-sm text-text-muted">{feature.description}</p>
                </Card>
              ))}
            </div>
          </div>

          {/* FAQ Accordion */}
          <div className="mb-16">
            <h2 className="text-3xl font-extrabold text-navy-900 text-center mb-10">
              Frequently Asked Questions
            </h2>
            <div className="max-w-3xl mx-auto space-y-3">
              {faqs.map((faq, i) => {
                const isOpen = openFaq === i
                return (
                  <Card key={i} padding="none" className="overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : i)}
                      className="w-full px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-left font-bold text-navy-900 hover:bg-bg-secondary/50 transition-colors cursor-pointer"
                    >
                      <span className="min-w-0">{faq.q}</span>
                      <ChevronDown className={cn('h-5 w-5 shrink-0 text-text-muted transition-transform', isOpen && 'rotate-180')} />
                    </button>
                    {isOpen && (
                      <div className="px-6 py-4 text-sm text-text-secondary border-t border-border-primary bg-bg-secondary/40">
                        {faq.a}
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          </div>
        </div>
      </div>
      </div>
    </AppShell>
  )
}
