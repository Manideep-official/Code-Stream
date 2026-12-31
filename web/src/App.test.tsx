import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'

describe('App Route Tests', () => {
  it('renders homepage properly with MadhuTechSkills header, hero and content', async () => {
    render(<App />)
    const brandLogos = screen.getAllByAltText(/MadhuTechSkills/i)
    expect(brandLogos.length).toBeGreaterThan(0)
    expect(screen.getByText(/Curated Engineering Tracks/i)).toBeInTheDocument()
    expect(screen.getByText(/Adaptive Video Player/i)).toBeInTheDocument()
    expect(screen.getByText(/Master every stack/i)).toBeInTheDocument()
  })
})
