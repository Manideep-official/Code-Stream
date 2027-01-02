export interface AnalyticsSummary {
  total_students: number
  active_members: number
  inactive_members: number
  active_accounts: number
  inactive_accounts: number
  estimated_mrr_inr: number
  estimated_arr_inr: number
  total_enrollments: number
  total_watch_hours: number
  total_certificates_issued: number
  deleted_accounts?: number
  pending_deletion_requests?: number
}

export interface UsersMetrics {
  total_users: number
  total_students: number
  total_instructors: number
  total_admins: number
  active_accounts: number
  inactive_accounts: number
  verified_emails: number
  unverified_emails: number
  new_signups_today: number
  new_signups_7d: number
  new_signups_30d: number
  recently_active_7d: number
  recently_active_30d: number
}

export interface PlanBreakdownItem {
  plan_id: number
  name: string
  interval: string
  price: number
  currency: string
  active_count: number
}

export interface MembershipMetrics {
  active_members: number
  inactive_students: number
  trialing_members: number
  canceled_members: number
  past_due_members: number
  estimated_mrr_inr: number
  estimated_arr_inr: number
  subscriptions_by_plan: PlanBreakdownItem[]
}

export interface CourseBreakdownItem {
  id: number
  title: string
  slug: string
  language: string
  level: string
  is_published: boolean
  enrollments: number
  completions: number
  completion_rate_pct: number
  avg_completion_pct: number
}

export interface CourseMetrics {
  total_courses: number
  published_courses: number
  draft_courses: number
  total_modules: number
  total_lessons: number
  published_lessons: number
  total_enrollments: number
  completed_enrollments: number
  total_watch_hours: number
  total_certificates_issued: number
  quiz_attempts: number
  quiz_pass_rate_pct: number
  quiz_avg_score_pct: number
  course_breakdown: CourseBreakdownItem[]
}

export interface DailySignupPoint {
  date: string
  count: number
}

export interface SubscriptionRow {
  id: number
  user_email: string
  plan_name: string
  interval: string
  price: number
  currency: string
  status: string
  cancel_at_period_end: boolean
  current_period_end: string | null
  created_at: string
}

export interface AnalyticsOverview {
  generated_at: string
  summary: AnalyticsSummary
  users: UsersMetrics
  memberships: MembershipMetrics
  courses: CourseMetrics
  daily_signups_14d: DailySignupPoint[]
  recent_subscriptions: SubscriptionRow[]
}

export type MemberFilterStatus = 'all' | 'active' | 'inactive' | 'disabled'

export interface MemberRow {
  id: number
  email: string
  full_name: string
  phone: string
  is_active: boolean
  is_email_verified: boolean
  membership_status: 'active' | 'inactive'
  enrollments_count: number
  watch_minutes: number
  certificates_count: number
  created_at: string
  last_login: string | null
}

export interface MembersPage {
  count: number
  page: number
  page_size: number
  results: MemberRow[]
}

export interface DeletionRequestItem {
  id: number
  user_id: number | null
  user_email: string
  user_full_name: string
  user_phone: string
  reason: string
  reason_display: string
  experience_rating: string
  experience_display: string
  would_return: string
  would_return_display: string
  additional_feedback: string
  status: 'pending' | 'approved' | 'rejected'
  status_display: string
  admin_notes: string
  reviewed_by_email: string
  reviewed_at: string | null
  deleted_at: string | null
  created_at: string
}

export interface DeletionRequestsPayload {
  counts: {
    pending: number
    deleted: number
    rejected: number
  }
  pending: DeletionRequestItem[]
  deleted_accounts: DeletionRequestItem[]
  rejected: DeletionRequestItem[]
}
