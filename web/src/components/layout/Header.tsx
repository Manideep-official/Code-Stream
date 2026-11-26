'use client'

import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../lib/utils'
import { Button } from '../ui/Button'
import { Avatar, AvatarGroup } from '../ui/Avatar'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from '../ui/DropdownMenu'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import { LayoutDashboard, BookOpen, Trophy, Settings, LogOut, Menu, X, User, CreditCard, HelpCircle, ShieldCheck } from 'lucide-react'

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Catalog', href: '/courses', icon: BookOpen },
  { name: 'Certificates', href: '/certificates', icon: Trophy },
]

export function Header() {
  const { user, isAuthenticated, logout } = useAuthStore()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const handleLogout = async () => {
    await logout()
    window.location.href = '/login'
  }

  return (
    <header
      className={cn(
        'fixed top-0 left-0 right-0 z-40 transition-all duration-200 bg-white border-b border-border-primary',
        scrolled ? 'shadow-md' : 'shadow-sm'
      )}
    >
      <nav className="container mx-auto px-4 sm:px-6 lg:px-8" aria-label="Main navigation">
        <div className="flex h-16 items-center justify-between">
          {/* Logo matching UI-colour.html brand-logo */}
          <Link to="/" className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-navy-900" aria-label="CodeStream Home">
            <svg className="h-8 w-8 text-primary-600" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect width="32" height="32" rx="8" fill="currentColor" />
              <path d="M8 16L14 22L24 10" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="hidden sm:block">CodeStream<span className="text-primary-600">!</span></span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex md:items-center md:gap-1">
            {navigation.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
              >
                <item.icon className="h-5 w-5" aria-hidden="true" />
                {item.name}
              </Link>
            ))}
            {user?.role === 'instructor' && (
              <Link
                to="/instructor"
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-primary-600 hover:bg-bg-tertiary transition-colors"
              >
                <BookOpen className="h-5 w-5" aria-hidden="true" />
                Studio
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link
                to="/admin"
                className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-primary-600 hover:bg-bg-tertiary transition-colors"
              >
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                Admin
              </Link>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                {/* Subscription Status */}
                <Link
                  to="/settings/billing"
                  className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
                >
                  <CreditCard className="h-5 w-5" aria-hidden="true" />
                  <span>Subscription</span>
                </Link>

                {/* User Menu */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors">
                      <Avatar
                        src={user?.avatar}
                        name={user?.full_name || user?.email}
                        size="sm"
                        status="online"
                      />
                      <span className="hidden sm:block">{user?.first_name || 'Account'}</span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="px-3 py-1.5 text-xs font-semibold text-text-muted uppercase tracking-wider">
                      Account
                    </DropdownMenuLabel>
                    <DropdownMenuItem asChild>
                      <Link to="/settings/profile" className="flex w-full items-center gap-2 px-3 py-2 text-sm text-text-primary hover:bg-bg-tertiary rounded-md">
                        <User className="h-4 w-4" aria-hidden="true" />
                        Profile
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/settings/billing" className="flex w-full items-center gap-2 px-3 py-2 text-sm text-text-primary hover:bg-bg-tertiary rounded-md">
                        <CreditCard className="h-4 w-4" aria-hidden="true" />
                        Subscription
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/settings" className="flex w-full items-center gap-2 px-3 py-2 text-sm text-text-primary hover:bg-bg-tertiary rounded-md">
                        <Settings className="h-4 w-4" aria-hidden="true" />
                        Settings
                      </Link>
                    </DropdownMenuItem>
                    {user?.role === 'admin' && (
                      <DropdownMenuItem asChild>
                        <Link to="/admin" className="flex w-full items-center gap-2 px-3 py-2 text-sm text-primary-400 hover:bg-bg-tertiary rounded-md">
                          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                          Admin Console
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={handleLogout} className="text-error-500 focus:text-error-500">
                      <LogOut className="h-4 w-4 mr-2" aria-hidden="true" />
                      Sign Out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <div className="flex items-center gap-2">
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
              className="md:hidden p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-menu"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div id="mobile-menu" className="md:hidden py-4 border-t border-border-primary animate-slide-down">
            <div className="flex flex-col gap-2">
              {navigation.map((item) => (
                <Link
                  key={item.name}
                  to={item.href}
                  className="flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <item.icon className="h-5 w-5" aria-hidden="true" />
                  {item.name}
                </Link>
              ))}
              {isAuthenticated ? (
                <>
                  <DropdownMenuSeparator className="my-2" />
                  <Link
                    to="/settings/profile"
                    className="flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <User className="h-5 w-5" aria-hidden="true" />
                    Profile
                  </Link>
                  <Link
                    to="/settings/billing"
                    className="flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <CreditCard className="h-5 w-5" aria-hidden="true" />
                    Subscription
                  </Link>
                  <Link
                    to="/settings"
                    className="flex items-center gap-3 px-3 py-3 rounded-lg text-base font-medium text-text-secondary hover:text-text-primary hover:bg-bg-tertiary transition-colors"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Settings className="h-5 w-5" aria-hidden="true" />
                    Settings
                  </Link>
                  <Button variant="ghost" className="justify-start text-error-500" onClick={handleLogout}>
                    <LogOut className="h-5 w-5 mr-3" aria-hidden="true" />
                    Sign Out
                  </Button>
                </>
              ) : (
                <>
                  <DropdownMenuSeparator className="my-2" />
                  <Button variant="outline" className="w-full justify-start" asChild>
                    <Link to="/login" onClick={() => setMobileMenuOpen(false)}>Sign In</Link>
                  </Button>
                  <Button className="w-full justify-start" asChild>
                    <Link to="/register" onClick={() => setMobileMenuOpen(false)}>Get Started</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </nav>
    </header>
  )
}