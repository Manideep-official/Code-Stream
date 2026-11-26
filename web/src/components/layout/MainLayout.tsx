'use client'

import { ReactNode, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Header } from './Header'
import { Footer } from './Footer'
import { cn } from '../../lib/utils'
import { useAuthStore } from '../../store'
import { LayoutDashboard, BookOpen, PlayCircle, Trophy, BarChart, Settings, ShieldCheck } from 'lucide-react'

interface MainLayoutProps {
  children: ReactNode
  showHeader?: boolean
  showFooter?: boolean
  className?: string
}

export function MainLayout({ children, showHeader = true, showFooter = true, className }: MainLayoutProps) {
  useEffect(() => {
    document.documentElement.classList.remove('dark')
    document.documentElement.classList.add('light')
  }, [])

  return (
    <div className={cn('min-h-screen flex flex-col bg-bg-primary text-text-primary', className)}>
      {showHeader && <Header />}
      <main className="flex-1 pt-16" id="main-content">
        {children}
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
    <div className={cn('min-h-screen flex items-center justify-center bg-bg-primary px-4', className)}>
      <div className="w-full max-w-md">
        {children}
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
    <div className={cn('min-h-screen flex bg-bg-primary', className)}>
      <Header />
      <div className="flex-1 flex flex-col lg:pt-16">
        {course && showSidebar && (
          <CourseSidebarWrapper course={course} />
        )}
        <main className="flex-1 lg:ml-0" id="main-content">
          {children}
        </main>
      </div>
      <Footer />
    </div>
  )
}

// Lazy load CourseSidebar to avoid circular dependency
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
    <div className={cn('min-h-screen flex flex-col bg-bg-primary', className)}>
      <Header />
      <div className="flex-1 flex pt-16">
        <aside className="hidden lg:block w-64 bg-bg-secondary border-r border-border-primary min-h-[calc(100vh-4rem)]">
          <DashboardSidebar />
        </aside>
        <main className="flex-1 p-6 lg:p-8" id="main-content">
          {children}
        </main>
      </div>
      <Footer />
    </div>
  )
}

function DashboardSidebar() {
  const { user } = useAuthStore()

  const navigation = [
    { name: 'Overview', href: '/dashboard', icon: LayoutDashboard },
    { name: 'My Courses', href: '/dashboard/courses', icon: BookOpen },
    { name: 'Continue Learning', href: '/dashboard/continue', icon: PlayCircle },
    { name: 'Certificates', href: '/dashboard/certificates', icon: Trophy },
    { name: 'Progress', href: '/dashboard/progress', icon: BarChart },
    { name: 'Settings', href: '/settings', icon: Settings },
  ]

  return (
    <nav className="p-4 space-y-1" aria-label="Dashboard navigation">
      <div className="px-3 py-2 text-xs font-semibold text-text-muted uppercase tracking-wider">
        Menu
      </div>
      {navigation.map((item) => (
        <Link
          key={item.name}
          to={item.href}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
        >
          <item.icon className="h-5 w-5 text-text-muted" aria-hidden="true" />
          {item.name}
        </Link>
      ))}

      {(user?.role === 'admin' || user?.role === 'instructor') && (
        <div className="pt-4 mt-4 border-t border-border-primary space-y-1">
          <div className="px-3 py-2 text-xs font-semibold text-text-muted uppercase tracking-wider">
            {user?.role === 'admin' ? 'Administration' : 'Authoring'}
          </div>
          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-primary-700 hover:text-primary-800 hover:bg-primary-100/60 transition-colors"
            >
              <ShieldCheck className="h-5 w-5 text-primary-600" aria-hidden="true" />
              Admin Console
            </Link>
          )}
          <Link
            to="/instructor"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-navy-900 hover:bg-bg-tertiary transition-colors"
          >
            <BookOpen className="h-5 w-5 text-primary-600" aria-hidden="true" />
            Instructor Studio
          </Link>
        </div>
      )}
    </nav>
  )
}