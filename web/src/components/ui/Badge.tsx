'use client'

import { forwardRef, HTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  dot?: boolean
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', size = 'md', dot = false, children, ...props }, ref) => {
    const variantStyles = {
      default: 'bg-bg-secondary text-text-secondary border border-border-primary',
      primary: 'bg-teal-200 text-teal-800 border border-teal-300/60 font-semibold',
      success: 'bg-success-100 text-success-700 border border-success-500/20',
      warning: 'bg-warning-100 text-warning-700 border border-warning-500/20',
      error: 'bg-error-100 text-error-700 border border-error-500/20',
      outline: 'bg-bg-card text-text-primary border border-border-primary',
      ghost: 'bg-bg-secondary text-text-secondary',
    }

    const sizeStyles = {
      sm: 'px-2 py-0.5 text-xs gap-1',
      md: 'px-2.5 py-0.5 text-xs gap-1.5',
      lg: 'px-3 py-1 text-sm gap-2',
    }

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center font-medium rounded-full',
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {dot && <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />}
        {children}
      </span>
    )
  }
)

Badge.displayName = 'Badge'