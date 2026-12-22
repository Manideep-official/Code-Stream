// Core API Response Types
export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: ApiError
  message?: string
}

export interface ApiError {
  code: string
  message: string
  details?: Record<string, unknown>
}

export interface PaginatedResponse<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

// User Types
export interface User {
  id: number
  email: string
  first_name: string
  last_name: string
  full_name: string
  role: UserRole
  account_tier?: 'subscriber' | 'viewer'
  is_email_verified: boolean
  bio?: string
  avatar?: string
  country?: string
  phone: string
  preferences: UserPreferences
  has_active_subscription: boolean
  created_at: string
  updated_at: string
}

export type UserRole = 'student' | 'viewer' | 'subscriber'

export interface UserPreferences {
  theme?: 'light'
  language?: string
  notifications?: {
    email?: boolean
    push?: boolean
    marketing?: boolean
  }
  playback?: {
    speed?: number
    quality?: string
    autoplay?: boolean
  }
}

// Subscription Types
export interface SubscriptionPlan {
  id: number
  name: string
  stripe_price_id: string
  interval: 'month' | 'year'
  interval_display: string
  price: number
  currency: string
  features: string[]
  description: string
  is_active: boolean
  is_popular: boolean
  display_order: number
  trial_period_days: number
  savings_percentage: number
  created_at: string
  updated_at: string
}

export interface Subscription {
  id: number
  plan: SubscriptionPlan
  stripe_subscription_id: string
  stripe_customer_id: string
  status: SubscriptionStatus
  status_display: string
  current_period_start: string
  current_period_end: string
  cancel_at_period_end: boolean
  canceled_at: string | null
  trial_start: string | null
  trial_end: string | null
  is_active: boolean
  is_valid: boolean
  days_remaining: number
  is_on_trial: boolean
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
}

export type SubscriptionStatus =
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'unpaid'
  | 'incomplete'
  | 'incomplete_expired'
  | 'paused'

export interface CheckoutSessionResponse {
  session_id: string
  url: string
}

export interface CustomerPortalResponse {
  url: string
}

// Course Types
export interface Course {
  id: number
  title: string
  slug: string
  language: string
  short_description: string
  thumbnail_url: string
  level: CourseLevel
  instructor_name: string
  module_count: number
  lesson_count: number
  duration_display: string
  tags: string[]
  is_published: boolean
  published_at: string
  is_enrolled: boolean
  progress_percentage: number
  description?: string
  preview_video_url?: string
  estimated_duration_hours?: number
  prerequisites?: string[]
  learning_outcomes?: string[]
  modules?: Module[]
  meta_title?: string
  meta_description?: string
  created_at?: string
  updated_at?: string
}

export type CourseLevel = 'beginner' | 'intermediate' | 'advanced'

export interface Module {
  id: number
  course: number
  title: string
  slug: string
  description: string
  order: number
  is_preview: boolean
  lesson_count: number
  duration_seconds: number
  lessons: Lesson[]
  created_at: string
  updated_at: string
}

export interface Lesson {
  id: number
  module: number
  module_title: string
  course_title: string
  title: string
  slug: string
  description: string
  order: number
  duration_seconds: number
  duration_display: string
  is_preview: boolean
  is_published: boolean
  hls_playlist_path: string
  poster_image_url: string
  code_snippets: CodeSnippet[]
  notes: string
  is_accessible: boolean
  progress: LessonProgress | null
  resources: LessonResource[]
  created_at: string
  updated_at: string
}

export interface CodeSnippet {
  id: string
  title: string
  language: string
  code: string
  description?: string
}

export interface LessonResource {
  id: number
  title: string
  file_size: number
  file_type: string
  order: number
  is_preview: boolean
  download_url: string | null
  created_at: string
}

export interface LessonProgress {
  completed: boolean
  completion_percentage: number
  last_position_seconds: number
  watch_time_seconds: number
  last_accessed_at: string
}

export interface CourseEnrollment {
  id: number
  course: Course
  enrolled_at: string
  completed_at: string | null
  last_accessed_at: string
  lessons_completed: number
  total_lessons: number
  completion_percentage: number
}

// Quiz Types
export interface Quiz {
  id: number
  lesson: number
  lesson_title: string
  title: string
  description: string
  question_count: number
  passing_score: number
  time_limit_minutes: number
  max_attempts: number
  randomize_questions: boolean
  questions?: QuizQuestion[]
}

export interface QuizQuestion {
  id: string
  type: 'multiple_choice' | 'code_output' | 'true_false'
  text: string
  options: string[]
  correct_answer: string | number
  explanation?: string
  code?: string
  language?: string
}

export interface QuizAttempt {
  id: number
  quiz: number
  quiz_title: string
  answers: Record<string, unknown>
  score: number
  passed: boolean
  time_spent_seconds: number
  started_at: string
  completed_at: string | null
}

export interface QuizSubmitResponse {
  score: number
  passed: boolean
  correct: number
  total: number
  attempt: QuizAttempt
}

// Progress Types
export interface UserProgress {
  id: number
  lesson: number
  lesson_title: string
  lesson_order: number
  module_title: string
  course_title: string
  completed: boolean
  completed_at: string | null
  last_position_seconds: number
  watch_time_seconds: number
  completion_percentage: number
  last_accessed_at: string
}

// Certificate Types
export interface Certificate {
  id: number
  certificate_id: string
  course: number
  course_title: string
  user_name: string
  issued_at: string
  expires_at: string | null
  is_revoked: boolean
  final_score: number
  verification_url: string
}

// Media Streaming Types
export interface StreamUrlResponse {
  stream_url: string
  expires_in_minutes: number
  lesson: {
    id: number
    title: string
    duration_seconds: number
  }
}

// UI State Types
export interface ToastMessage {
  id: string
  type: 'success' | 'error' | 'warning' | 'info' | 'loading'
  message: string
  duration?: number
}

export interface ModalState {
  isOpen: boolean
  type?: string
  data?: unknown
}

export interface SidebarState {
  isOpen: boolean
  isCollapsed: boolean
}

// Form Types
export interface LoginFormData {
  email: string
  password: string
  rememberMe?: boolean
}

export interface RegisterFormData {
  email: string
  password: string
  passwordConfirm: string
  firstName: string
  lastName: string
}

export interface PasswordChangeFormData {
  oldPassword: string
  newPassword: string
  newPasswordConfirm: string
}

export interface ProfileUpdateFormData {
  firstName: string
  lastName: string
  bio: string
  avatar: string
  country: string
  phone: string
  preferences: UserPreferences
}

// Filter Types
export interface CourseFilters {
  language?: string
  level?: CourseLevel
  tag?: string
  instructor?: string
  search?: string
  ordering?: string
  page?: number
  pageSize?: number
}

// Theme Types
export type Theme = 'light' | 'dark' | 'system'

// Video Player Types
export interface PlayerState {
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  playbackRate: number
  quality: string
  isFullscreen: boolean
  isPiP: boolean
  buffered: TimeRanges | null
  error: Error | null
}

export interface QualityOption {
  label: string
  value: string
  bitrate: number
}

// Navigation Types
export interface NavItem {
  label: string
  href: string
  icon?: React.ReactNode
  badge?: string | number
  children?: NavItem[]
}

// Breadcrumb Types
export interface BreadcrumbItem {
  label: string
  href?: string
  isCurrent?: boolean
}

// Stats Types
export interface DashboardStats {
  totalCourses: number
  completedCourses: number
  inProgressCourses: number
  totalWatchTime: number
  currentStreak: number
  longestStreak: number
  certificatesEarned: number
  nextCertificate?: Certificate
}