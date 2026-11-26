import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Button, PrimaryButton, SecondaryButton, OutlineButton, GhostButton, DestructiveButton } from './Button'

describe('Button Component', () => {
  it('renders button with children', () => {
    render(<Button>Click me</Button>)
    expect(screen.getByRole('button', { name: /click me/i })).toBeInTheDocument()
  })

  it('handles click events', () => {
    const handleClick = vi.fn()
    render(<Button onClick={handleClick}>Click me</Button>)
    fireEvent.click(screen.getByRole('button'))
    expect(handleClick).toHaveBeenCalledTimes(1)
  })

  it('applies variant classes', () => {
    const { unmount: u1 } = render(<Button variant="primary">Primary</Button>)
    expect(screen.getByRole('button')).toHaveClass('bg-primary-600')
    u1()

    const { unmount: u2 } = render(<Button variant="secondary">Secondary</Button>)
    expect(screen.getByRole('button')).toHaveClass('bg-bg-tertiary')
    u2()

    const { unmount: u3 } = render(<Button variant="outline">Outline</Button>)
    expect(screen.getByRole('button')).toHaveClass('border-2')
    u3()

    const { unmount: u4 } = render(<Button variant="ghost">Ghost</Button>)
    expect(screen.getByRole('button')).toHaveClass('text-text-secondary')
    u4()

    const { unmount: u5 } = render(<Button variant="destructive">Destructive</Button>)
    expect(screen.getByRole('button')).toHaveClass('bg-error-600')
    u5()
  })

  it('applies size classes', () => {
    const { unmount: u1 } = render(<Button size="sm">Small</Button>)
    expect(screen.getByRole('button')).toHaveClass('px-3')
    expect(screen.getByRole('button')).toHaveClass('py-1.5')
    expect(screen.getByRole('button')).toHaveClass('text-xs')
    u1()

    const { unmount: u2 } = render(<Button size="md">Medium</Button>)
    expect(screen.getByRole('button')).toHaveClass('px-4')
    expect(screen.getByRole('button')).toHaveClass('py-2.5')
    expect(screen.getByRole('button')).toHaveClass('text-sm')
    u2()

    const { unmount: u3 } = render(<Button size="lg">Large</Button>)
    expect(screen.getByRole('button')).toHaveClass('px-6')
    expect(screen.getByRole('button')).toHaveClass('py-3')
    expect(screen.getByRole('button')).toHaveClass('text-base')
    u3()

    const { unmount: u4 } = render(<Button size="icon"><span>Icon</span></Button>)
    expect(screen.getByRole('button')).toHaveClass('p-2.5')
    u4()
  })

  it('shows loading state', () => {
    render(<Button isLoading>Loading</Button>)
    expect(screen.getByRole('button')).toBeDisabled()
    expect(screen.getByRole('button').querySelector('svg.animate-spin')).toBeInTheDocument()
  })

  it('disables button when disabled prop is set', () => {
    render(<Button disabled>Disabled</Button>)
    expect(screen.getByRole('button')).toBeDisabled()
  })

  it('applies fullWidth class', () => {
    render(<Button fullWidth>Full Width</Button>)
    expect(screen.getByRole('button')).toHaveClass('w-full')
  })

  it('renders left and right icons', () => {
    render(
      <Button leftIcon={<span data-testid="left">←</span>} rightIcon={<span data-testid="right">→</span>}>
        With Icons
      </Button>
    )
    expect(screen.getByTestId('left')).toBeInTheDocument()
    expect(screen.getByTestId('right')).toBeInTheDocument()
  })

  it('forwards ref', () => {
    const ref = vi.fn()
    render(<Button ref={ref}>Ref Test</Button>)
    expect(ref).toHaveBeenCalled()
  })
})

describe('Specialized Button Components', () => {
  it('PrimaryButton renders with primary variant', () => {
    render(<PrimaryButton>Primary</PrimaryButton>)
    expect(screen.getByRole('button')).toHaveClass('bg-primary-600')
  })

  it('SecondaryButton renders with secondary variant', () => {
    render(<SecondaryButton>Secondary</SecondaryButton>)
    expect(screen.getByRole('button')).toHaveClass('bg-bg-tertiary')
  })

  it('OutlineButton renders with outline variant', () => {
    render(<OutlineButton>Outline</OutlineButton>)
    expect(screen.getByRole('button')).toHaveClass('border-2')
  })

  it('GhostButton renders with ghost variant', () => {
    render(<GhostButton>Ghost</GhostButton>)
    expect(screen.getByRole('button')).toHaveClass('text-text-secondary')
  })

  it('DestructiveButton renders with destructive variant', () => {
    render(<DestructiveButton>Destructive</DestructiveButton>)
    expect(screen.getByRole('button')).toHaveClass('bg-error-600')
  })
})