import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { NotificationDropdown } from './NotificationDropdown'

describe('NotificationDropdown', () => {
  it('shows unread count, opens menu, marks item read on click, and marks all read', () => {
    const onSelect = vi.fn()
    const onMarkAll = vi.fn()

    render(
      <NotificationDropdown
        notifications={[
          { id: 'n1', title: 'Course live', body: 'New lesson available', time: '2m', unread: true },
          { id: 'n2', title: 'Welcome', body: 'Start learning today', time: '1h', unread: true },
        ]}
        onNotificationClick={onSelect}
        onMarkAllRead={onMarkAll}
      />
    )

    const trigger = screen.getByRole('button', { name: 'Notifications, 2 unread' })
    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('2 new')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }))
    expect(onMarkAll).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('menuitem', { name: 'Course live. New lesson available' }))
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes on Escape key', () => {
    render(<NotificationDropdown notifications={[]} />)
    const trigger = screen.getByRole('button', { name: 'Notifications' })
    fireEvent.click(trigger)
    expect(screen.getByText('All caught up')).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
})
