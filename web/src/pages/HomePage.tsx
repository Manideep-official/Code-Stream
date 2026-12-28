'use client'

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { api, queryKeys } from '../services/api'
import { useAuthStore } from '../store'
import { cn, formatPrice } from '../lib/utils'
import {
  Reveal,
  StaggerGrid,
  StaggerItem,
  KineticLift,
  StatusPulse,
  EDITORIAL_EASE,
} from '../components/motion/MotionPrimitives'
import {
  ArrowRight,
  PlayCircle,
  BookOpen,
  Trophy,
  Zap,
  Shield,
  Users,
  CheckCircle,
  Clock,
  Terminal,
  Cpu,
  Layers,
  Code2,
  Braces,
} from 'lucide-react'

const heroTracks = [
  {
    key: 'python',
    label: 'Python',
    slug: 'python-3-masterclass',
    file: 'decorator.py',
    badge: 'Backend & Automation',
    code: `from functools import wraps\nimport time\n\ndef timed(fn):\n    @wraps(fn)\n    def wrapper(*args, **kwargs):\n        t0 = time.perf_counter()\n        out = fn(*args, **kwargs)\n        print(f"{fn.__name__}: {time.perf_counter()-t0:.3f}s")\n        return out\n    return wrapper`,
  },
  {
    key: 'c',
    label: 'C',
    slug: 'c-programming-mastery',
    file: 'arena.c',
    badge: 'Systems & Memory',
    code: `#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n    int *buf = malloc(4 * sizeof(int));\n    if (!buf) return 1;\n    buf[0] = 42;\n    printf("addr=%p val=%d\\n", (void*)buf, buf[0]);\n    free(buf);\n    return 0;\n}`,
  },
  {
    key: 'java',
    label: 'Java',
    slug: 'java-enterprise-architecture',
    file: 'CourseController.java',
    badge: 'Spring & Microservices',
    code: `@RestController\n@RequestMapping("/api/v1/courses")\npublic class CourseController {\n    @GetMapping("/{slug}")\n    public ResponseEntity<CourseDto> get(@PathVariable String slug) {\n        return ResponseEntity.ok(service.findBySlug(slug));\n    }\n}`,
  },
  {
    key: 'ts',
    label: 'TypeScript',
    slug: 'typescript-fullstack-react',
    file: 'useCourse.ts',
    badge: 'Full-Stack React',
    code: `export async function fetchTrack<T>(\n  slug: string,\n  fetcher: (s: string) => Promise<T>\n): Promise<{ ok: true; data: T }> {\n  const data = await fetcher(slug);\n  return { ok: true, data };\n}`,
  },
]

const features = [
  {
    icon: BookOpen,
    title: 'Curated Engineering Tracks',
    description:
      'Deep, project-driven courses across modern programming languages, test automation, and software architecture—with zero per-course fees.',
  },
  {
    icon: PlayCircle,
    title: 'Adaptive Video Player',
    description:
      'Instant seeking, playback speed controls, auto-resume tracking, and distraction-free viewing built for focused study sessions.',
  },
  {
    icon: Trophy,
    title: 'Verifiable Certificates',
    description:
      'Download tamper-resistant PDF credentials with unique verification IDs the moment you finish every lesson and assessment.',
  },
  {
    icon: Zap,
    title: 'Hands-On Labs & Code',
    description:
      'Annotated code snippets, downloadable starter packs, and structured reference notes sitting right beside every lesson.',
  },
  {
    icon: Shield,
    title: 'Protected Learning Workspace',
    description:
      'Encrypted authentication, active device limits, and signed media delivery safeguard your account and course materials.',
  },
  {
    icon: Users,
    title: 'Scored Knowledge Checks',
    description:
      'Reinforce concepts with module quizzes that validate mastery, track your attempt history, and qualify your completion score.',
  },
]

const courseCategories = [
  { name: 'Python', filter: 'Python', description: 'Modern Python, async APIs & automation', icon: Terminal, code: 'PY' },
  { name: 'C', filter: 'C', description: 'Pointers, heap allocation & systems depth', icon: Cpu, code: 'C' },
  { name: 'Java', filter: 'Java', description: 'Spring Boot microservices & architecture', icon: Layers, code: 'JV' },
  { name: 'JavaScript', filter: 'JavaScript', description: 'TypeScript, React & resilient UI patterns', icon: Braces, code: 'TS' },
]

const howItWorksSteps = [
  {
    step: '01',
    title: 'Create your account',
    description: 'Sign up in under a minute and preview open lessons across every engineering track.',
  },
  {
    step: '02',
    title: 'Activate your membership',
    description: 'One Monthly or Annual plan unlocks the entire curriculum, labs, assessments, and certificates.',
  },
  {
    step: '03',
    title: 'Learn, practice & certify',
    description: 'Track watch progress in real time, pass assessments, and download verifiable PDF credentials.',
  },
]

const testimonials = [
  {
    name: 'Sarah Chen',
    role: 'Staff Software Engineer',
    content:
      "MadhuTechSkill's unified membership removed every friction point. I moved straight from test automation into backend architecture without buying another course.",
    avatar: 'SC',
  },
  {
    name: 'Marcus Johnson',
    role: 'Systems Developer',
    content:
      'The focused player layout, speed controls, and side-by-side code references make deep technical study genuinely enjoyable.',
    avatar: 'MJ',
  },
  {
    name: 'Priya Sharma',
    role: 'Full-Stack Lead',
    content:
      'Publicly verifiable PDF certificates gave our engineering team a reliable way to showcase verified skill milestones.',
    avatar: 'PS',
  },
]

export function HomePage() {
  const { isAuthenticated, hasActiveSubscription } = useAuthStore()
  const [activeTrackIdx, setActiveTrackIdx] = useState(0)
  const activeTrack = heroTracks[activeTrackIdx]

  const { data: coursesData } = useQuery({
    queryKey: queryKeys.courses.list({ page_size: 4 }),
    queryFn: () => api.getCourses({ page_size: 4 }),
  })

  const { data: plansData } = useQuery({
    queryKey: queryKeys.subscriptions.plans,
    queryFn: () => api.getPlans(),
  })

  const featuredCourses = coursesData?.results || coursesData?.data || (Array.isArray(coursesData) ? coursesData : [])
  const plans = plansData?.results || plansData?.data || (Array.isArray(plansData) ? plansData : [])

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary overflow-x-clip">
      {/* Hero Section */}
      <section className="hero-gradient editorial-grid relative py-16 sm:py-20 lg:py-24 border-b border-border-primary">
        <motion.div
          aria-hidden="true"
          animate={{ y: [0, -14, 0], x: [0, 8, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -top-24 right-10 w-80 h-80 rounded-full opacity-20 blur-3xl"
          style={{ background: '#08a89b' }}
        />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
              >
                <span className="inline-flex items-center gap-2 bg-teal-200/90 text-teal-800 border border-teal-300/60 rounded-full px-4 py-1.5 text-xs font-bold tracking-wider uppercase">
                  <StatusPulse label="MadhuTechSkill · All-Access Membership" />
                </span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08, ease: EDITORIAL_EASE }}
                className="font-display text-4xl sm:text-5xl lg:text-[58px] font-bold leading-[1.05] tracking-tight text-text-primary"
              >
                Build real systems.
                <br />
                <span className="gradient-text">Master every stack.</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.52, delay: 0.16, ease: EDITORIAL_EASE }}
                className="text-base sm:text-lg text-text-muted leading-relaxed max-w-xl"
              >
                Structured video engineering tracks, hands-on lab packs, graded assessments, and verifiable certificates—unified under one membership designed for serious developers.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.24, ease: EDITORIAL_EASE }}
                className="flex flex-col sm:flex-row sm:flex-wrap gap-3 pt-2"
              >
                <Button size="lg" asChild className="rounded-xl px-7 w-full sm:w-auto">
                  <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                    <span>{isAuthenticated ? 'Open Dashboard' : 'Start Learning Free'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild className="rounded-xl px-7 w-full sm:w-auto">
                  <Link to="/courses">Explore Catalog</Link>
                </Button>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.34 }}
                className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-text-muted pt-3"
              >
                <span className="flex items-center gap-1.5">
                  <Shield className="h-4 w-4 text-primary-500" />
                  Free preview lessons included
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle className="h-4 w-4 text-primary-500" />
                  Verified PDF credentials
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-primary-500" />
                  Cancel anytime
                </span>
              </motion.div>
            </div>

            {/* Right Interactive Editorial IDE Preview */}
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.14, ease: EDITORIAL_EASE }}
              className="lg:col-span-6"
            >
              <div
                className="rounded-3xl border border-navy-800/80 bg-navy-950 text-white overflow-hidden"
                style={{ boxShadow: '0 28px 70px rgba(10, 28, 46, 0.28)' }}
              >
                {/* Top window chrome */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-navy-800 bg-navy-900/90">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-error-500/80 shrink-0" />
                    <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-warning-500/80 shrink-0" />
                    <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-success-500/80 shrink-0" />
                    <span className="ml-2 font-mono text-xs text-navy-200 truncate">{activeTrack.file}</span>
                  </div>
                  <span className="font-mono text-[10px] sm:text-[11px] px-2.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-400/30 whitespace-nowrap">
                    {activeTrack.badge}
                  </span>
                </div>

                {/* Track switcher tabs */}
                <div className="flex items-center gap-1 px-4 pt-3 pb-2 border-b border-navy-800/80 overflow-x-auto">
                  {heroTracks.map((track, idx) => (
                    <button
                      key={track.key}
                      type="button"
                      onClick={() => setActiveTrackIdx(idx)}
                      className={cn(
                        'relative px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                        idx === activeTrackIdx ? 'text-navy-950' : 'text-navy-200 hover:text-white'
                      )}
                    >
                      {idx === activeTrackIdx && (
                        <motion.span
                          layoutId="hero-code-tab"
                          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                          className="absolute inset-0 rounded-lg bg-teal-300"
                        />
                      )}
                      <span className="relative z-10">{track.label}</span>
                    </button>
                  ))}
                </div>

                {/* Animated code view */}
                <div className="p-4 sm:p-5 min-h-[190px] sm:min-h-[210px] font-mono text-xs sm:text-[13px] leading-relaxed text-[#dff8f4] overflow-x-auto">
                  <AnimatePresence mode="wait">
                    <motion.pre
                      key={activeTrack.key}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.22, ease: EDITORIAL_EASE }}
                      className="m-0"
                    >
                      <code>{activeTrack.code}</code>
                    </motion.pre>
                  </AnimatePresence>
                </div>

                {/* Bottom status bar */}
                <div className="px-4 sm:px-5 py-3 border-t border-navy-800 bg-navy-900/70 flex flex-wrap items-center justify-between gap-2 sm:gap-4 text-xs">
                  <div className="flex items-center gap-2 text-navy-200 min-w-0">
                    <Code2 className="h-4 w-4 text-teal-400 shrink-0" />
                    <span className="truncate">
                      {hasActiveSubscription
                        ? 'All-Access Active — full tracks unlocked'
                        : 'Preview free lesson or unlock entire library'}
                    </span>
                  </div>
                  <Link
                    to={`/courses/${activeTrack.slug}`}
                    className="inline-flex items-center gap-1 text-teal-300 font-semibold hover:text-white transition-colors shrink-0"
                  >
                    Open Track <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Hairline Metrics Strip */}
      <section className="border-b border-border-primary bg-bg-card">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center md:text-left">
            {[
              { value: `${featuredCourses.length || 1}+`, label: 'Structured Tracks', sub: 'Hands-on engineering paths' },
              { value: '1 Plan', label: 'Full Library Access', sub: 'Zero per-course fees' },
              { value: 'Verified', label: 'PDF Credentials', sub: 'Public verification link' },
              { value: 'HD', label: 'Adaptive Playback', sub: 'Resume across sessions' },
            ].map((item) => (
              <div key={item.label} className="md:border-r last:border-r-0 border-border-primary md:pr-6">
                <p className="font-display text-2xl sm:text-3xl font-bold text-text-primary">{item.value}</p>
                <p className="text-sm font-semibold text-primary-600 mt-0.5">{item.label}</p>
                <p className="text-xs text-text-muted">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Courses */}
      {featuredCourses.length > 0 && (
        <section className="py-16 lg:py-22 bg-bg-primary">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <Reveal className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary-600 mb-2">
                  Live Library
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-text-primary">
                  Featured Programming Tracks
                </h2>
                <p className="text-text-muted max-w-xl mt-2">
                  Every course includes structured modules, downloadable lab files, code snippets, and scored quizzes.
                </p>
              </div>
              <Button variant="outline" asChild className="rounded-xl">
                <Link to="/courses">
                  View Full Catalog <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </Reveal>

            <StaggerGrid className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredCourses.slice(0, 3).map((course: any) => (
                <StaggerItem key={course.id}>
                  <KineticLift className="h-full">
                    <Link to={`/courses/${course.slug}`} className="group block h-full">
                      <Card className="h-full flex flex-col p-6 hover:border-primary-400">
                        <div className="flex items-center justify-between mb-4">
                          <Badge variant="primary">{course.language}</Badge>
                          <Badge variant="outline" className="capitalize">{course.level}</Badge>
                        </div>
                        <h3 className="font-display text-xl font-bold text-text-primary group-hover:text-primary-600 transition-colors mb-2.5">
                          {course.title}
                        </h3>
                        <p className="text-sm text-text-muted mb-6 flex-1 line-clamp-2 leading-relaxed">
                          {course.short_description}
                        </p>
                        <div className="pt-4 border-t border-border-primary flex items-center justify-between text-xs font-semibold text-text-secondary">
                          <span className="flex items-center gap-1.5">
                            <BookOpen className="h-4 w-4 text-primary-500" />
                            {course.lesson_count ?? 0} lessons
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Clock className="h-4 w-4 text-primary-500" />
                            {course.duration_display || '20m'}
                          </span>
                        </div>
                      </Card>
                    </Link>
                  </KineticLift>
                </StaggerItem>
              ))}
            </StaggerGrid>
          </div>
        </section>
      )}

      {/* Language Tracks */}
      <section className="py-16 lg:py-20 bg-bg-secondary border-y border-border-primary">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center mb-12">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary-600 mb-2">
              Disciplines
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-text-primary mb-3">
              Explore by Language
            </h2>
            <p className="text-text-muted max-w-2xl mx-auto">
              Switch tracks anytime — every language and future release unlocks automatically with your pass.
            </p>
          </Reveal>

          <StaggerGrid className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {courseCategories.map((category) => (
              <StaggerItem key={category.name}>
                <KineticLift className="h-full">
                  <Link
                    to={`/courses?language=${encodeURIComponent(category.filter)}`}
                    className="card p-6 text-left block h-full group"
                  >
                    <div className="flex items-center justify-between mb-5">
                      <div className="w-12 h-12 rounded-2xl bg-teal-100 text-primary-600 flex items-center justify-center">
                        <category.icon className="h-6 w-6" />
                      </div>
                      <span className="font-mono text-xs font-bold text-text-muted border border-border-primary rounded-md px-2 py-0.5">
                        {category.code}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-text-primary group-hover:text-primary-600 transition-colors mb-1">
                      {category.name}
                    </h3>
                    <p className="text-sm text-text-muted leading-relaxed">{category.description}</p>
                  </Link>
                </KineticLift>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Bento Benefits Grid */}
      <section className="py-16 lg:py-22 bg-bg-primary" id="benefits">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center mb-14">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary-600 mb-2">
              Why MadhuTechSkill
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-text-primary mb-3">
              Crafted for deliberate engineering practice
            </h2>
            <p className="text-text-muted max-w-xl mx-auto">
              Every feature exists to help you stay focused, retain deeply, and prove what you can build.
            </p>
          </Reveal>

          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <StaggerItem key={index} className="h-full">
                <Card className="h-full flex flex-col p-6 sm:p-7 hover:border-primary-400">
                  <div className="w-12 h-12 rounded-2xl bg-teal-100 text-primary-600 flex items-center justify-center mb-5 shrink-0">
                    <feature.icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-text-primary mb-2">{feature.title}</h3>
                  <p className="text-text-muted text-sm leading-relaxed flex-1">{feature.description}</p>
                </Card>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 lg:py-20 bg-bg-secondary border-y border-border-primary" id="how-it-works">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center mb-14">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary-600 mb-2">
              Workflow
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-text-primary mb-3">
              How MadhuTechSkill works
            </h2>
          </Reveal>

          <StaggerGrid className="grid md:grid-cols-3 gap-8">
            {howItWorksSteps.map((item) => (
              <StaggerItem key={item.step}>
                <div className="p-7 rounded-2xl bg-bg-card border border-border-primary h-full">
                  <span className="font-mono text-sm font-bold text-primary-600 inline-block px-3 py-1 rounded-full bg-teal-100 mb-5">
                    STEP {item.step}
                  </span>
                  <h3 className="font-display text-xl font-bold text-text-primary mb-2">{item.title}</h3>
                  <p className="text-text-muted text-sm leading-relaxed">{item.description}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-16 lg:py-22 bg-bg-primary">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center mb-14">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary-600 mb-2">
              Membership
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-text-primary mb-3">
              Simple, Transparent Pricing
            </h2>
            <p className="text-text-muted max-w-xl mx-auto">
              One subscription unlocks every course, quiz, resource download, and PDF certificate.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto pt-4">
            {(plans.length > 0
              ? plans
              : [
                  {
                    id: 1,
                    name: 'Monthly All-Access',
                    price: 99,
                    currency: 'INR',
                    interval: 'month',
                    is_popular: false,
                    description: 'Unlimited access to all courses, modules, and certificates.',
                    features: ['all_courses', 'all_quizzes', 'verified_certificates', 'source_code_downloads'],
                  },
                  {
                    id: 2,
                    name: 'Annual Pro (Save 16%)',
                    price: 999,
                    currency: 'INR',
                    interval: 'year',
                    is_popular: true,
                    description: 'Full-year unlimited access across all languages. Best value.',
                    features: ['all_courses', 'all_quizzes', 'verified_certificates', 'priority_support'],
                  },
                ]
            ).map((plan: any) => (
              <Reveal key={plan.id || plan.name} className="h-full">
                <Card
                  className={cn(
                    'relative overflow-visible flex flex-col p-6 sm:p-8 h-full',
                    plan.is_popular && 'border-2 border-primary-600 shadow-lg ring-1 ring-primary-500/15'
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
                    <h3 className="font-display text-xl font-bold text-text-primary mb-2">{plan.name}</h3>
                    <div className="flex items-baseline gap-1">
                      <span className="font-display text-4xl font-bold text-text-primary">
                        {formatPrice(Number(plan.price), plan.currency || 'INR')}
                      </span>
                      <span className="text-text-muted">/{plan.interval === 'year' ? 'year' : 'month'}</span>
                    </div>
                    {plan.description && <p className="text-sm text-text-muted mt-2">{plan.description}</p>}
                  </div>
                  <ul className="space-y-3 mb-8 flex-1">
                    {(plan.features || []).map((feat: string, idx: number) => (
                      <li key={idx} className="flex items-center gap-3 text-sm text-text-secondary">
                        <CheckCircle className="h-4 w-4 text-primary-500 flex-shrink-0" />
                        <span className="capitalize">{String(feat).replace(/_/g, ' ')}</span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    className="w-full rounded-xl"
                    variant={plan.is_popular ? 'primary' : 'outline'}
                    size="lg"
                    asChild
                  >
                    <Link to="/pricing">Choose {plan.name.split(' ')[0]}</Link>
                  </Button>
                </Card>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-16 bg-bg-secondary border-t border-border-primary">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center mb-12">
            <h2 className="font-display text-3xl font-bold text-text-primary mb-3">Trusted by Developers</h2>
            <p className="text-text-muted max-w-xl mx-auto">
              What engineers say after switching to MadhuTechSkill.
            </p>
          </Reveal>
          <StaggerGrid className="grid md:grid-cols-3 gap-6">
            {testimonials.map((t, index) => (
              <StaggerItem key={index}>
                <Card className="h-full p-6">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-11 h-11 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-display font-bold">
                      {t.avatar}
                    </div>
                    <div>
                      <p className="font-bold text-text-primary text-sm">{t.name}</p>
                      <p className="text-xs text-text-muted">{t.role}</p>
                    </div>
                  </div>
                  <p className="text-sm text-text-secondary leading-relaxed">"{t.content}"</p>
                </Card>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Bold Navy CTA Banner */}
      <section className="py-16 lg:py-20 bg-bg-primary">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="cta-navy-banner editorial-grid text-center px-6 py-14 sm:p-16">
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mb-4">
                Start mastering production code today.
              </h2>
              <p className="text-[#d3e0ec] max-w-xl mx-auto mb-8 text-base sm:text-lg">
                Join developers learning C, Python, Java, and TypeScript with one all-access subscription.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Button size="lg" asChild className="rounded-xl px-8">
                  <Link to={isAuthenticated ? '/courses' : '/register'}>
                    <span>{isAuthenticated ? 'Explore All Courses' : 'Create Free Account'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Link
                  to="/pricing"
                  className="inline-flex items-center justify-center px-7 py-3 rounded-xl text-base font-semibold border-2 border-[#d3e0ec]/40 text-white hover:bg-white/10 transition-colors"
                >
                  Compare Plans
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  )
}
