'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import React, { forwardRef, HTMLAttributes } from 'react'
import { cn } from '../../lib/utils'
import { X } from 'lucide-react'
import { Button } from './Button'

export const DialogRoot = DialogPrimitive.Root
export const Dialog = DialogRoot
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogPortal = DialogPrimitive.Portal

export const DialogOverlay = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay> & { className?: string }
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-50 bg-black/50 backdrop-blur-sm animate-fade-in',
      className
    )}
    {...props}
  />
))

DialogOverlay.displayName = 'DialogOverlay'

export const DialogContent = forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { className?: string; size?: 'sm' | 'md' | 'lg' | 'xl' | 'full' }
>(({ className, size = 'md', children, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        'fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-bg-card border border-border-primary rounded-xl shadow-xl animate-slide-up',
        'max-h-[90dvh] overflow-y-auto p-4 sm:p-6',
        size === 'sm' && 'max-w-sm w-[calc(100%-2rem)]',
        size === 'md' && 'max-w-md w-[calc(100%-2rem)]',
        size === 'lg' && 'max-w-lg w-[calc(100%-2rem)]',
        size === 'xl' && 'max-w-xl w-[calc(100%-2rem)]',
        size === 'full' && 'max-w-4xl w-[calc(100%-2rem)]',
        className
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close
        className="absolute top-3 right-3 rounded-lg p-2 text-text-muted hover:text-text-primary hover:bg-bg-tertiary transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 min-w-[36px] min-h-[36px] flex items-center justify-center"
        aria-label="Close"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
))

DialogContent.displayName = 'DialogContent'

export const DialogHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & { className?: string }>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex items-center justify-between px-6 py-4 border-b border-border-primary', className)}
      {...props}
    >
      {children}
    </div>
  )
)

DialogHeader.displayName = 'DialogHeader'

export const DialogTitle = forwardRef<
  HTMLHeadingElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title> & { className?: string }
>(({ className, children, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-lg font-semibold text-text-primary', className)}
    {...props}
  >
    {children}
  </DialogPrimitive.Title>
))

DialogTitle.displayName = 'DialogTitle'

export const DialogDescription = forwardRef<
  HTMLParagraphElement,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description> & { className?: string }
>(({ className, children, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-sm text-text-muted mt-1', className)}
    {...props}
  >
    {children}
  </DialogPrimitive.Description>
))

DialogDescription.displayName = 'DialogDescription'

export const DialogContent2 = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & { className?: string }>(
  ({ className, children, ...props }, ref) => (
    <div ref={ref} className={cn('p-6', className)} {...props}>
      {children}
    </div>
  )
)

DialogContent2.displayName = 'DialogContent2'

export const DialogFooter = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & { className?: string }>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 px-4 sm:px-6 py-4 border-t border-border-primary bg-bg-secondary/50', className)}
      {...props}
    >
      {children}
    </div>
  )
)

DialogFooter.displayName = 'DialogFooter'

export const DialogClose = DialogPrimitive.Close

// Helper component for common dialog patterns
export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  confirmText?: string
  cancelText?: string
  variant?: 'default' | 'destructive'
  onConfirm: () => void | Promise<void>
  isLoading?: boolean
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'default',
  onConfirm,
  isLoading = false,
}: ConfirmDialogProps) {
  return (
    <DialogRoot open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader className="-mx-6 -mt-6 mb-4">
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {description && (
          <DialogDescription className="mb-4">{description}</DialogDescription>
        )}
        <DialogFooter className="-mx-6 -mb-6 mt-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isLoading}>
            {cancelText}
          </Button>
          <Button variant={variant === 'destructive' ? 'destructive' : 'primary'} onClick={onConfirm} isLoading={isLoading}>
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  )
}
