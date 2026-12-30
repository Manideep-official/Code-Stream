import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { QueryProvider } from '../../context/QueryProvider'
import { ThemeProvider } from '../../context/ThemeProvider'
import { DashboardPage } from './DashboardPage'
import { SettingsPage } from '../settings/SettingsPage'
import { CourseCatalogPage } from '../courses/CourseCatalogPage'
import { PricingPage } from '../subscription/PricingPage'
import { Header } from '../../components/layout/Header'
import { useAuthStore } from '../../store'

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <QueryProvider>
      <ThemeProvider>
        <BrowserRouter>
          {ui}
        </BrowserRouter>
      </ThemeProvider>
    </QueryProvider>
  )
}

describe('Dashboard, Header, and Learner Settings Rendering', () => {
  beforeEach(() => {
    useAuthStore.getState().logout()
  })

  it('renders Header with authenticated subscriber user and light-only layout', () => {
    useAuthStore.getState().login(
      {
        id: 3,
        email: 'subscriber@codestream.io',
        first_name: 'John',
        last_name: 'Subscriber',
        full_name: 'John Subscriber',
        role: 'student',
        phone: '+15550101001',
        preferences: { theme: 'light' },
        is_email_verified: true,
        has_active_subscription: true,
        created_at: '2026-11-17T00:00:00Z',
        updated_at: '2026-11-17T00:00:00Z',
      },
      'fake-access-token'
    )

    renderWithProviders(<Header />)
    expect(screen.getByRole('button', { name: /User menu for John/i })).toBeInTheDocument()
    expect(screen.getByText('Courses')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /dark mode/i })).not.toBeInTheDocument()
    expect(screen.queryByText('Admin')).not.toBeInTheDocument()
    expect(screen.queryByText('Studio')).not.toBeInTheDocument()
  })

  it('renders DashboardPage properly when learner is logged in', () => {
    useAuthStore.getState().login(
      {
        id: 3,
        email: 'subscriber@codestream.io',
        first_name: 'John',
        last_name: 'Subscriber',
        full_name: 'John Subscriber',
        role: 'student',
        phone: '+15550101001',
        preferences: { theme: 'light' },
        is_email_verified: true,
        has_active_subscription: true,
        created_at: '2026-11-17T00:00:00Z',
        updated_at: '2026-11-17T00:00:00Z',
      },
      'fake-access-token'
    )

    renderWithProviders(<DashboardPage />)
    expect(screen.getByText(/Welcome back, John/i)).toBeInTheDocument()
    expect(screen.getByText(/In Progress/i)).toBeInTheDocument()
    expect(screen.getAllByText(/Browse Courses/i).length).toBeGreaterThan(0)
  })

  it('renders read-only locked registration details in SettingsPage', () => {
    useAuthStore.getState().login(
      {
        id: 4,
        email: 'viewer@codestream.io',
        first_name: 'Jane',
        last_name: 'Viewer',
        full_name: 'Jane Viewer',
        role: 'student',
        phone: '+15550101002',
        preferences: { theme: 'light' },
        is_email_verified: true,
        has_active_subscription: false,
        created_at: '2026-11-17T00:00:00Z',
        updated_at: '2026-11-17T00:00:00Z',
      },
      'fake-access-token'
    )

    renderWithProviders(<SettingsPage />)
    expect(screen.queryByText(/Identity Locked at Registration/i)).not.toBeInTheDocument()
    expect(screen.getByDisplayValue('+15550101002')).toBeDisabled()
    expect(screen.getByDisplayValue('Jane')).toBeDisabled()
    expect(screen.queryByRole('button', { name: /Save Changes/i })).not.toBeInTheDocument()
  })

  it('keeps authenticated users inside the sidebar workspace on catalog and pricing', () => {
    useAuthStore.getState().login(
      {
        id: 3,
        email: 'subscriber@codestream.io',
        first_name: 'John',
        last_name: 'Subscriber',
        full_name: 'John Subscriber',
        role: 'student',
        phone: '+15550101001',
        preferences: { theme: 'light' },
        is_email_verified: true,
        has_active_subscription: true,
        created_at: '2026-11-17T00:00:00Z',
        updated_at: '2026-11-17T00:00:00Z',
      },
      'fake-access-token'
    )

    const { unmount } = renderWithProviders(<CourseCatalogPage />)
    expect(screen.getAllByRole('navigation', { name: /Dashboard navigation/i }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('navigation', { name: /Main navigation/i })).not.toBeInTheDocument()
    expect(screen.getByText('Course Catalog')).toBeInTheDocument()
    unmount()

    renderWithProviders(<PricingPage />)
    expect(screen.getAllByRole('navigation', { name: /Dashboard navigation/i }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('navigation', { name: /Main navigation/i })).not.toBeInTheDocument()
    expect(screen.getByText('Plans & Pricing')).toBeInTheDocument()
  })

  it('renders public top navbar on catalog and pricing when logged out', () => {
    const { unmount } = renderWithProviders(<CourseCatalogPage />)
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: /Dashboard navigation/i })).not.toBeInTheDocument()
    unmount()

    renderWithProviders(<PricingPage />)
    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: /Dashboard navigation/i })).not.toBeInTheDocument()
  })
})
