import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { UserMenuDropdown } from './UserMenuDropdown'

describe('UserMenuDropdown', () => {
  it('renders initials fallback, toggles menu on click, and fires item action', () => {
    const onProfile = vi.fn()
    render(
      <UserMenuDropdown
        userName="Manideep Kothapalli"
        userEmail="manideep@example.com"
        items={[
          { id: 'profile', label: 'View Profile', onClick: onProfile },
          { id: 'sep', separator: true },
          { id: 'sign-out', label: 'Sign Out', danger: true },
        ]}
      />
    )

    const trigger = screen.getByRole('button', { name: 'User menu for Manideep Kothapalli' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveTextContent('MK')

    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    const profileItem = screen.getByRole('menuitem', { name: 'View Profile' })
    fireEvent.click(profileItem)
    expect(onProfile).toHaveBeenCalledTimes(1)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes menu on Escape key', () => {
    render(
      <UserMenuDropdown
        userName="Jane Doe"
        items={[{ id: 'settings', label: 'Settings' }]}
      />
    )
    const trigger = screen.getByRole('button', { name: 'User menu for Jane Doe' })
    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
})
