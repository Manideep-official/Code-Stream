import React from 'react'
import { View, StyleSheet } from 'react-native'
import { cn } from '../../../lib/utils'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  dot?: boolean
}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', size = 'md', dot = false, children, ...props }, ref) => {
    const variantStyles = {
      default: 'bg-bg-tertiary text-text-secondary border border-border-primary',
      primary: 'bg-primary-500/20 text-primary-400 border border-primary-500/30',
      success: 'bg-success-500/20 text-success-500 border border-success-500/30',
      warning: 'bg-warning-500/20 text-warning-500 border border-warning-500/30',
      error: 'bg-error-500/20 text-error-500 border border-error-500/30',
      outline: 'bg-transparent text-text-secondary border border-border-primary',
      ghost: 'bg-bg-tertiary text-text-secondary',
    }

    const sizeStyles = {
      sm: 'px-2 py-0.5 text-xs gap-1',
      md: 'px-2.5 py-0.5 text-xs gap-1.5',
      lg: 'px-3 py-1 text-sm gap-2',
    }

    return (
      <View
        ref={ref}
        className={cn(
          'inline-flex items-center font-medium rounded-full',
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {dot && <View className="w-1.5 h-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />}
        {children}
      </View>
    )
  }
)

Badge.displayName = 'Badge'