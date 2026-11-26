'use client'

import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { api, queryKeys } from '../services/api'
import { useAuthStore } from '../store'
import { cn, formatPrice } from '../lib/utils'
import {
  ArrowRight,
  PlayCircle,
  BookOpen,
  Trophy,
  Zap,
  Shield,
  Users,
  CheckCircle,
  Code,
  Sparkles,
  Laptop,
  ListChecks,
  Clock,
} from 'lucide-react'

const features = [
  {
    icon: BookOpen,
    title: 'All-Access Course Library',
    description:
      'Unlimited access to all programming courses across C, Python, Java, TypeScript, and more. No per-course purchases ever.',
  },
  {
    icon: PlayCircle,
    title: 'Adaptive Video Streaming',
    description:
      'OTT-grade streaming with speed controls, progress resume, interactive code snippets, and module quizzes.',
  },
  {
    icon: Trophy,
    title: 'Verified Certificates',
    description:
      'Earn cryptographically verifiable certificates automatically upon course completion and verify anytime.',
  },
  {
    icon: Zap,
    title: 'Real-Time Progress Sync',
    description:
      'Continue right where you left off across sessions with automatic bookmarking and completion tracking.',
  },
  {
    icon: Shield,
    title: 'Strict OTT Access Control',
    description:
      'Role-based access, secure JWT authentication, free preview lessons for guests, and full catalog unlock for subscribers.',
  },
  {
    icon: Users,
    title: 'Built for Learners & Admins',
    description:
      'Student learning dashboard, interactive quizzes, instructor curriculum authoring, and full admin operations console.',
  },
]

const courseCategories = [
  { name: 'Python', filter: 'Python', description: 'Modern Python, automation & backend systems', icon: '🐍' },
  { name: 'C', filter: 'C', description: 'Pointers, memory safety & systems architecture', icon: '⚙️' },
  { name: 'Java', filter: 'Java', description: 'Spring Boot microservices & enterprise scale', icon: '☕' },
  { name: 'JavaScript', filter: 'JavaScript', description: 'Full-stack TypeScript, React & async patterns', icon: '📜' },
]

const howItWorksSteps = [
  {
    step: 1,
    title: 'Create Your Account',
    description: 'Sign up in seconds and preview introductory lessons across any programming track for free.',
  },
  {
    step: 2,
    title: 'Activate One All-Access Pass',
    description: 'Choose Monthly or Annual OTT membership — unlock every course, quiz, resource, and certificate.',
  },
  {
    step: 3,
    title: 'Learn, Quiz & Earn Certificates',
    description: 'Watch lessons, practice with code snippets, pass quizzes, and receive verified completion certificates.',
  },
]

const testimonials = [
  {
    name: 'Sarah Chen',
    role: 'Software Engineer',
    content:
      "CodeStream's all-access subscription changed how I learn. I mastered Python and Java architecture without buying separate courses.",
    avatar: 'SC',
  },
  {
    name: 'Marcus Johnson',
    role: 'Systems Developer',
    content:
      'Clean UI, crystal-clear curriculum structure, and instant resume on every lesson. The C Systems track is outstanding.',
    avatar: 'MJ',
  },
  {
    name: 'Priya Sharma',
    role: 'Full Stack Developer',
    content:
      'Having code snippets, notes, and quizzes right beside the video player makes studying genuinely productive.',
    avatar: 'PS',
  },
]

export function HomePage() {
  const { isAuthenticated, hasActiveSubscription } = useAuthStore()

  const { data: coursesData } = useQuery({
    queryKey: queryKeys.courses.list({ page_size: 3 }),
    queryFn: () => api.getCourses({ page_size: 3 }),
  })

  const { data: plansData } = useQuery({
    queryKey: queryKeys.subscriptions.plans,
    queryFn: () => api.getPlans(),
  })

  const featuredCourses = coursesData?.results || coursesData?.data || (Array.isArray(coursesData) ? coursesData : [])
  const plans = plansData?.results || plansData?.data || (Array.isArray(plansData) ? plansData : [])

  return (
    <div className="min-h-screen bg-white text-navy-900">
      {/* Hero Section matching UI-colour.html */}
      <section className="hero-gradient py-20 lg:py-24 border-b border-border-primary">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <span className="inline-flex items-center gap-2 bg-teal-200 text-teal-800 rounded-full px-4 py-2 text-xs font-bold tracking-wider uppercase">
                <Sparkles className="h-3.5 w-3.5" />
                OTT PROGRAMMING PLATFORM
              </span>

              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold leading-[1.15] text-navy-900">
                One subscription.{' '}
                <span className="text-primary-600">Every course unlocked.</span>
              </h1>

              <p className="text-lg text-text-muted leading-relaxed max-w-xl">
                Master C, Python, Java, and modern software engineering with Netflix-style all-access learning. No individual course purchases — subscribe once and learn everything.
              </p>

              <div className="flex flex-wrap gap-4 pt-2">
                <Button size="lg" asChild>
                  <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                    <span>{isAuthenticated ? 'Go to Dashboard' : 'Start Learning Free'}</span>
                    <ArrowRight className="h-5 w-5" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link to="/courses">Browse Courses</Link>
                </Button>
              </div>

              <div className="flex items-center gap-2 text-sm text-text-muted pt-2">
                <Shield className="h-4 w-4 text-primary-600 flex-shrink-0" />
                <span>Free preview lessons available • Cancel subscription anytime</span>
              </div>
            </div>

            {/* Right Hero Visual Card matching UI-colour.html */}
            <div className="lg:col-span-6">
              <div
                className="bg-white rounded-[28px] p-8 sm:p-10 text-center border border-border-primary"
                style={{ boxShadow: '0 20px 60px rgba(16, 42, 67, 0.10)' }}
              >
                <div className="w-28 h-28 rounded-full bg-teal-100 text-primary-600 flex items-center justify-center mx-auto mb-6">
                  <Code className="h-14 w-14" />
                </div>

                <h3 className="text-2xl font-bold text-navy-900 mb-2">
                  All-Access Developer Pass
                </h3>
                <p className="text-text-muted text-sm mb-6">
                  Stream C, Python, Java & Full-Stack tracks at your own pace.
                </p>

                <div className="bg-bg-secondary rounded-2xl p-5 text-left border border-border-primary">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-sm text-navy-900">Your Learning Journey</span>
                    <CheckCircle className="h-5 w-5 text-primary-600" />
                  </div>
                  <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-border-primary">
                    <div className="h-full bg-primary-600 rounded-full" style={{ width: '65%' }} />
                  </div>
                  <p className="text-xs text-text-muted mt-2">
                    {hasActiveSubscription
                      ? 'Active subscription — all modules & certificates unlocked.'
                      : 'Preview free intro lessons or unlock the entire library in 1 click.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="p-4 rounded-xl bg-bg-secondary border border-border-primary text-center">
                    <Laptop className="h-6 w-6 text-primary-600 mx-auto mb-2" />
                    <div className="text-xs font-bold text-navy-900">HD Streaming & Code</div>
                  </div>
                  <div className="p-4 rounded-xl bg-bg-secondary border border-border-primary text-center">
                    <ListChecks className="h-6 w-6 text-primary-600 mx-auto mb-2" />
                    <div className="text-xs font-bold text-navy-900">Quizzes & Certificates</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Courses Live Preview */}
      {featuredCourses.length > 0 && (
        <section className="py-16 lg:py-20 bg-white">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
              <div>
                <h2 className="text-3xl font-extrabold text-navy-900 mb-2">
                  Featured Programming Tracks
                </h2>
                <p className="text-text-muted max-w-xl">
                  Explore live courses available immediately in our library. Every track unlocks with a single subscription.
                </p>
              </div>
              <Button variant="outline" asChild>
                <Link to="/courses">
                  View All Courses <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {featuredCourses.slice(0, 3).map((course: any) => (
                <Link key={course.id} to={`/courses/${course.slug}`} className="group block">
                  <Card hover className="h-full flex flex-col p-6">
                    <div className="flex items-center justify-between mb-4">
                      <Badge variant="primary">{course.language}</Badge>
                      <Badge variant="outline" className="capitalize">{course.level}</Badge>
                    </div>
                    <h3 className="text-lg font-bold text-navy-900 group-hover:text-primary-600 transition-colors mb-2">
                      {course.title}
                    </h3>
                    <p className="text-sm text-text-muted mb-6 flex-1 line-clamp-2">
                      {course.short_description}
                    </p>
                    <div className="pt-4 border-t border-border-primary flex items-center justify-between text-xs font-semibold text-text-secondary">
                      <span className="flex items-center gap-1.5">
                        <BookOpen className="h-4 w-4 text-primary-600" />
                        {course.lesson_count ?? 0} lessons
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-primary-600" />
                        {course.duration_display || '20m'}
                      </span>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Language Tracks Section */}
      <section className="py-16 bg-bg-secondary border-y border-border-primary">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-extrabold text-navy-900 mb-3">Explore by Language</h2>
            <p className="text-text-muted max-w-2xl mx-auto">
              Choose your track — every language and future course is included in your single OTT pass.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {courseCategories.map((category) => (
              <Link
                key={category.name}
                to={`/courses?language=${encodeURIComponent(category.filter)}`}
                className="card p-6 text-left hover:-translate-y-1 transition-all group block"
              >
                <div className="w-12 h-12 rounded-xl bg-teal-100 flex items-center justify-center text-2xl mb-4">
                  {category.icon}
                </div>
                <h3 className="text-lg font-bold text-navy-900 group-hover:text-primary-600 transition-colors mb-1">
                  {category.name}
                </h3>
                <p className="text-sm text-text-muted">{category.description}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section matching UI-colour.html */}
      <section className="py-16 lg:py-20 bg-white" id="benefits">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-extrabold text-navy-900 mb-3">
              A simpler way to master programming
            </h2>
            <p className="text-text-muted max-w-xl mx-auto leading-relaxed">
              Designed to keep your learning journey clear, focused, and distraction-free.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <Card key={index} hover className="h-full p-7">
                <div className="w-14 h-14 rounded-2xl bg-teal-100 text-primary-600 flex items-center justify-center mb-5">
                  <feature.icon className="h-7 w-7" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-bold text-navy-900 mb-2">{feature.title}</h3>
                <p className="text-text-muted text-sm leading-relaxed">{feature.description}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section matching UI-colour.html */}
      <section className="py-16 lg:py-20 bg-bg-secondary border-y border-border-primary" id="how-it-works">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-extrabold text-navy-900 mb-3">How it works</h2>
            <p className="text-text-muted max-w-xl mx-auto">
              Three straightforward steps to begin your developer journey.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8 text-center">
            {howItWorksSteps.map((item) => (
              <div key={item.step} className="px-4">
                <div className="w-12 h-12 rounded-full bg-primary-600 text-white font-bold text-xl flex items-center justify-center mx-auto mb-5 shadow-sm">
                  {item.step}
                </div>
                <h3 className="text-lg font-bold text-navy-900 mb-2">{item.title}</h3>
                <p className="text-text-muted text-sm leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-16 lg:py-20 bg-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-extrabold text-navy-900 mb-3">Simple, Transparent Pricing</h2>
            <p className="text-text-muted max-w-xl mx-auto">
              No per-course fees. One subscription unlocks every single course on CodeStream.
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {(plans.length > 0
              ? plans
              : [
                  {
                    id: 1,
                    name: 'Monthly All-Access',
                    price: 19.99,
                    interval: 'month',
                    is_popular: false,
                    description: 'Unlimited access to all courses, modules, and certificates.',
                    features: ['All courses unlocked', 'Interactive quizzes', 'Verified certificates', 'Code snippets & resources'],
                  },
                  {
                    id: 2,
                    name: 'Annual Pro (Save 35%)',
                    price: 149.99,
                    interval: 'year',
                    is_popular: true,
                    description: 'Unlimited access for an entire year. Best value.',
                    features: ['All courses unlocked', 'Interactive quizzes', 'Verified certificates', 'Priority support'],
                  },
                ]
            ).map((plan: any) => (
              <Card
                key={plan.id || plan.name}
                className={cn(
                  'relative flex flex-col p-8',
                  plan.is_popular && 'border-2 border-primary-600 shadow-lg'
                )}
              >
                {plan.is_popular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                    <Badge variant="primary" size="lg">Most Popular</Badge>
                  </div>
                )}
                <div className="mb-6">
                  <h3 className="text-xl font-bold text-navy-900 mb-2">{plan.name}</h3>
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold text-navy-900">{formatPrice(Number(plan.price))}</span>
                    <span className="text-text-muted">/{plan.interval === 'year' ? 'year' : 'month'}</span>
                  </div>
                  {plan.description && (
                    <p className="text-sm text-text-muted mt-2">{plan.description}</p>
                  )}
                </div>
                <ul className="space-y-3 mb-8 flex-1">
                  {(plan.features || ['All courses unlocked', 'Verified certificates']).map((feat: string, idx: number) => (
                    <li key={idx} className="flex items-center gap-3 text-sm text-text-secondary">
                      <CheckCircle className="h-5 w-5 text-primary-600 flex-shrink-0" />
                      <span className="capitalize">{String(feat).replace(/_/g, ' ')}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  className="w-full"
                  variant={plan.is_popular ? 'primary' : 'outline'}
                  size="lg"
                  asChild
                >
                  <Link to="/pricing">Choose {plan.name.split(' ')[0]}</Link>
                </Button>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-16 bg-bg-secondary border-t border-border-primary">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-extrabold text-navy-900 mb-3">Trusted by Developers</h2>
            <p className="text-text-muted max-w-xl mx-auto">
              See what learners say about building real engineering skills on CodeStream.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {testimonials.map((t, index) => (
              <Card key={index} className="h-full p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-11 h-11 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
                    {t.avatar}
                  </div>
                  <div>
                    <p className="font-bold text-navy-900 text-sm">{t.name}</p>
                    <p className="text-xs text-text-muted">{t.role}</p>
                  </div>
                </div>
                <p className="text-sm text-text-secondary leading-relaxed">"{t.content}"</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Navy CTA Banner matching UI-colour.html */}
      <section className="py-16 lg:py-20 bg-white">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="cta-navy-banner text-center px-6 py-14 sm:p-16">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white mb-4">
              Ready to get started?
            </h2>
            <p className="text-[#d3e0ec] max-w-xl mx-auto mb-8 text-base sm:text-lg">
              Join developers mastering C, Python, Java, and modern architecture with one simple subscription.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button size="lg" asChild>
                <Link to={isAuthenticated ? '/courses' : '/register'}>
                  <span>{isAuthenticated ? 'Explore All Courses' : 'Start Your Journey'}</span>
                  <ArrowRight className="h-5 w-5" />
                </Link>
              </Button>
              <Link
                to="/pricing"
                className="inline-flex items-center justify-center px-6 py-3 rounded-lg text-base font-semibold border-2 border-[#d3e0ec]/40 text-white hover:bg-white/10 transition-colors"
              >
                View Pricing Plans
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
