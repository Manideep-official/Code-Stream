export interface UserPreferences {
  theme?: 'light' | 'dark' | 'system'
  language?: string
  notifications?: {
    email?: boolean
    push?: boolean
    course_updates?: boolean
  }
  playback?: {
    default_speed?: number
    default_quality?: string
    autoplay_next?: boolean
  }
}

export interface User {
  id: number
  email: string
  first_name: string
  last_name: string
  full_name: string
  phone?: string
  role: string
  avatar?: string | null
  is_email_verified: boolean
  has_active_subscription: boolean
  preferences?: UserPreferences
  created_at?: string
  updated_at?: string
}

export interface Course {
  id: number
  title: string
  slug: string
  short_description?: string
  description?: string
  language: string
  level: string
  thumbnail_url?: string | null
  instructor_name?: string
  lesson_count?: number
  total_lessons?: number
  total_duration_seconds?: number
  duration_display?: string
  is_enrolled?: boolean
  progress_percentage?: number
  tags?: string[]
  prerequisites?: string[]
  learning_outcomes?: string[]
  modules?: Module[]
}

export interface Module {
  id: number
  title: string
  order: number
  is_preview?: boolean
  lessons: Lesson[]
}

export interface LessonResource {
  id?: number
  title: string
  file_size?: number
  is_preview?: boolean
  download_url?: string
}

export interface CodeSnippet {
  title?: string
  language?: string
  code: string
}

export interface Lesson {
  id: number
  title: string
  slug?: string
  order: number
  duration_seconds?: number
  is_preview?: boolean
  is_accessible?: boolean
  notes?: string
  code_snippets?: CodeSnippet[]
  resources?: LessonResource[]
  quiz_id?: number | null
  quiz_title?: string | null
  poster_image_url?: string | null
  progress?: {
    completed?: boolean
    completion_percentage?: number
    last_position_seconds?: number
  }
}

export interface CourseEnrollment {
  id: number
  course: Course
  completion_percentage: number
  lessons_completed: number
  total_lessons: number
  last_accessed_at?: string
}

export interface LessonProgress {
  id: number
  lesson: number | Lesson
  lesson_title?: string
  course_slug?: string
  course_title?: string
  lesson_poster_url?: string | null
  lesson_duration_seconds?: number
  watch_time_seconds?: number
  last_position_seconds?: number
  completion_percentage?: number
  completed?: boolean
}

export interface Certificate {
  id: number
  certificate_id: string
  course_title: string
  course_slug?: string
  user_name: string
  issued_at: string
  is_revoked?: boolean
  final_score: number
  verification_url?: string
  download_url?: string
}

export interface SubscriptionPlan {
  id: number
  name: string
  description?: string
  price: number | string
  currency: string
  interval: 'month' | 'year'
  is_popular?: boolean
  features?: string[]
}

export interface Subscription {
  id: number
  plan: SubscriptionPlan
  status: string
  status_display?: string
  days_remaining?: number
  current_period_end?: string
  cancel_at_period_end?: boolean
}

export interface ApiEnvelope<T = any> {
  success: boolean
  data?: T
  message?: string
  error?: {
    code?: string
    message?: string
  }
}
