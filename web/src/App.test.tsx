import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'

describe('App Route Tests', () => {
  it('renders homepage properly with CodeStream header, hero and content', async () => {
    render(<App />)
    const elements = screen.getAllByText(/Code/i)
    expect(elements.length).toBeGreaterThan(0)
    expect(screen.getByText(/All-Access Course Library/i)).toBeInTheDocument()
    expect(screen.getByText(/Signed Range Streaming/i)).toBeInTheDocument()
    expect(screen.getByText(/Every engineering track/i)).toBeInTheDocument()
  })
})
