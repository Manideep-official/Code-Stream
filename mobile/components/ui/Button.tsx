import React from 'react'
import { TouchableOpacity, Text, StyleSheet } from 'react-native'
import { cn } from '../../../lib/utils'

interface NativeButtonProps {
  onPress?: () => void
  onClick?: () => void
  activeOpacity?: number
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, NativeButtonProps {
  children: React.ReactNode
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive'
  size?: 'sm' | 'md' | 'lg' | 'icon'
  disabled?: boolean
  loading?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
  fullWidth?: boolean
}

export const Button = React.forwardRef<TouchableOpacity, ButtonProps>(
  ({
    children,
    variant = 'primary',
    size = 'md',
    disabled = false,
    loading = false,
    leftIcon,
    rightIcon,
    fullWidth = false,
    onPress,
    onClick,
    className,
    style,
    ...props
  }, ref) => {
    const baseStyles = 'inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary disabled:opacity-50 disabled:pointer-events-none'

    const variantStyles = {
      primary: 'bg-primary-600 text-white hover:bg-primary-700 active:bg-primary-800 shadow-sm',
      secondary: 'bg-bg-tertiary text-text-primary hover:bg-bg-hover border border-border-primary',
      outline: 'border-2 border-primary-600 text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20',
      ghost: 'text-text-secondary hover:text-text-primary hover:bg-bg-tertiary',
      destructive: 'bg-error-600 text-white hover:bg-error-700 active:bg-error-800 shadow-sm',
    }

    const sizeStyles = {
      sm: 'px-3 py-1.5 text-xs rounded-md',
      md: 'px-4 py-2.5 text-sm rounded-lg',
      lg: 'px-6 py-3 text-base rounded-lg',
      icon: 'p-2.5 rounded-lg',
    }

    const handlePress = React.useCallback(() => {
      if (onPress) onPress()
      if (onClick) onClick()
    }, [onPress, onClick])

    return (
      <TouchableOpacity
        ref={ref}
        style={[
          baseStyles,
          variantStyles[variant],
          sizeStyles[size],
          fullWidth && 'w-full',
          disabled && 'opacity-50',
          loading && 'opacity-50',
          style,
        ]}
        onPress={handlePress}
        disabled={disabled || loading}
        activeOpacity={0.8}
        {...props}
      >
        {loading ? (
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
      </TouchableOpacity>
    )
  }
)

Button.displayName = 'Button'

export const PrimaryButton = ({ children, ...props }: Omit<ButtonProps, 'variant'>) => (
  <Button variant="primary" {...props}>{children}</Button>
)

export const SecondaryButton = ({ children, ...props }: Omit<ButtonProps, 'variant'>) => (
  <Button variant="secondary" {...props}>{children}</Button>
)

export const OutlineButton = ({ children, ...props }: Omit<ButtonProps, 'variant'>) => (
  <Button variant="outline" {...props}>{children}</Button>
)

export const GhostButton = ({ children, ...props }: Omit<ButtonProps, 'variant'>) => (
  <Button variant="ghost" {...props}>{children}</Button>
)

export const DestructiveButton = ({ children, ...props }: Omit<ButtonProps, 'variant'>) => (
  <Button variant="destructive" {...props}>{children}</Button>
)