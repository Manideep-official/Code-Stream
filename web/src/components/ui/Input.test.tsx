import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { Input, Textarea, Label, Checkbox } from './Input'

describe('Input Component', () => {
  it('renders input with label', () => {
    render(<Input label="Email" placeholder="you@example.com" />)
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('you@example.com')).toBeInTheDocument()
  })

  it('shows error message', () => {
    render(<Input label="Email" error="Invalid email" value="invalid" />)
    expect(screen.getByText('Invalid email')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows helper text', () => {
    render(<Input label="Password" helperText="Must be 8+ characters" />)
    expect(screen.getByText('Must be 8+ characters')).toBeInTheDocument()
  })

  it('renders left and right icons', () => {
    render(
      <Input
        leftIcon={<span data-testid="left-icon">@</span>}
        rightIcon={<span data-testid="right-icon">👁</span>}
      />
    )
    expect(screen.getByTestId('left-icon')).toBeInTheDocument()
    expect(screen.getByTestId('right-icon')).toBeInTheDocument()
  })

  it('allows interactive rightIcon buttons to receive pointer events and clicks', () => {
    const handleClick = vi.fn()
    render(
      <Input
        type="password"
        rightIcon={
          <button type="button" onClick={handleClick} aria-label="Show password">
            👁
          </button>
        }
      />
    )
    const button = screen.getByRole('button', { name: 'Show password' })
    expect(button.parentElement).not.toHaveClass('pointer-events-none')
    fireEvent.click(button)
    expect(handleClick).toHaveBeenCalledTimes(1)
  })

  it('handles value changes', () => {
    const handleChange = vi.fn()
    render(<Input value="test" onChange={handleChange} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'new value' } })
    expect(handleChange).toHaveBeenCalled()
  })

  it('applies disabled state', () => {
    render(<Input disabled />)
    expect(screen.getByRole('textbox')).toBeDisabled()
  })

  it('generates unique id when not provided', () => {
    render(<Input label="Test" />)
    const input = screen.getByLabelText('Test')
    expect(input.id).toMatch(/^input-/)
  })
})

describe('Textarea Component', () => {
  it('renders textarea with label', () => {
    render(<Textarea label="Bio" placeholder="Tell us about yourself" />)
    expect(screen.getByLabelText('Bio')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Tell us about yourself')).toBeInTheDocument()
  })

  it('shows error message', () => {
    render(<Textarea label="Bio" error="Bio is too long" value={'x'.repeat(500)} />)
    expect(screen.getByText('Bio is too long')).toBeInTheDocument()
  })

  it('handles value changes', () => {
    const handleChange = vi.fn()
    render(<Textarea value="test" onChange={handleChange} />)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'new value' } })
    expect(handleChange).toHaveBeenCalled()
  })
})

describe('Label Component', () => {
  it('renders label with required indicator', () => {
    render(<Label required>Email</Label>)
    expect(screen.getByText('Email')).toBeInTheDocument()
    expect(screen.getByText('*')).toBeInTheDocument()
  })

  it('renders label without required indicator', () => {
    render(<Label>Name</Label>)
    expect(screen.getByText('Name')).toBeInTheDocument()
    expect(screen.queryByText('*')).not.toBeInTheDocument()
  })

  it('forwards ref', () => {
    const ref = vi.fn()
    render(<Label ref={ref}>Test</Label>)
    expect(ref).toHaveBeenCalled()
  })
})

describe('Checkbox Component', () => {
  it('renders checkbox with label', () => {
    render(<Checkbox label="I agree to terms" />)
    expect(screen.getByRole('checkbox')).toBeInTheDocument()
    expect(screen.getByText('I agree to terms')).toBeInTheDocument()
  })

  it('renders checkbox with description', () => {
    render(<Checkbox label="Subscribe" description="Receive weekly updates" />)
    expect(screen.getByText('Receive weekly updates')).toBeInTheDocument()
  })

  it('handles checked state', () => {
    render(<Checkbox defaultChecked />)
    expect(screen.getByRole('checkbox')).toBeChecked()
  })

  it('handles change events', () => {
    const handleChange = vi.fn()
    render(<Checkbox onChange={handleChange} />)
    fireEvent.click(screen.getByRole('checkbox'))
    expect(handleChange).toHaveBeenCalled()
  })
})