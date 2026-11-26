import React from 'react'
import { View, StyleSheet, Modal, TouchableOpacity, Text } from 'react-native'
import { cn } from '../../../lib/utils'
import { X } from 'lucide-react-native'
import { Button } from './Button'

export const DialogRoot = ({ children }: { children: React.ReactNode }) => <>{children}</>

export const DialogTrigger = ({ children }: { children: React.ReactNode }) => <>{children}</>

export const DialogPortal = ({ children }: { children: React.ReactNode }) => <>{children}</>

export const DialogOverlay = React.forwardRef<HTMLViewElement, { className?: string } & React.ComponentPropsWithoutRef<typeof Modal>>(
  ({ className, ...props }, ref) => (
    <Modal
      ref={ref}
      transparent
      animationType="fade"
      {...props}
    >
      <View
        className={cn(
          'fixed inset-0 z-50 bg-black/50 backdrop-blur-sm animate-fade-in',
          className
        )}
        {...props}
      />
    </Modal>
  )
)

DialogOverlay.displayName = 'DialogOverlay'

export const DialogContent = React.forwardRef<HTMLViewElement, { className?: string; size?: 'sm' | 'md' | 'lg' | 'xl' | 'full' } & React.HTMLAttributes<HTMLViewElement>>(
  ({ className, size = 'md', children, ...props }, ref) => (
    <Modal
      ref={ref}
      transparent
      animationType="fade"
      {...props}
    >
      <DialogOverlay />
      <View
        ref={ref}
        className={cn(
          'fixed z-50 bg-bg-card border border-border-primary rounded-xl shadow-xl animate-slide-up',
          'max-h-[90vh] overflow-y-auto',
          size === 'sm' && 'max-w-sm w-full mx-4',
          size === 'md' && 'max-w-md w-full mx-4',
          size === 'lg' && 'max-w-lg w-full mx-4',
          size === 'xl' && 'max-w-xl w-full mx-4',
          size === 'full' && 'max-w-4xl w-full mx-4',
          className
        )}
        {...props}
      >
        {children}
        <DialogClose
          className="absolute top-4 right-4 rounded-lg p-1 text-text-muted hover:text-text-primary hover:bg-bg-tertiary transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500"
          aria-label="Close"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </DialogClose>
      </View>
    </Modal>
  )
)

DialogContent.displayName = 'DialogContent'

export const DialogHeader = React.forwardRef<HTMLViewElement, React.HTMLAttributes<HTMLViewElement> & { className?: string }>(
  ({ className, children, ...props }, ref) => (
    <View
      ref={ref}
      className={cn('flex items-center justify-between px-6 py-4 border-b border-border-primary', className)}
      {...props}
    >
      {children}
    </View>
  )
)

DialogHeader.displayName = 'DialogHeader'

export const DialogTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement> & { className?: string }>(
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

DialogTitle.displayName = 'DialogTitle'

export const DialogDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement> & { className?: string }>(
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

DialogDescription.displayName = 'DialogDescription'

export const DialogContent2 = React.forwardRef<HTMLViewElement, React.HTMLAttributes<HTMLViewElement> & { className?: string }>(
  ({ className, children, ...props }, ref) => (
    <View ref={ref} className={cn('p-6', className)} {...props}>
      {children}
    </View>
  )
)

DialogContent2.displayName = 'DialogContent2'

export const DialogFooter = React.forwardRef<HTMLViewElement, React.HTMLAttributes<HTMLViewElement> & { className?: string }>(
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

DialogFooter.displayName = 'DialogFooter'

export const DialogClose = ({ children, ...props }: React.HTMLAttributes<HTMLTouchableOpacityElement>) => (
  <TouchableOpacity {...props}>{children}</TouchableOpacity>
)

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
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {description && (
          <DialogDescription>{description}</DialogDescription>
        )}
        <DialogFooter>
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