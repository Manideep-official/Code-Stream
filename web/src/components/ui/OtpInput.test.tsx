import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { OtpInput } from './OtpInput'

describe('OtpInput Component', () => {
  it('renders 6 digit inputs with accessible labels', () => {
    render(<OtpInput value="" onChange={vi.fn()} />)
    const inputs = screen.getAllByRole('textbox')
    expect(inputs).toHaveLength(6)
    expect(inputs[0]).toHaveAttribute('aria-label', 'Digit 1 of 6')
    expect(inputs[0]).toHaveAttribute('autocomplete', 'one-time-code')
  })

  it('calls onChange with sanitized digit when typing', () => {
    const handleChange = vi.fn()
    render(<OtpInput value="12" onChange={handleChange} />)
    const inputs = screen.getAllByRole('textbox')

    fireEvent.change(inputs[2], { target: { value: '3' } })
    expect(handleChange).toHaveBeenCalledWith('123')
  })

  it('ignores non-numeric input', () => {
    const handleChange = vi.fn()
    render(<OtpInput value="12" onChange={handleChange} />)
    const inputs = screen.getAllByRole('textbox')

    fireEvent.change(inputs[2], { target: { value: 'a' } })
    expect(handleChange).toHaveBeenCalledWith('12')
  })

  it('supports pasting a full 6-digit code', () => {
    const handleChange = vi.fn()
    render(<OtpInput value="" onChange={handleChange} />)
    const inputs = screen.getAllByRole('textbox')

    fireEvent.paste(inputs[0], {
      clipboardData: {
        getData: () => '48-2910',
      },
    })
    expect(handleChange).toHaveBeenCalledWith('482910')
  })

  it('moves back and clears previous digit on Backspace when current box is empty', () => {
    const handleChange = vi.fn()
    render(<OtpInput value="12" onChange={handleChange} />)
    const inputs = screen.getAllByRole('textbox')

    fireEvent.keyDown(inputs[2], { key: 'Backspace' })
    expect(handleChange).toHaveBeenCalledWith('1')
  })

  it('renders error alert and aria-invalid when error prop is set', () => {
    render(<OtpInput value="123456" onChange={vi.fn()} error="Invalid code" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid code')
    for (const input of screen.getAllByRole('textbox')) {
      expect(input).toHaveAttribute('aria-invalid', 'true')
    }
  })

  it('disables all digit inputs when disabled', () => {
    render(<OtpInput value="" onChange={vi.fn()} disabled />)
    for (const input of screen.getAllByRole('textbox')) {
      expect(input).toBeDisabled()
    }
  })
})
