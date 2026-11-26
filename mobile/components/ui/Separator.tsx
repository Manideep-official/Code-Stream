import React from 'react'
import { View, StyleSheet } from 'react-native'
import { cn } from '../../../lib/utils'

export interface SeparatorProps extends React.HTMLAttributes<HTMLViewElement> {
  orientation?: 'horizontal' | 'vertical'
  decorative?: boolean
}

export const Separator = React.forwardRef<HTMLViewElement, SeparatorProps>(
  ({ className, orientation = 'horizontal', decorative = true, ...props }, ref) => (
    <View
      ref={ref}
      role={decorative ? 'none' : 'separator'}
      aria-orientation={orientation}
      className={cn(
        'bg-border-primary shrink-0',
        orientation === 'horizontal' ? 'w-full h-px' : 'h-full w-px',
        className
      )}
      {...props}
    />
  )
)

Separator.displayName = 'Separator'