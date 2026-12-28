import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LoginPage } from './LoginPage'
import { api } from '../../services/api'

vi.mock('../../services/api', () => ({
  api: {
    login: vi.fn(),
    sendOtp: vi.fn(),
    verifyOtp: vi.fn(),
    firebaseGoogleLogin: vi.fn(),
  },
}))

vi.mock('../../lib/firebase', () => ({
  signInWithGooglePopup: vi.fn(),
  signInWithFirebaseEmail: vi.fn(),
  registerWithFirebaseEmail: vi.fn(),
  isFirebaseConfigured: () => false,
}))

describe('LoginPage strict password constraint', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('blocks login submission and shows requirements when password does not meet constraints', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    )

    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'learner@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'weakpass' } })

    const submitBtn = screen.getByRole('button', { name: 'Sign In' })
    expect(submitBtn).toBeDisabled()
    expect(screen.getByText('Password must contain at least one uppercase letter')).toBeInTheDocument()
    expect(screen.getByText('At least 8 characters')).toBeInTheDocument()
    expect(screen.getByText('One uppercase letter')).toBeInTheDocument()

    fireEvent.submit(submitBtn.closest('form')!)
    expect(api.login).not.toHaveBeenCalled()
  })

  it('enables Sign In button when email and strong password are valid', () => {
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    )

    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'learner@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Strong123!' } })

    expect(screen.getByRole('button', { name: 'Sign In' })).not.toBeDisabled()
  })

  it('prompts user to create an account when Email OTP is requested for an unregistered email', async () => {
    vi.mocked(api.sendOtp).mockRejectedValueOnce({
      response: {
        status: 404,
        data: {
          error: {
            code: 'account_not_found',
            message: 'No account found with this email address. Please create an account first.',
          },
        },
      },
    })

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    )

    fireEvent.click(screen.getByRole('tab', { name: 'Email OTP' }))
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'missing@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send 6-Digit Code' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/No account found/i)
    expect(within(alert).getByRole('link', { name: /Create an account/i })).toHaveAttribute('href', '/register')
    // Must stay on email step (never advance to OTP input)
    expect(screen.queryByRole('group', { name: 'One-time verification code' })).not.toBeInTheDocument()
  })
})
