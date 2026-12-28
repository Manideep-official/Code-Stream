'use client'

import { forwardRef, ButtonHTMLAttributes } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '../../lib/utils'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive'
  size?: 'sm' | 'md' | 'lg' | 'icon'
  isLoading?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
  fullWidth?: boolean
  asChild?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      fullWidth = false,
      asChild = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center gap-2 font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary disabled:opacity-50 disabled:pointer-events-none cursor-pointer'

    const variantStyles = {
      primary:
        'bg-primary-600 text-white border-2 border-primary-600 hover:bg-primary-700 hover:border-primary-700 active:scale-[0.98] shadow-sm',
      secondary:
        'bg-bg-tertiary text-text-primary hover:bg-bg-hover border border-border-primary active:scale-[0.98]',
      outline:
        'border-2 border-navy-900 text-navy-900 bg-transparent hover:bg-navy-900 hover:text-white active:scale-[0.98]',
      ghost:
        'text-text-secondary hover:text-primary-500 hover:bg-bg-hover active:scale-[0.98]',
      destructive:
        'bg-error-600 text-white border-2 border-error-600 hover:bg-error-700 active:scale-[0.98] shadow-sm',
    }

    const sizeStyles = {
      sm: 'px-3 py-1.5 text-xs rounded-md',
      md: 'px-4 py-2.5 text-sm rounded-lg',
      lg: 'px-6 py-3 text-base rounded-lg',
      icon: 'p-2.5 rounded-lg',
    }

    const Comp = asChild ? Slot : 'button'
    const isDisabled = Boolean(disabled || isLoading)

    return (
      <Comp
        ref={ref as any}
        className={cn(
          baseStyles,
          variantStyles[variant],
          sizeStyles[size],
          fullWidth && 'w-full',
          asChild && isDisabled && 'opacity-50 pointer-events-none',
          className
        )}
        {...(asChild
          ? { 'aria-disabled': isDisabled || undefined }
          : { disabled: isDisabled, type: props.type ?? 'button' })}
        {...props}
      >
        {asChild ? (
          children
        ) : isLoading ? (
          <svg
            className="animate-spin h-4 w-4"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        ) : (
          <>
            {leftIcon && <span className="flex-shrink-0">{leftIcon}</span>}
            {children}
            {rightIcon && <span className="flex-shrink-0">{rightIcon}</span>}
          </>
        )}
      </Comp>
    )
  }
)

Button.displayName = 'Button'

// Export specialized button components
export const PrimaryButton = ({ children, ...props }: Omit<ButtonProps, 'variant'>) => (
  <Button variant="primary" {...props}>
    {children}
  </Button>
)

export const SecondaryButton = ({ children, ...props }: Omit<ButtonProps, 'variant'>) => (
  <Button variant="secondary" {...props}>
    {children}
  </Button>
)

export const OutlineButton = ({ children, ...props }: Omit<ButtonProps, 'variant'>) => (
  <Button variant="outline" {...props}>
    {children}
  </Button>
)

export const GhostButton = ({ children, ...props }: Omit<ButtonProps, 'variant'>) => (
  <Button variant="ghost" {...props}>
    {children}
  </Button>
)

export const DestructiveButton = ({ children, ...props }: Omit<ButtonProps, 'variant'>) => (
  <Button variant="destructive" {...props}>
    {children}
  </Button>
)
