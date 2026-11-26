import React from 'react'
import { ScrollView, StyleSheet } from 'react-native'
import { cn } from '../../../lib/utils'

export interface ScrollAreaProps extends React.ComponentPropsWithoutRef<typeof ScrollView> {
  className?: string
  type?: 'always' | 'hover' | 'scroll' | 'auto'
  scrollHideDelay?: number
}

export const ScrollAreaRoot = React.forwardRef<HTMLViewElement, ScrollAreaProps>(
  ({ className, type = 'hover', scrollHideDelay = 600, ...props }, ref) => (
    <ScrollView
      ref={ref}
      className={cn('relative', className)}
      type={type}
      scrollHideDelay={scrollHideDelay}
      {...props}
    >
      <View className="h-full w-full rounded-[inherit]">
        {props.children}
      </View>
    </ScrollView>
  )
)

ScrollAreaRoot.displayName = 'ScrollAreaRoot'

export const ScrollAreaViewport = ScrollView

export const ScrollBar = React.forwardRef<HTMLViewElement, { className?: string } & { orientation?: 'vertical' | 'horizontal' }>(
  ({ className, orientation = 'vertical', ...props }, ref) => (
    <View
      ref={ref}
      orientation={orientation}
      className={cn(
        'flex touch-none select-none transition-opacity',
        orientation === 'vertical' && 'h-full w-2.5 border-l border-border-primary px-[1px]',
        orientation === 'horizontal' && 'h-2.5 flex-col w-full border-t border-border-primary py-[1px]',
        className
      )}
      {...props}
    >
      <View className="relative flex-1 rounded-full bg-border-secondary" />
    </View>
  )
)

ScrollBar.displayName = 'ScrollBar'

export const ScrollAreaCorner = ({ children }: { children: React.ReactNode }) => <>{children}</>