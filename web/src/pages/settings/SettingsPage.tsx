'use client'

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Card } from '../../components/ui/Card'
import { DashboardLayout } from '../../components/layout'
import { api } from '../../services/api'
import { useAuthStore } from '../../store'
import { User, Mail, Phone, ExternalLink, CheckCircle2, Clock } from 'lucide-react'
import toast from 'react-hot-toast'

const REASON_OPTIONS = [
  { value: 'too_expensive', label: 'Pricing is too high' },
  { value: 'not_using', label: "I'm not using the platform enough" },
  { value: 'missing_content', label: "Courses I need aren't available" },
  { value: 'technical_issues', label: 'Technical or streaming issues' },
  { value: 'switching_platform', label: 'Switching to another platform' },
  { value: 'privacy_concerns', label: 'Privacy or data concerns' },
  { value: 'other', label: 'Other reason' },
]

const EXPERIENCE_OPTIONS = [
  { value: 'very_satisfied', label: 'Very satisfied' },
  { value: 'satisfied', label: 'Satisfied' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'dissatisfied', label: 'Dissatisfied' },
  { value: 'very_dissatisfied', label: 'Very dissatisfied' },
]

const RETURN_OPTIONS = [
  { value: 'yes', label: 'Yes, likely' },
  { value: 'maybe', label: 'Maybe in the future' },
  { value: 'no', label: 'No' },
]

const LEGAL_LINKS = [
  { label: 'Help Center', to: '/help', description: 'Guides, FAQs, and troubleshooting' },
  { label: 'Contact Support', to: '/contact', description: 'Reach our support and auditing team' },
  { label: 'Privacy Policy', to: '/privacy', description: 'How your account and data are handled' },
  { label: 'Terms of Service', to: '/terms', description: 'Platform terms and usage policies' },
  { label: 'Cookie Policy', to: '/cookies', description: 'Session and essential cookies overview' },
]

interface DeletionRequestRecord {
  id: number
  reason_display: string
  experience_display: string
  would_return_display: string
  additional_feedback: string
  status: 'pending' | 'approved' | 'rejected'
  status_display: string
  created_at: string
}

export function SettingsPage() {
  const { user } = useAuthStore()
  const [showSurvey, setShowSurvey] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [existingRequest, setExistingRequest] = useState<DeletionRequestRecord | null>(null)
  const [loadingStatus, setLoadingStatus] = useState(true)

  const [reason, setReason] = useState('')
  const [experienceRating, setExperienceRating] = useState('neutral')
  const [wouldReturn, setWouldReturn] = useState('maybe')
  const [additionalFeedback, setAdditionalFeedback] = useState('')

  useEffect(() => {
    let active = true
    api
      .getDeletionRequest()
      .then((res) => {
        if (active && res?.data) {
          setExistingRequest(res.data as DeletionRequestRecord)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingStatus(false)
      })
    return () => {
      active = false
    }
  }, [])

  const handleSubmitSurvey = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reason) {
      toast.error('Please select a reason for deleting your account.')
      return
    }
    setSubmitting(true)
    try {
      const res = await api.submitDeletionRequest({
        reason,
        experience_rating: experienceRating,
        would_return: wouldReturn,
        additional_feedback: additionalFeedback.trim(),
      })
      if (res?.data) {
        setExistingRequest(res.data as DeletionRequestRecord)
      }
      setShowSurvey(false)
      setReason('')
      setAdditionalFeedback('')
      toast.success('Deletion request submitted. Our auditing team will contact you.')
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        'Could not submit your deletion request. Please try again.'
      toast.error(msg)
      if (err?.response?.data?.data) {
        setExistingRequest(err.response.data.data as DeletionRequestRecord)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const isPending = existingRequest?.status === 'pending'

  return (
    <DashboardLayout>
      <div className="max-w-3xl space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-text-primary">Settings</h1>
          <p className="text-text-secondary mt-1">Manage your profile, support resources, and account status.</p>
        </div>

        {/* Profile */}
        <Card>
          <div className="flex items-center gap-4 pb-6 mb-6 border-b border-border-primary">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary-500 to-navy-900 flex items-center justify-center text-white font-bold text-xl shrink-0">
              {user?.first_name?.[0] || user?.email?.[0] || 'U'}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-navy-900 truncate">{user?.full_name || user?.email}</h2>
              <p className="text-sm text-text-muted truncate">{user?.email}</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                label="First Name"
                value={user?.first_name || ''}
                readOnly
                disabled
                leftIcon={<User className="h-5 w-5" />}
              />
              <Input
                label="Last Name"
                value={user?.last_name || ''}
                readOnly
                disabled
                leftIcon={<User className="h-5 w-5" />}
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                label="Email Address"
                type="email"
                value={user?.email || ''}
                readOnly
                disabled
                leftIcon={<Mail className="h-5 w-5" />}
              />
              <Input
                label="Mobile Number"
                type="tel"
                value={user?.phone || 'Not provided'}
                readOnly
                disabled
                leftIcon={<Phone className="h-5 w-5" />}
              />
            </div>
          </div>
        </Card>

        {/* Support & Legal */}
        <Card>
          <h2 className="text-lg font-semibold text-text-primary mb-4">Support &amp; Legal</h2>
          <div className="divide-y divide-border-primary">
            {LEGAL_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center justify-between gap-4 py-3.5 hover:bg-bg-secondary/60 -mx-2 px-2 rounded-lg transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-text-primary">{item.label}</p>
                  <p className="text-xs text-text-muted">{item.description}</p>
                </div>
                <ExternalLink className="h-4 w-4 text-text-muted shrink-0" aria-hidden="true" />
              </Link>
            ))}

            {/* Account Deletion row styled cleanly like the items above */}
            <div className="pt-3.5">
              {loadingStatus ? (
                <div className="py-1">
                  <p className="text-sm font-semibold text-text-primary">Delete Account</p>
                  <p className="text-xs text-text-muted">Checking request status...</p>
                </div>
              ) : isPending ? (
                <div className="space-y-2 py-1">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-text-primary">Delete Account</p>
                      <p className="text-xs text-text-muted">
                        Request submitted on {new Date(existingRequest.created_at).toLocaleDateString()} — pending review by our auditing team.
                      </p>
                    </div>
                    <Clock className="h-4 w-4 text-text-muted shrink-0" aria-hidden="true" />
                  </div>
                </div>
              ) : !showSurvey ? (
                <div className="space-y-2">
                  {existingRequest?.status === 'rejected' && (
                    <div className="rounded-xl border border-border-primary bg-bg-secondary p-3 flex items-start gap-2 text-xs text-text-secondary">
                      <CheckCircle2 className="h-4 w-4 text-primary-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>Your previous deletion request was reviewed and your account remains active.</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowSurvey(true)}
                    className="w-full flex items-center justify-between gap-4 py-1 hover:bg-bg-secondary/60 -mx-2 px-2 rounded-lg transition-colors text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-text-primary">Delete Account</p>
                      <p className="text-xs text-text-muted">Submit a request for our auditing team to review</p>
                    </div>
                    <span className="text-xs font-semibold text-text-secondary shrink-0">Request</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitSurvey} className="space-y-4 pt-1 pb-1">
                  <div>
                    <p className="text-sm font-semibold text-text-primary">Delete Account Request</p>
                    <p className="text-xs text-text-muted mt-0.5">
                      Complete this brief survey. Our auditing team will contact you before any action is taken.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="del-reason" className="block text-sm font-medium text-text-primary mb-1.5">
                      Why do you want to delete your account? <span className="text-error-600">*</span>
                    </label>
                    <select
                      id="del-reason"
                      required
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="w-full h-11 rounded-xl border border-border-primary bg-bg-card px-3.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                    >
                      <option value="">Select a reason...</option>
                      {REASON_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="del-experience" className="block text-sm font-medium text-text-primary mb-1.5">
                        How was your overall experience?
                      </label>
                      <select
                        id="del-experience"
                        value={experienceRating}
                        onChange={(e) => setExperienceRating(e.target.value)}
                        className="w-full h-11 rounded-xl border border-border-primary bg-bg-card px-3.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                      >
                        {EXPERIENCE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="del-return" className="block text-sm font-medium text-text-primary mb-1.5">
                        Would you consider returning in the future?
                      </label>
                      <select
                        id="del-return"
                        value={wouldReturn}
                        onChange={(e) => setWouldReturn(e.target.value)}
                        className="w-full h-11 rounded-xl border border-border-primary bg-bg-card px-3.5 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                      >
                        {RETURN_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="del-feedback" className="block text-sm font-medium text-text-primary mb-1.5">
                      Additional comments (optional)
                    </label>
                    <textarea
                      id="del-feedback"
                      rows={3}
                      maxLength={1000}
                      value={additionalFeedback}
                      onChange={(e) => setAdditionalFeedback(e.target.value)}
                      placeholder="Share anything that could help our team assist you..."
                      className="w-full rounded-xl border border-border-primary bg-bg-card px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary-500/30 resize-y"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button type="submit" variant="primary" isLoading={submitting}>
                      Submit Request
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      disabled={submitting}
                      onClick={() => setShowSurvey(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </Card>
      </div>
    </DashboardLayout>
  )
}
