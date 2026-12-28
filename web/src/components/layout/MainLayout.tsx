'use client'

import { ReactNode, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Header } from './Header'
import { Footer } from './Footer'
import { cn } from '../../lib/utils'
import { ScrollProgressBar, PageTransition } from '../motion/MotionPrimitives'
import {
  LayoutDashboard,
  BookOpen,
  PlayCircle,
  Trophy,
  BarChart,
  Settings,
  CreditCard,
  Award,
} from 'lucide-react'

interface MainLayoutProps {
  children: ReactNode
  showHeader?: boolean
  showFooter?: boolean
  className?: string
}

export function MainLayout({ children, showHeader = true, showFooter = true, className }: MainLayoutProps) {
  return (
    <div className={cn('min-h-screen flex flex-col bg-bg-primary text-text-primary', className)}>
      <ScrollProgressBar />
      {showHeader && <Header />}
      <main className={cn('flex-1', showHeader && 'pt-16')} id="main-content">
        <PageTransition>{children}</PageTransition>
      </main>
      {showFooter && <Footer />}
    </div>
  )
}

interface AuthLayoutProps {
  children: ReactNode
  className?: string
}

export function AuthLayout({ children, className }: AuthLayoutProps) {
  return (
    <div
      className={cn(
        'min-h-screen flex items-center justify-center hero-gradient editorial-grid px-4 py-10 sm:py-14 relative overflow-x-hidden',
        className
      )}
    >
      <div
        className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full opacity-20 blur-3xl"
        style={{ background: '#08a89b' }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full opacity-15 blur-3xl"
        style={{ background: '#102a43' }}
        aria-hidden="true"
      />
      <div className="w-full max-w-[490px] relative z-10">
        <PageTransition>{children}</PageTransition>
      </div>
    </div>
  )
}

interface CourseLayoutProps {
  children: ReactNode
  course?: {
    slug: string
    title: string
    modules: Module[]
  }
  showSidebar?: boolean
  className?: string
}

interface Module {
  id: number
  title: string
  order: number
  is_preview: boolean
  lessons: Lesson[]
}

interface Lesson {
  id: number
  title: string
  slug: string
  order: number
  duration_seconds: number
  is_preview: boolean
  is_published: boolean
  progress?: {
    completed: boolean
    completion_percentage: number
  }
}

export function CourseLayout({ children, course, showSidebar = false, className }: CourseLayoutProps) {
  return (
    <div className={cn('min-h-screen flex bg-bg-primary text-text-primary', className)}>
      <Header />
      <div className="flex-1 flex flex-col lg:pt-16">
        {course && showSidebar && <CourseSidebarWrapper course={course} />}
        <main className="flex-1 lg:ml-0" id="main-content">
          {children}
        </main>
      </div>
      <Footer />
    </div>
  )
}

function CourseSidebarWrapper({ course }: { course: CourseLayoutProps['course'] }) {
  const [Sidebar, setSidebar] = useState<any>(null)
  useEffect(() => {
    import('./CourseSidebar').then((mod) => setSidebar(() => mod.CourseSidebar))
  }, [])
  if (!Sidebar) return null
  return <Sidebar course={course!} isOpen={true} onClose={() => {}} />
}

interface DashboardLayoutProps {
  children: ReactNode
  className?: string
}

export function DashboardLayout({ children, className }: DashboardLayoutProps) {
  return (
    <div className={cn('min-h-screen flex flex-col bg-bg-primary text-text-primary', className)}>
      <ScrollProgressBar />
      <Header />
      <div className="flex-1 flex flex-col lg:flex-row pt-16 min-w-0">
        {/* Mobile / tablet horizontal nav */}
        <div className="lg:hidden border-b border-border-primary bg-bg-secondary/80 overflow-x-auto">
          <DashboardSidebar mobile />
        </div>
        {/* Desktop left sidebar */}
        <aside className="hidden lg:block w-64 bg-bg-secondary/70 border-r border-border-primary min-h-[calc(100vh-4rem)] shrink-0">
          <DashboardSidebar />
        </aside>
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8" id="main-content">
          <PageTransition>{children}</PageTransition>
        </main>
      </div>
    </div>
  )
}

function DashboardSidebar({ mobile = false }: { mobile?: boolean }) {
  const location = useLocation()

  const navigation = [
    { name: 'Overview', href: '/dashboard', icon: LayoutDashboard },
    { name: 'My Courses', href: '/dashboard/courses', icon: BookOpen },
    { name: 'Continue Learning', href: '/dashboard/continue', icon: PlayCircle },
    { name: 'Quiz History', href: '/dashboard/quizzes', icon: Award },
    { name: 'Certificates', href: '/dashboard/certificates', icon: Trophy },
    { name: 'Progress', href: '/dashboard/progress', icon: BarChart },
    { name: 'Billing & Invoices', href: '/settings/billing', icon: CreditCard },
    { name: 'Settings', href: '/settings', icon: Settings },
  ]

  const isActive = (href: string) => {
    if (href === '/dashboard') return location.pathname === '/dashboard'
    if (href === '/settings') return location.pathname === '/settings' || location.pathname === '/settings/profile'
    return location.pathname.startsWith(href)
  }

  if (mobile) {
    return (
      <nav className="flex items-center gap-1.5 px-3 py-2.5 min-w-max" aria-label="Dashboard navigation">
        {navigation.map((item) => {
          const active = isActive(item.href)
          return (
            <Link
              key={item.name}
              to={item.href}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors',
                active
                  ? 'bg-primary-100 text-teal-800 border border-primary-300/60'
                  : 'text-text-secondary hover:text-text-primary hover:bg-bg-tertiary'
              )}
            >
              <item.icon className={cn('h-3.5 w-3.5', active ? 'text-primary-600' : 'text-text-muted')} aria-hidden="true" />
              {item.name}
            </Link>
          )
        })}
      </nav>
    )
  }

  return (
    <nav className="p-4 space-y-1 sticky top-16" aria-label="Dashboard navigation">
      <div className="px-3 py-2 text-[11px] font-bold text-text-muted uppercase tracking-widest">
        Learning
      </div>
      {navigation.map((item) => {
        const active = isActive(item.href)
        return (
          <Link
            key={item.name}
            to={item.href}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
              active
                ? 'bg-primary-100 text-teal-800 border border-primary-300/60 font-semibold shadow-sm'
                : 'text-text-secondary hover:text-text-primary hover:bg-bg-tertiary'
            )}
          >
            <item.icon
              className={cn('h-4 w-4', active ? 'text-primary-600' : 'text-text-muted')}
              aria-hidden="true"
            />
            {item.name}
          </Link>
        )
      })}
    </nav>
  )
}
