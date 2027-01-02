'use client'

import { ReactNode, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Header } from './Header'
import { Footer } from './Footer'
import { BrandLogo } from '../ui/BrandLogo'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import { getRefreshToken } from '../../utils/authStorage'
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
  User,
  Compass,
  Terminal,
  Sparkles,
  LogOut,
} from 'lucide-react'

interface MainLayoutProps {
  children: ReactNode
  showHeader?: boolean
  showFooter?: boolean
  className?: string
}

export function MainLayout({ children, showHeader = true, showFooter = true, className }: MainLayoutProps) {
  return (
    <div className={cn('min-h-[100dvh] flex flex-col bg-bg-primary text-text-primary', className)}>
      <ScrollProgressBar />
      {showHeader && <Header />}
      <main className={cn('flex-1', showHeader && 'pt-[calc(4rem+env(safe-area-inset-top))]')} id="main-content">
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
        'min-h-[100dvh] flex items-center justify-center hero-gradient editorial-grid px-4 pt-[max(2.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:py-14 relative overflow-x-clip',
        className
      )}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(8,168,155,0.06),transparent_55%)]"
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
    <div className={cn('min-h-[100dvh] flex flex-col bg-bg-primary text-text-primary', className)}>
      <Header />
      <div className="flex-1 flex flex-col pt-[calc(4rem+env(safe-area-inset-top))]">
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
  return <Sidebar course={course!} isOpen={true} onClose={() => { }} />
}

interface DashboardLayoutProps {
  children: ReactNode
  className?: string
}

export function DashboardLayout({ children, className }: DashboardLayoutProps) {
  const { user, logout } = useAuthStore()
  const queryClient = useQueryClient()

  const handleLogout = async () => {
    try {
      const refresh = await getRefreshToken()
      if (refresh) {
        await api.logout(refresh)
      } else {
        await api.releaseStreamSlot()
      }
    } catch {
      // Clear local session even if backend token is expired
    }
    queryClient.clear()
    await logout()
    window.location.href = '/login'
  }

  return (
    <div className={cn('min-h-[100dvh] flex flex-col lg:flex-row bg-bg-primary text-text-primary', className)}>
      <ScrollProgressBar />

      {/* Mobile / tablet compact bar + horizontal pill nav (no desktop top navbar) */}
      <div className="lg:hidden sticky top-0 z-30 bg-bg-card/95 backdrop-blur border-b border-border-primary pt-[env(safe-area-inset-top)]">
        <div className="flex items-center justify-between px-4 h-14 border-b border-border-primary/70">
          <Link to="/dashboard" className="flex items-center shrink-0" aria-label="MadhuTechSkills Home">
            <BrandLogo size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary hover:text-error-600 px-3 py-2 min-h-[36px] rounded-lg hover:bg-bg-tertiary transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
        <div className="overflow-x-auto bg-bg-secondary/70 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <DashboardSidebar mobile user={user} onLogout={handleLogout} />
        </div>
      </div>

      {/* Desktop left sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-bg-secondary/70 border-r border-border-primary lg:sticky lg:top-0 lg:h-dvh shrink-0">
        <DashboardSidebar user={user} onLogout={handleLogout} />
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]" id="main-content">
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  )
}

interface AppShellProps {
  children: ReactNode
  showHeader?: boolean
  showFooter?: boolean
  className?: string
}

/**
 * Unified shell for routes accessible to both guests and signed-in learners.
 * Signed-in users always stay inside the persistent sidebar workspace instead
 * of jumping back to the public marketing navbar and footer.
 */
export function AppShell({ children, showHeader = true, showFooter = true, className }: AppShellProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)

  if (isAuthenticated) {
    return <DashboardLayout className={className}>{children}</DashboardLayout>
  }

  return (
    <MainLayout showHeader={showHeader} showFooter={showFooter} className={className}>
      {children}
    </MainLayout>
  )
}

function DashboardSidebar({
  mobile = false,
  user,
  onLogout,
}: {
  mobile?: boolean
  user: ReturnType<typeof useAuthStore.getState>['user']
  onLogout: () => Promise<void>
}) {
  const location = useLocation()

  const learningNav = [
    { name: 'Overview', href: '/dashboard', icon: LayoutDashboard },
    { name: 'My Courses', href: '/dashboard/courses', icon: BookOpen },
    { name: 'Continue Learning', href: '/dashboard/continue', icon: PlayCircle },
    { name: 'Quiz History', href: '/dashboard/quizzes', icon: Award },
    { name: 'Certificates', href: '/dashboard/certificates', icon: Trophy },
    { name: 'Progress', href: '/dashboard/progress', icon: BarChart },
  ]

  const exploreNav = [
    { name: 'Browse Catalog', href: '/courses', icon: Compass },
    { name: 'Code Playground', href: '/playground', icon: Terminal },
    { name: 'Pricing', href: '/pricing', icon: Sparkles },
  ]

  const accountNav = [
    { name: 'Profile', href: '/settings/profile', icon: User },
    { name: 'Billing & Invoices', href: '/settings/billing', icon: CreditCard },
    { name: 'Settings', href: '/settings', icon: Settings },
  ]

  const allMobileNav = [...learningNav, ...exploreNav, ...accountNav]

  const isActive = (href: string) => {
    if (href === '/dashboard') return location.pathname === '/dashboard'
    if (href === '/settings') return location.pathname === '/settings'
    if (href === '/courses') return location.pathname.startsWith('/courses')
    if (href === '/playground') return location.pathname.startsWith('/playground')
    if (href === '/pricing') {
      return (
        location.pathname.startsWith('/pricing') ||
        location.pathname.startsWith('/subscription/success')
      )
    }
    if (href === '/dashboard/certificates') {
      return (
        location.pathname.startsWith('/dashboard/certificates') ||
        location.pathname.startsWith('/certificates') ||
        location.pathname.startsWith('/verify/')
      )
    }
    return location.pathname.startsWith(href)
  }

  const initials =
    (user?.full_name || user?.email || 'U')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase() || 'U'

  if (mobile) {
    return (
      <nav className="flex items-center gap-1.5 px-3 py-2 min-w-max" aria-label="Dashboard navigation">
        {allMobileNav.map((item) => {
          const active = isActive(item.href)
          return (
            <Link
              key={item.name}
              to={item.href}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] rounded-full text-xs font-semibold whitespace-nowrap transition-colors',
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

  const renderGroup = (label: string, items: typeof learningNav) => (
    <div className="space-y-0.5">
      <div className="px-3 py-1.5 text-[10.5px] font-bold text-text-muted uppercase tracking-widest">
        {label}
      </div>
      {items.map((item) => {
        const active = isActive(item.href)
        return (
          <Link
            key={item.name}
            to={item.href}
            className={cn(
              'flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all',
              active
                ? 'bg-primary-100 text-teal-800 border border-primary-300/60 font-semibold shadow-sm'
                : 'text-text-secondary hover:text-text-primary hover:bg-bg-tertiary border border-transparent'
            )}
          >
            <item.icon
              className={cn('h-4 w-4 shrink-0', active ? 'text-primary-600' : 'text-text-muted')}
              aria-hidden="true"
            />
            <span className="truncate">{item.name}</span>
          </Link>
        )
      })}
    </div>
  )

  return (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="px-5 h-16 flex items-center border-b border-border-primary shrink-0">
        <Link to="/dashboard" className="flex items-center shrink-0" aria-label="MadhuTechSkills Home">
          <BrandLogo size="md" />
        </Link>
      </div>

      {/* Scrollable Navigation Groups */}
      <nav className="flex-1 overflow-y-auto p-3.5 space-y-5" aria-label="Dashboard navigation">
        {renderGroup('Learning', learningNav)}
        {renderGroup('Explore', exploreNav)}
        {renderGroup('Account', accountNav)}
      </nav>

      {/* Bottom User Card + Sign Out */}
      <div className="p-3 border-t border-border-primary bg-bg-card/80 shrink-0 space-y-2">
        <div className="flex items-center gap-2.5 px-2 py-1.5 min-w-0">
          <div className="size-8 rounded-full bg-navy-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-text-primary truncate">
              {user?.full_name || user?.first_name || 'Learner'}
            </p>
            <p className="text-xs text-text-muted truncate" title={user?.email}>
              {user?.email}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void onLogout()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-text-secondary hover:text-error-600 hover:bg-error-500/10 border border-border-primary transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </div>
  )
}
