'use client'

import * as ScrollAreaPrimitive from '@radix-ui/react-scroll-area'
import React, { forwardRef, HTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

export interface ScrollAreaProps extends Omit<HTMLAttributes<HTMLDivElement>, 'dir'> {
  className?: string
  dir?: 'ltr' | 'rtl'
  type?: 'always' | 'hover' | 'scroll' | 'auto'
  scrollHideDelay?: number
}

export const ScrollAreaRoot = forwardRef<HTMLDivElement, ScrollAreaProps>(
  ({ className, type = 'hover', scrollHideDelay = 600, ...props }, ref) => (
    <ScrollAreaPrimitive.Root
      ref={ref}
      className={cn('relative', className)}
      type={type}
      scrollHideDelay={scrollHideDelay}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport className="h-full w-full rounded-[inherit]">
        {props.children}
      </ScrollAreaPrimitive.Viewport>
      <ScrollAreaPrimitive.ScrollAreaScrollbar
        orientation="vertical"
        className="flex w-2.5 touch-none select-none flex-col items-center p-[1px]"
      >
        <ScrollAreaPrimitive.ScrollAreaThumb className="relative flex-1 rounded-full bg-border-secondary" />
      </ScrollAreaPrimitive.ScrollAreaScrollbar>
      <ScrollAreaPrimitive.ScrollAreaScrollbar
        orientation="horizontal"
        className="flex h-2.5 touch-none select-none flex-row items-center p-[1px]"
      >
        <ScrollAreaPrimitive.ScrollAreaThumb className="relative flex-1 rounded-full bg-border-secondary" />
      </ScrollAreaPrimitive.ScrollAreaScrollbar>
    </ScrollAreaPrimitive.Root>
  )
)

ScrollAreaRoot.displayName = 'ScrollAreaRoot'

export const ScrollArea = ScrollAreaRoot

export const ScrollAreaViewport = ScrollAreaPrimitive.Viewport

export const ScrollBar = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar> & { className?: string }
>(({ className, orientation = 'vertical', ...props }, ref) => (
  <ScrollAreaPrimitive.ScrollAreaScrollbar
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
    <ScrollAreaPrimitive.ScrollAreaThumb className="relative flex-1 rounded-full bg-border-secondary" />
  </ScrollAreaPrimitive.ScrollAreaScrollbar>
))

ScrollBar.displayName = 'ScrollBar'

export const ScrollAreaCorner = ScrollAreaPrimitive.Corner
