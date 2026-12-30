import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { TextLoader } from './TextLoader'

describe('TextLoader Component', () => {
  it('renders accessible status label and default variant', () => {
    render(<TextLoader text="Searching" />)
    const loader = screen.getByRole('status', { name: 'Searching' })
    expect(loader).toBeInTheDocument()
    expect(loader).toHaveAttribute('data-slot', 'text-loader')
    expect(loader).toHaveAttribute('data-variant', 'default')
  })

  it('supports ocean, sunset, and neon variants with custom textColor', () => {
    const { rerender } = render(<TextLoader text="Loading course" variant="ocean" textColor="#0f172a" />)
    expect(screen.getByRole('status', { name: 'Loading course' })).toHaveAttribute('data-variant', 'ocean')

    rerender(<TextLoader text="Saving" variant="sunset" />)
    expect(screen.getByRole('status', { name: 'Saving' })).toHaveAttribute('data-variant', 'sunset')

    rerender(<TextLoader text="Confirming" variant="neon" />)
    expect(screen.getByRole('status', { name: 'Confirming' })).toHaveAttribute('data-variant', 'neon')
  })
})
