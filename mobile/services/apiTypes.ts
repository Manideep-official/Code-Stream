export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: {
    message: string
    details?: Record<string, string[]>
  }
}

export interface LoginResponse {
  user: {
    id: number
    email: string
    first_name: string
    last_name: string
    role: string
    is_email_verified: boolean
  }
  access: string
  refresh: string
}

export interface RegisterResponse {
  user: {
    id: number
    email: string
    first_name: string
    last_name: string
    role: string
    is_email_verified: boolean
  }
  access: string
  refresh: string
}

export interface RegisterData {
  email: string
  password: string
  password_confirm: string
  first_name?: string
  last_name?: string
}

export interface LoginData {
  email: string
  password: string
}

export interface RefreshTokenResponse {
  access: string
  refresh: string
}

export interface UserProfile {
  id: number
  email: string
  first_name: string
  last_name: string
  role: string
  is_email_verified: boolean
  bio?: string
  avatar?: string
  country?: string
  phone?: string
  preferences?: Record<string, unknown>
  has_active_subscription?: boolean
  created_at: string
  updated_at: string
}

export interface SubscriptionPlan {
  id: number
  name: string
  stripe_price_id: string
  interval: 'month' | 'year'
  price: number
  currency: string
  features: string[]
  description: string
  is_active: boolean
  is_popular: boolean
  display_order: number
  trial_period_days: number
}

export interface Subscription {
  id: number
  user: number
  plan: SubscriptionPlan
  stripe_subscription_id: string
  stripe_customer_id: string
  status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'unpaid' | 'incomplete' | 'incomplete_expired' | 'paused'
  current_period_start: string
  current_period_end: string
  cancel_at_period_end: boolean
  canceled_at: string | null
  trial_start: string | null
  trial_end: string | null
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface Course {
  id: number
  title: string
  slug: string
  language: string
  description: string
  short_description: string
  thumbnail_url: string
  level: 'beginner' | 'intermediate' | 'advanced'
  instructor: number | null
  instructor_name?: string
  total_lessons: number
  total_duration_seconds: number
  tags: string[]
  prerequisites: string[]
  learning_outcomes: string[]
  is_published: boolean
  published_at: string | null
  created_at: string
  updated_at: string
}

export interface Module {
  id: number
  course: number
  title: string
  slug: string
  description: string
  order: number
  is_preview: boolean
  created_at: string
  updated_at: string
}

export interface Lesson {
  id: number
  module: number
  title: string
  slug: string
  description: string
  order: number
  duration_seconds: number
  is_preview: boolean
  is_published: boolean
  video_s3_key: string
  hls_playlist_path: string
  poster_image_url: string
  code_snippets: CodeSnippet[]
  resources: LessonResource[]
  notes: string
  is_accessible?: boolean
  quiz_id?: number | null
  quiz_title?: string | null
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
  file_s3_key: string
  file_size: number
  file_type: string
  order: number
  is_preview: boolean
  created_at: string
}

export interface Quiz {
  id: number
  lesson: number
  title: string
  description: string
  questions: QuizQuestion[]
  passing_score: number
  time_limit_minutes: number
  max_attempts: number
  randomize_questions: boolean
  created_at: string
  updated_at: string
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
  user: number
  answers: Record<string, unknown>
  score: number
  passed: boolean
  time_spent_seconds: number
  started_at: string
  completed_at: string | null
}

export interface UserProgress {
  id: number
  user: number
  lesson: number
  completed: boolean
  completed_at: string | null
  last_position_seconds: number
  watch_time_seconds: number
  completion_percentage: number
  last_accessed_at: string
}

export interface Certificate {
  id: number
  certificate_id: string
  user: number
  course: number
  course_slug?: string
  course_title: string
  user_name: string
  issued_at: string
  expires_at: string | null
  is_revoked: boolean
  final_score: number
  verification_url: string
  download_url?: string
}

export interface CourseEnrollment {
  id: number
  user: number
  course: number
  course_title: string
  enrolled_at: string
  completed_at: string | null
  last_accessed_at: string
  lessons_completed: number
  total_lessons: number
  completion_percentage: number
}