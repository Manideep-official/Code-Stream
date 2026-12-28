'use client'

import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu'
import React, { forwardRef, ReactNode } from 'react'
import { cn } from '../../lib/utils'
import { Check, ChevronRight, Circle } from 'lucide-react'

export interface DropdownMenuProps {
  children: ReactNode
}

export const DropdownMenuRoot = DropdownMenuPrimitive.Root
export const DropdownMenu = DropdownMenuPrimitive.Root

export const DropdownMenuTrigger = forwardRef<
  HTMLButtonElement,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Trigger> & { className?: string }
>(({ className, children, asChild, ...props }, ref) => {
  if (asChild) {
    return (
      <DropdownMenuPrimitive.Trigger ref={ref} asChild className={className} {...props}>
        {children}
      </DropdownMenuPrimitive.Trigger>
    )
  }
  return (
    <DropdownMenuPrimitive.Trigger
      ref={ref}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-text-primary bg-bg-tertiary border border-border-primary hover:bg-bg-hover transition-colors',
        className
      )}
      {...props}
    >
      {children}
      <ChevronRight className="h-4 w-4 text-text-muted" aria-hidden="true" />
    </DropdownMenuPrimitive.Trigger>
  )
})

DropdownMenuTrigger.displayName = 'DropdownMenuTrigger'

export const DropdownMenuPortal = DropdownMenuPrimitive.Portal

export const DropdownMenuContent = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content> & { className?: string; align?: 'start' | 'center' | 'end' }
>(({ className, align = 'end', sideOffset = 8, collisionPadding = 12, children, ...props }, ref) => (
  <DropdownMenuPrimitive.Portal>
    <DropdownMenuPrimitive.Content
      ref={ref}
      className={cn(
        'z-50 min-w-[200px] max-w-[calc(100vw-24px)] overflow-hidden bg-bg-card border border-border-primary rounded-xl shadow-lg p-1.5 animate-slide-down',
        className
      )}
      sideOffset={sideOffset}
      collisionPadding={collisionPadding}
      align={align}
      {...props}
    >
      {children}
    </DropdownMenuPrimitive.Content>
  </DropdownMenuPrimitive.Portal>
))

DropdownMenuContent.displayName = 'DropdownMenuContent'

export const DropdownMenuItem = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item> & { className?: string; inset?: boolean; shortcut?: string }
>(({ className, inset, shortcut, children, onSelect, asChild, ...props }, ref) => {
  if (asChild) {
    return (
      <DropdownMenuPrimitive.Item
        ref={ref}
        asChild
        className={cn(
          'relative flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-text-primary',
          'hover:bg-bg-tertiary focus:bg-bg-tertiary focus:outline-none',
          'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
          inset && 'pl-8',
          className
        )}
        onSelect={onSelect}
        {...props}
      >
        {children}
      </DropdownMenuPrimitive.Item>
    )
  }
  return (
    <DropdownMenuPrimitive.Item
      ref={ref}
      className={cn(
        'relative flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-text-primary',
        'hover:bg-bg-tertiary focus:bg-bg-tertiary focus:outline-none',
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        inset && 'pl-8',
        className
      )}
      onSelect={onSelect}
      {...props}
    >
      {children}
      {shortcut && (
        <span className="ml-auto text-xs text-text-muted tracking-widest">{shortcut}</span>
      )}
    </DropdownMenuPrimitive.Item>
  )
})

DropdownMenuItem.displayName = 'DropdownMenuItem'

export const DropdownMenuCheckboxItem = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.CheckboxItem> & { className?: string }
>(({ className, children, checked, ...props }, ref) => (
  <DropdownMenuPrimitive.CheckboxItem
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
    <span className="flex items-center justify-center h-4 w-4">
      <DropdownMenuPrimitive.ItemIndicator>
        <Check className="h-4 w-4 text-primary-500" aria-hidden="true" />
      </DropdownMenuPrimitive.ItemIndicator>
    </span>
    {children}
  </DropdownMenuPrimitive.CheckboxItem>
))

DropdownMenuCheckboxItem.displayName = 'DropdownMenuCheckboxItem'

export const DropdownMenuRadioItem = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.RadioItem> & { className?: string }
>(({ className, children, ...props }, ref) => (
  <DropdownMenuPrimitive.RadioItem
    ref={ref}
    className={cn(
      'relative flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm text-text-primary',
      'hover:bg-bg-tertiary focus:bg-bg-tertiary focus:outline-none',
      'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
      className
    )}
    {...props}
  >
    <span className="flex items-center justify-center h-4 w-4">
      <DropdownMenuPrimitive.ItemIndicator>
        <Circle className="h-2.5 w-2.5 fill-primary-500" aria-hidden="true" />
      </DropdownMenuPrimitive.ItemIndicator>
    </span>
    {children}
  </DropdownMenuPrimitive.RadioItem>
))

DropdownMenuRadioItem.displayName = 'DropdownMenuRadioItem'

export const DropdownMenuSeparator = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Separator> & { className?: string }
>(({ className, ...props }, ref) => (
  <DropdownMenuPrimitive.Separator
    ref={ref}
    className={cn('h-px bg-border-primary my-1', className)}
    {...props}
  />
))

DropdownMenuSeparator.displayName = 'DropdownMenuSeparator'

export const DropdownMenuLabel = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Label> & { className?: string; inset?: boolean }
>(({ className, inset, children, ...props }, ref) => (
  <DropdownMenuPrimitive.Label
    ref={ref}
    className={cn('px-3 py-2 text-xs font-medium text-text-muted', inset && 'pl-8', className)}
    {...props}
  >
    {children}
  </DropdownMenuPrimitive.Label>
))

DropdownMenuLabel.displayName = 'DropdownMenuLabel'

export const DropdownMenuGroup = DropdownMenuPrimitive.Group
export const DropdownMenuSub = DropdownMenuPrimitive.Sub
export const DropdownMenuSubTrigger = DropdownMenuPrimitive.SubTrigger
export const DropdownMenuSubContent = DropdownMenuPrimitive.SubContent
export const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup
export const DropdownMenuItemIndicator = DropdownMenuPrimitive.ItemIndicator
