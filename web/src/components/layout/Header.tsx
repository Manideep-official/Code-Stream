'use client'

import { useState, useEffect, useMemo } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '../../lib/utils'
import { Button } from '../ui/Button'
import { BrandLogo } from '../ui/BrandLogo'
import {
  UserMenuDropdown,
  UserDuotoneIcon,
  BillingDuotoneIcon,
  SettingsDuotoneIcon,
  SignOutDuotoneIcon,
  type UserMenuItem,
} from '../ui/UserMenuDropdown'
import {
  NotificationDropdown,
  CommentStateIcon,
  DeployStateIcon,
  SparkStateIcon,
  type NotificationItem,
} from '../ui/NotificationDropdown'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import { getRefreshToken } from '../../utils/authStorage'
import {
  LayoutDashboard,
  BookOpen,
  Trophy,
  Settings,
  LogOut,
  Menu,
  X,
  CreditCard,
  Sparkles,
} from 'lucide-react'
import { EDITORIAL_EASE } from '../motion/MotionPrimitives'

const publicNavigation = [
  { name: 'Courses', href: '/courses', icon: BookOpen },
  { name: 'Pricing', href: '/pricing', icon: Sparkles },
  { name: 'Certificates', href: '/certificates', icon: Trophy },
]

const authNavigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Courses', href: '/courses', icon: BookOpen },
  { name: 'Pricing', href: '/pricing', icon: Sparkles },
  { name: 'Certificates', href: '/certificates', icon: Trophy },
]

export function Header() {
  const { user, isAuthenticated, hasActiveSubscription, logout } = useAuthStore()
  const queryClient = useQueryClient()
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const inWorkspace =
    location.pathname.startsWith('/dashboard') || location.pathname.startsWith('/settings')
  const navigation = !isAuthenticated
    ? publicNavigation
    : inWorkspace
      ? publicNavigation
      : authNavigation

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const handleLogout = async () => {
    try {
      const refresh = await getRefreshToken()
      if (refresh) {
        await api.logout(refresh)
      } else {
        await api.releaseStreamSlot()
      }
    } catch {
      // Always clear local session even if backend token is already expired
    }
    queryClient.clear()
    await logout()
    window.location.href = '/login'
  }

  const userMenuItems = useMemo<UserMenuItem[]>(
    () => [
      {
        id: 'profile',
        label: 'View Profile',
        icon: <UserDuotoneIcon className="h-4 w-4" />,
        onClick: () => navigate('/settings/profile'),
      },
      {
        id: 'billing',
        label: 'Billing & Invoices',
        icon: <BillingDuotoneIcon className="h-4 w-4" />,
        onClick: () => navigate('/settings/billing'),
      },
      {
        id: 'settings',
        label: 'Account Settings',
        icon: <SettingsDuotoneIcon className="h-4 w-4" />,
        onClick: () => navigate('/settings'),
      },
      { id: 'separator-sign-out', separator: true },
      {
        id: 'sign-out',
        label: 'Sign Out',
        icon: <SignOutDuotoneIcon className="h-4 w-4" />,
        danger: true,
        onClick: () => void handleLogout(),
      },
    ],
    [navigate]
  )

  const notificationItems = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = []
    if (user && !user.is_email_verified) {
      items.push({
        id: 'verify-email',
        title: 'Verify your email',
        body: 'Confirm your email to protect your account',
        time: 'Now',
        unread: true,
        tone: 'amber',
        icon: ({ unread }) => <CommentStateIcon solid={unread} className="h-[17px] w-[17px]" />,
      })
    }
    if (hasActiveSubscription) {
      items.push({
        id: 'active-plan',
        title: 'All-Access active',
        body: 'Every course, quiz, and certificate is unlocked',
        time: 'Live',
        unread: false,
        tone: 'emerald',
        icon: ({ unread }) => <DeployStateIcon solid={unread} className="h-[17px] w-[17px]" />,
      })
    } else {
      items.push({
        id: 'upgrade-plan',
        title: 'Unlock full library',
        body: 'Explore Monthly (₹99) or Annual (₹999) plans',
        time: 'New',
        unread: true,
        tone: 'sky',
        icon: ({ unread }) => <SparkStateIcon solid={unread} className="h-[17px] w-[17px]" />,
      })
    }
    return items
  }, [user, hasActiveSubscription])

  const handleNotificationClick = (item: NotificationItem) => {
    if (item.id === 'verify-email') {
      navigate(`/verify-email?email=${encodeURIComponent(user?.email || '')}`)
    } else if (item.id === 'upgrade-plan') {
      navigate('/pricing')
    } else {
      navigate('/courses')
    }
  }

  return (
    <header
      className={cn(
        'fixed top-0 left-0 right-0 z-40 transition-all duration-300 glass-header border-b pt-[env(safe-area-inset-top)]',
        scrolled ? 'border-border-primary shadow-md' : 'border-transparent'
      )}
    >
      <nav className="w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8" aria-label="Main navigation">
        <div className="flex h-16 items-center justify-between gap-1.5 sm:gap-3">
          {/* Brand logo */}
          <Link
            to={isAuthenticated ? '/dashboard' : '/'}
            className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 rounded-lg"
            aria-label="MadhuTechSkills Home"
          >
            <BrandLogo size="md" />
          </Link>

          {/* Desktop Navigation — clean, no dead Dashboard link when signed out, no duplicate pill clutter inside workspace */}
          <div className="hidden md:flex md:items-center md:gap-1 min-w-0">
            {navigation.map((item) => {
              const active =
                item.href === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.href)
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  className={cn(
                    'relative flex items-center gap-1.5 px-2.5 lg:px-3.5 py-1.5 rounded-full text-[13px] lg:text-sm font-medium transition-colors whitespace-nowrap',
                    active
                      ? 'text-teal-800'
                      : 'text-text-secondary hover:text-text-primary'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-primary-100 border border-primary-300/60 -z-0"
                    />
                  )}
                  <item.icon className="h-4 w-4 relative z-10 shrink-0" aria-hidden="true" />
                  <span className="relative z-10">{item.name}</span>
                </Link>
              )
            })}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">

            {isAuthenticated ? (
              <div className="flex items-center gap-1 sm:gap-2">
                <NotificationDropdown
                  notifications={notificationItems}
                  onNotificationClick={handleNotificationClick}
                  headerTitle="Notifications"
                  align="right"
                  panelWidth={292}
                />
                <UserMenuDropdown
                  userName={user?.full_name || user?.first_name || 'Learner'}
                  userEmail={user?.email || ''}
                  avatarSrc={user?.avatar || ''}
                  avatarAlt={user?.full_name || user?.email || 'User'}
                  align="right"
                  panelWidth={236}
                  items={userMenuItems}
                />
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link to="/login">Sign In</Link>
                </Button>
                <Button asChild variant="primary" size="sm">
                  <Link to="/register">Get Started</Link>
                </Button>
              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-menu"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              id="mobile-menu"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
              className="md:hidden overflow-y-auto max-h-[calc(100dvh-4rem-env(safe-area-inset-top))] border-t border-border-primary"
            >
              <div className="py-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col gap-1.5">
                {navigation.map((item) => (
                  <Link
                    key={item.name}
                    to={item.href}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <item.icon className="h-4 w-4" aria-hidden="true" />
                    {item.name}
                  </Link>
                ))}
                {isAuthenticated ? (
                  <>
                    <div className="my-1 border-t border-border-primary" />
                    <Link
                      to="/settings/billing"
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-text-secondary hover:bg-bg-tertiary"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <CreditCard className="h-4 w-4" /> Billing & Invoices
                    </Link>
                    <Link
                      to="/settings"
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-text-secondary hover:bg-bg-tertiary"
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <Settings className="h-4 w-4" /> Settings
                    </Link>
                    <Button variant="ghost" className="justify-start text-error-500" onClick={handleLogout}>
                      <LogOut className="h-4 w-4 mr-2" /> Sign Out
                    </Button>
                  </>
                ) : (
                  <div className="pt-2 flex gap-2">
                    <Button variant="outline" className="flex-1" asChild>
                      <Link to="/login" onClick={() => setMobileMenuOpen(false)}>Sign In</Link>
                    </Button>
                    <Button className="flex-1" asChild>
                      <Link to="/register" onClick={() => setMobileMenuOpen(false)}>Get Started</Link>
                    </Button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </header>
  )
}
