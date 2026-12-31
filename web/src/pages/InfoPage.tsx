'use client'

import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AppShell } from '../components/layout'
import { useAuthStore } from '../store'
import { cn } from '../lib/utils'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { api } from '../services/api'
import { Activity, BookOpen, HelpCircle, Shield, Mail } from 'lucide-react'

interface InfoPageProps {
  page: 'about' | 'docs' | 'help' | 'contact' | 'privacy' | 'terms' | 'cookies' | 'status'
}

const pageContent: Record<InfoPageProps['page'], { title: string; subtitle: string; body: string[] }> = {
  about: {
    title: 'About MadhuTechSkills',
    subtitle: 'One subscription. Unlimited access to every programming course.',
    body: [
      'MadhuTechSkills is an engineering education platform delivering structured courses across programming, automation testing, and systems architecture.',
      'Instead of purchasing isolated courses one by one, learners activate one membership to unlock the entire library, interactive quizzes, code snippets, and verified certificates.',
    ],
  },
  docs: {
    title: 'Platform Documentation',
    subtitle: 'How MadhuTechSkills courses, assessments, and memberships work.',
    body: [
      '1. Browse Courses: Guests and free accounts can explore the full catalog and watch free preview lessons in every track.',
      '2. All-Access Subscription: Upgrading on the Pricing page immediately unlocks every module, code snippet, downloadable resource, and quiz across all languages.',
      '3. Verified Certificates: Reaching 100% completion on any course automatically generates a unique verification ID viewable under Certificates.',
    ],
  },
  help: {
    title: 'Help Center',
    subtitle: 'Answers to common questions about your account and learning experience.',
    body: [
      'Forgot your password? Use the Reset Password flow from Sign In to receive a reset token.',
      'Need to update your billing cycle or cancel renewal? Manage everything directly inside Settings → Billing.',
      'Need further support? Contact our team anytime from the Contact page.',
    ],
  },
  contact: {
    title: 'Contact MadhuTechSkills',
    subtitle: 'Questions, enterprise partnerships, or curriculum suggestions.',
    body: [
      'Reach our engineering & support team anytime at support@madhutechskills.com.',
      'We respond to all learner and instructor inquiries within 1 business day.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    subtitle: 'How we protect your account data and learning records.',
    body: [
      'MadhuTechSkills collects only the account details, learning progress, and billing identifiers necessary to deliver your courses and issue certificates.',
      'Authentication uses short-lived JWT Bearer tokens and secure password hashing. We never sell learner data to third parties.',
    ],
  },
  terms: {
    title: 'Terms of Service',
    subtitle: 'Membership rules and content access policies.',
    body: [
      'Active subscribers receive unlimited personal access to all published courses during their billing period.',
      'Course videos, downloadable starter files, and quizzes are licensed for individual educational use.',
    ],
  },
  cookies: {
    title: 'Cookie & Token Policy',
    subtitle: 'Essential session storage used for authentication and preferences.',
    body: [
      'MadhuTechSkills stores minimal browser storage keys required to maintain authenticated sessions and user theme/playback preferences.',
    ],
  },
  status: {
    title: 'System Status',
    subtitle: 'Live health diagnostics for the MadhuTechSkills API and services.',
    body: [],
  },
}

export function InfoPage({ page }: InfoPageProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const { data: healthData, isLoading } = useQuery({
    queryKey: ['public', 'health'],
    queryFn: () => api.healthCheck(),
    enabled: page === 'status',
  })

  const content = pageContent[page]

  return (
    <AppShell>
      <div className={cn(isAuthenticated ? 'space-y-6 max-w-4xl' : '')}>
        {isAuthenticated ? (
          <div>
            <h1 className="text-3xl font-bold text-text-primary mb-1.5">{content.title}</h1>
            <p className="text-text-secondary">{content.subtitle}</p>
          </div>
        ) : (
          <div className="hero-gradient border-b border-border-primary py-14">
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-4xl">
              <h1 className="text-3xl sm:text-4xl font-extrabold text-navy-900 mb-3">{content.title}</h1>
              <p className="text-lg text-text-muted">{content.subtitle}</p>
            </div>
          </div>
        )}

        <div className={cn(!isAuthenticated && 'container mx-auto px-4 sm:px-6 lg:px-8 py-12 max-w-4xl')}>
        {page === 'status' ? (
          <Card className="p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border-primary pb-4">
              <div className="flex items-center gap-3">
                <Activity className="h-6 w-6 text-primary-600" />
                <div>
                  <h2 className="font-bold text-navy-900">MadhuTechSkills REST API</h2>
                  <p className="text-xs text-text-muted">Version {healthData?.version || '1.0.0'}</p>
                </div>
              </div>
              <Badge variant={isLoading ? 'warning' : healthData?.status === 'healthy' ? 'success' : 'error'} size="lg">
                {isLoading ? 'Checking...' : healthData?.status === 'healthy' ? 'All Systems Operational' : 'Degraded'}
              </Badge>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-bg-secondary border border-border-primary">
                <p className="text-xs text-text-muted mb-1">Authentication</p>
                <p className="font-bold text-navy-900">Operational</p>
              </div>
              <div className="p-4 rounded-xl bg-bg-secondary border border-border-primary">
                <p className="text-xs text-text-muted mb-1">Course Catalog & Player</p>
                <p className="font-bold text-navy-900">Operational</p>
              </div>
              <div className="p-4 rounded-xl bg-bg-secondary border border-border-primary">
                <p className="text-xs text-text-muted mb-1">Database Engine</p>
                <p className="font-bold text-navy-900">Connected</p>
              </div>
            </div>
          </Card>
        ) : (
          <Card className="p-5 sm:p-8 space-y-5">
            {content.body.map((para, idx) => (
              <p key={idx} className="text-text-secondary leading-relaxed">
                {para}
              </p>
            ))}
            <div className="pt-4 border-t border-border-primary flex flex-wrap gap-3">
              <Button asChild><Link to="/courses"><BookOpen className="h-4 w-4 mr-1" /> Explore Courses</Link></Button>
              <Button variant="outline" asChild><Link to="/pricing">View Pricing</Link></Button>
              {page === 'contact' && (
                <Button variant="ghost" asChild>
                  <a href="mailto:support@madhutechskills.com"><Mail className="h-4 w-4 mr-1" /> support@madhutechskills.com</a>
                </Button>
              )}
              {page === 'help' && (
                <Button variant="ghost" asChild>
                  <Link to="/status"><HelpCircle className="h-4 w-4 mr-1" /> System Status</Link>
                </Button>
              )}
              {page === 'privacy' && (
                <Button variant="ghost" asChild>
                  <Link to="/terms"><Shield className="h-4 w-4 mr-1" /> Terms of Service</Link>
                </Button>
              )}
            </div>
          </Card>
        )}
      </div>
      </div>
    </AppShell>
  )
}
