'use client'

import * as TabsPrimitive from '@radix-ui/react-tabs'
import React, { forwardRef, ReactNode } from 'react'
import { cn } from '../../lib/utils'

export interface TabsProps {
  defaultValue?: string
  value?: string
  onValueChange?: (value: string) => void
  children: ReactNode
  className?: string
  orientation?: 'horizontal' | 'vertical'
}

export const TabsRoot = forwardRef<HTMLDivElement, TabsProps>(
  ({ defaultValue, value, onValueChange, children, className, orientation = 'horizontal', ...props }, ref) => (
    <TabsPrimitive.Root
      ref={ref}
      defaultValue={defaultValue}
      value={value}
      onValueChange={onValueChange}
      orientation={orientation}
      className={cn('w-full', className)}
      {...props}
    >
      {children}
    </TabsPrimitive.Root>
  )
)

TabsRoot.displayName = 'TabsRoot'

export const Tabs = TabsRoot

export const TabsList = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, children, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      'inline-flex min-h-10 max-w-full items-center justify-start sm:justify-center gap-1 bg-bg-tertiary rounded-lg p-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
      className
    )}
    {...props}
  >
    {children}
  </TabsPrimitive.List>
))

TabsList.displayName = 'TabsList'

export const TabsTrigger = forwardRef<
  HTMLButtonElement,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> & { icon?: ReactNode }
>(({ className, children, icon, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium text-text-muted',
      'transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
      'data-[state=active]:bg-bg-card data-[state=active]:text-text-primary data-[state=active]:shadow-sm',
      'disabled:pointer-events-none disabled:opacity-50',
      className
    )}
    {...props}
  >
    {icon && <span className="h-4 w-4" aria-hidden="true">{icon}</span>}
    {children}
  </TabsPrimitive.Trigger>
))

TabsTrigger.displayName = 'TabsTrigger'

export const TabsContent = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn('mt-4 focus:outline-none', className)}
    {...props}
  >
    {children}
  </TabsPrimitive.Content>
))

TabsContent.displayName = 'TabsContent'
