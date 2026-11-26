import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from './Card'

describe('Card Component', () => {
  it('renders card with children', () => {
    render(<Card>Card content</Card>)
    expect(screen.getByText('Card content')).toBeInTheDocument()
  })

  it('applies default variant', () => {
    render(<Card>Default</Card>)
    expect(screen.getByText('Default')).toHaveClass('bg-bg-card')
    expect(screen.getByText('Default')).toHaveClass('border-border-primary')
  })

  it('applies variant classes', () => {
    render(<Card variant="outlined">Outlined</Card>)
    expect(screen.getByText('Outlined')).toHaveClass('border-2')

    render(<Card variant="elevated">Elevated</Card>)
    expect(screen.getByText('Elevated')).toHaveClass('shadow-lg')
    expect(screen.getByText('Elevated')).not.toHaveClass('border')

    render(<Card variant="glass">Glass</Card>)
    expect(screen.getByText('Glass')).toHaveClass('backdrop-blur-lg')
  })

  it('applies padding classes', () => {
    render(<Card padding="none">No padding</Card>)
    expect(screen.getByText('No padding')).not.toHaveClass('p-')

    render(<Card padding="sm">Small padding</Card>)
    expect(screen.getByText('Small padding')).toHaveClass('p-4')

    render(<Card padding="md">Medium padding</Card>)
    expect(screen.getByText('Medium padding')).toHaveClass('p-6')

    render(<Card padding="lg">Large padding</Card>)
    expect(screen.getByText('Large padding')).toHaveClass('p-8')
  })

  it('applies hover effect', () => {
    render(<Card hover>Hoverable</Card>)
    expect(screen.getByText('Hoverable')).toHaveClass('hover:shadow-xl')
  })

  it('forwards ref', () => {
    const ref = vi.fn()
    render(<Card ref={ref}>Ref Test</Card>)
    expect(ref).toHaveBeenCalled()
  })
})

describe('Card Sub-components', () => {
  it('CardHeader renders with border', () => {
    render(<CardHeader>Header</CardHeader>)
    expect(screen.getByText('Header')).toHaveClass('border-b')
    expect(screen.getByText('Header')).toHaveClass('pb-4')
  })

  it('CardTitle renders with correct styling', () => {
    render(<CardTitle>Title</CardTitle>)
    expect(screen.getByText('Title')).toHaveClass('text-lg')
    expect(screen.getByText('Title')).toHaveClass('font-semibold')
  })

  it('CardDescription renders with correct styling', () => {
    render(<CardDescription>Description</CardDescription>)
    expect(screen.getByText('Description')).toHaveClass('text-sm')
    expect(screen.getByText('Description')).toHaveClass('text-text-muted')
  })

  it('CardContent renders children', () => {
    render(<CardContent>Content</CardContent>)
    expect(screen.getByText('Content')).toBeInTheDocument()
  })

  it('CardFooter renders with border and flex', () => {
    render(<CardFooter>Footer</CardFooter>)
    expect(screen.getByText('Footer')).toHaveClass('border-t')
    expect(screen.getByText('Footer')).toHaveClass('flex')
    expect(screen.getByText('Footer')).toHaveClass('items-center')
  })
})