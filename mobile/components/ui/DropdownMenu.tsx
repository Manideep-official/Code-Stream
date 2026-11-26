import React from 'react'
import { View, StyleSheet } from 'react-native'
import { cn } from '../../../lib/utils'
import { Check, ChevronRight, Circle } from 'lucide-react-native'

export interface DropdownMenuProps {
  children: React.ReactNode
}

export const DropdownMenuRoot = ({ children }: { children: React.ReactNode }) => (
  <>{children}</>
)

export const DropdownMenuTrigger = React.forwardRef<
  React.ComponentRef<typeof TouchableOpacity>,
  { className?: string } & React.ComponentPropsWithoutRef<typeof TouchableOpacity>
>(({ className, children, ...props }, ref) => (
  <TouchableOpacity
    ref={ref}
    className={cn(
      'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-text-primary bg-bg-tertiary border border-border-primary hover:bg-bg-hover transition-colors',
      className
    )}
    {...props}
  >
    {children}
    <ChevronRight className="h-4 w-4 text-text-muted" aria-hidden="true" />
  </TouchableOpacity>
))

DropdownMenuTrigger.displayName = 'DropdownMenuTrigger'

export const DropdownMenuPortal = ({ children }: { children: React.ReactNode }) => (
  <>{children}</>
)

export const DropdownMenuContent = React.forwardRef<
  HTMLViewElement,
  { className?: string; align?: 'start' | 'center' | 'end' } & React.HTMLAttributes<HTMLViewElement>
>(({ className, align = 'end', sideOffset = 8, children, ...props }, ref) => (
  <View>
    <View
      ref={ref}
      className={cn(
        'z-50 min-w-[180px] bg-bg-card border border-border-primary rounded-lg shadow-lg p-1 animate-slide-down',
        className
      )}
      sideOffset={sideOffset}
      align={align}
      {...props}
    >
      {children}
    </View>
  </View>
))

DropdownMenuContent.displayName = 'DropdownMenuContent'

export const DropdownMenuItem = React.forwardRef<
  HTMLViewElement,
  { className?: string; inset?: boolean; shortcut?: string } & React.ComponentPropsWithoutRef<typeof TouchableOpacity>
>(({ className, inset, shortcut, children, onPress, ...props }, ref) => (
  <TouchableOpacity
    ref={ref}
    className={cn(
      'relative flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-text-primary',
      'hover:bg-bg-tertiary focus:bg-bg-tertiary focus:outline-none',
      'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      inset && 'pl-8',
      className
    )}
    onPress={onPress}
    {...props}
  >
    {children}
    {shortcut && (
      <Text className="ml-auto text-xs text-text-muted tracking-widest">{shortcut}</Text>
    )}
  </TouchableOpacity>
))

DropdownMenuItem.displayName = 'DropdownMenuItem'

export const DropdownMenuCheckboxItem = React.forwardRef<
  HTMLViewElement,
  { className?: string } & React.ComponentPropsWithoutRef<typeof TouchableOpacity>
>(({ className, children, checked, ...props }, ref) => (
  <TouchableOpacity
    ref={ref}
    className={cn(
      'relative flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-text-primary',
      'hover:bg-bg-tertiary focus:bg-bg-tertiary focus:outline-none',
      'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className
    )}
    checked={checked}
    {...props}
  >
    <View className="flex items-center justify-center h-4 w-4">
      <DropdownMenuItemIndicator>
        <Check className="h-4 w-4 text-primary-500" aria-hidden="true" />
      </DropdownMenuItemIndicator>
    </View>
    {children}
  </TouchableOpacity>
))

DropdownMenuCheckboxItem.displayName = 'DropdownMenuCheckboxItem'

export const DropdownMenuRadioItem = React.forwardRef<
  HTMLViewElement,
  { className?: string } & React.ComponentPropsWithoutRef<typeof TouchableOpacity>
>(({ className, children, ...props }, ref) => (
  <TouchableOpacity
    ref={ref}
    className={cn(
      'relative flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-text-primary',
      'hover:bg-bg-tertiary focus:bg-bg-tertiary focus:outline-none',
      'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className
    )}
    {...props}
  >
    <View className="flex items-center justify-center h-4 w-4">
      <DropdownMenuItemIndicator>
        <Circle className="h-2.5 w-2.5 fill-primary-500" aria-hidden="true" />
      </DropdownMenuItemIndicator>
    </View>
    {children}
  </TouchableOpacity>
))

DropdownMenuRadioItem.displayName = 'DropdownMenuRadioItem'

export const DropdownMenuSeparator = React.forwardRef<
  HTMLViewElement,
  { className?: string } & React.HTMLAttributes<HTMLViewElement>
>(({ className, ...props }, ref) => (
  <View
    ref={ref}
    className={cn('h-px bg-border-primary my-1', className)}
    {...props}
  />
))

DropdownMenuSeparator.displayName = 'DropdownMenuSeparator'

export const DropdownMenuLabel = React.forwardRef<
  HTMLViewElement,
  { className?: string; inset?: boolean } & React.HTMLAttributes<HTMLViewElement>
>(({ className, inset, children, ...props }, ref) => (
  <View
    ref={ref}
    className={cn('px-3 py-1.5 text-xs font-semibold text-text-muted uppercase tracking-wider', inset && 'pl-8', className)}
    {...props}
  >
    {children}
  </View>
))

DropdownMenuLabel.displayName = 'DropdownMenuLabel'

export const DropdownMenuGroup = ({ children }: { children: React.ReactNode }) => (
  <>{children}</>
)

export const DropdownMenuSub = ({ children }: { children: React.ReactNode }) => <>{children}</>

export const DropdownMenuSubTrigger = ({ children }: { children: React.ReactNode }) => (
  <TouchableOpacity>{children}</TouchableOpacity>
)

export const DropdownMenuSubContent = ({ children }: { children: React.ReactNode }) => <>{children}</>

export const DropdownMenuRadioGroup = ({ children }: { children: React.ReactNode }) => <>{children}</>

export const DropdownMenuItemIndicator = ({ children }: { children: React.ReactNode }) => <>{children}</>

import { TouchableOpacity, Text } from 'react-native'
import { Check, ChevronRight, Circle } from 'lucide-react-native'