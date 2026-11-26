import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { QueryProvider } from '../../context/QueryProvider'
import { ThemeProvider } from '../../context/ThemeProvider'
import { DashboardPage } from './DashboardPage'
import { AdminDashboardPage } from '../admin/AdminDashboardPage'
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

describe('Dashboard and Admin Page Rendering', () => {
  beforeEach(() => {
    useAuthStore.getState().logout()
  })

  it('renders Header with authenticated subscriber user without Radix asChild crash', () => {
    useAuthStore.getState().login(
      {
        id: 3,
        email: 'subscriber@codestream.io',
        first_name: 'John',
        last_name: 'Subscriber',
        full_name: 'John Subscriber',
        role: 'student',
        is_email_verified: true,
        has_active_subscription: true,
        created_at: '2026-11-17T00:00:00Z',
        updated_at: '2026-11-17T00:00:00Z',
      },
      'fake-access-token'
    )

    renderWithProviders(<Header />)
    expect(screen.getByText('John')).toBeInTheDocument()
    expect(screen.getByText('Subscription')).toBeInTheDocument()
  })

  it('renders DashboardPage properly when user is logged in', () => {
    useAuthStore.getState().login(
      {
        id: 3,
        email: 'subscriber@codestream.io',
        first_name: 'John',
        last_name: 'Subscriber',
        full_name: 'John Subscriber',
        role: 'student',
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

  it('renders AdminDashboardPage for admin user with platform metrics', () => {
    useAuthStore.getState().login(
      {
        id: 1,
        email: 'admin@codestream.io',
        first_name: 'Super',
        last_name: 'Admin',
        full_name: 'Super Admin',
        role: 'admin',
        is_email_verified: true,
        has_active_subscription: true,
        created_at: '2026-11-17T00:00:00Z',
        updated_at: '2026-11-17T00:00:00Z',
      },
      'fake-access-token'
    )

    renderWithProviders(<AdminDashboardPage />)
    expect(screen.getByText('Platform Administration')).toBeInTheDocument()
    expect(screen.getByText('Django Admin Portal')).toBeInTheDocument()
    expect(screen.getByText('Service Status & Architecture')).toBeInTheDocument()
  })

  it('restricts AdminDashboardPage when accessed by a non-admin student', () => {
    useAuthStore.getState().login(
      {
        id: 3,
        email: 'subscriber@codestream.io',
        first_name: 'John',
        last_name: 'Subscriber',
        full_name: 'John Subscriber',
        role: 'student',
        is_email_verified: true,
        has_active_subscription: true,
        created_at: '2026-11-17T00:00:00Z',
        updated_at: '2026-11-17T00:00:00Z',
      },
      'fake-access-token'
    )

    renderWithProviders(<AdminDashboardPage />)
    expect(screen.getByText('Access Restricted')).toBeInTheDocument()
    expect(screen.getByText(/reserved for administrators and instructors/i)).toBeInTheDocument()
  })
})
