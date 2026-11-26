import React from 'react'
import { View, StyleSheet } from 'react-native'
import { cn } from '../../../lib/utils'

export interface CardProps extends React.HTMLAttributes<HTMLViewElement> {
  variant?: 'default' | 'outlined' | 'elevated' | 'glass'
  padding?: 'none' | 'sm' | 'md' | 'lg'
  hover?: boolean
}

export const Card = React.forwardRef<HTMLViewElement, CardProps>(
  ({ className, variant = 'default', padding = 'md', hover = false, children, ...props }, ref) => {
    const variantStyles = {
      default: 'bg-bg-card border border-border-primary',
      outlined: 'bg-transparent border-2 border-border-primary',
      elevated: 'bg-bg-card shadow-lg border-none',
      glass: 'bg-bg-secondary/80 backdrop-blur-lg border border-border-primary/50',
    }

    const paddingStyles = {
      none: '',
      sm: 'p-4',
      md: 'p-6',
      lg: 'p-8',
    }

    return (
      <View
        ref={ref}
        className={cn(
          'rounded-xl overflow-hidden transition-all duration-200',
          variantStyles[variant],
          paddingStyles[padding],
          hover && 'hover:shadow-xl hover:-translate-y-0.5 cursor-pointer',
          className
        )}
        {...props}
      >
        {children}
      </View>
    )
  }
)

Card.displayName = 'Card'

export const CardHeader = React.forwardRef<HTMLViewElement, React.HTMLAttributes<HTMLViewElement>>(
  ({ className, children, ...props }, ref) => (
    <View
      ref={ref}
      className={cn('border-b border-border-primary pb-4 mb-4', className)}
      {...props}
    >
      {children}
    </View>
  )
)

CardHeader.displayName = 'CardHeader'

export const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, children, ...props }, ref) => (
    <Text
      ref={ref}
      className={cn('text-lg font-semibold text-text-primary', className)}
      {...props}
    >
      {children}
    </Text>
  )
)

CardTitle.displayName = 'CardTitle'

export const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, children, ...props }, ref) => (
    <Text
      ref={ref}
      className={cn('text-sm text-text-muted mt-1', className)}
      {...props}
    >
      {children}
    </Text>
  )
)

CardDescription.displayName = 'CardDescription'

export const CardContent = React.forwardRef<HTMLViewElement, React.HTMLAttributes<HTMLViewElement>>(
  ({ className, children, ...props }, ref) => (
    <View ref={ref} className={cn('', className)} {...props}>
      {children}
    </View>
  )
)

CardContent.displayName = 'CardContent'

export const CardFooter = React.forwardRef<HTMLViewElement, React.HTMLAttributes<HTMLViewElement>>(
  ({ className, children, ...props }, ref) => (
    <View
      ref={ref}
      className={cn('flex items-center justify-end gap-2 px-6 py-4 border-t border-border-primary bg-bg-secondary/50', className)}
      {...props}
    >
      {children}
    </View>
  )
)

CardFooter.displayName = 'CardFooter'