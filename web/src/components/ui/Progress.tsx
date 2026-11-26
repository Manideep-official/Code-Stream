'use client'

import * as ProgressPrimitive from '@radix-ui/react-progress'
import { forwardRef, HTMLAttributes } from 'react'
import { cn } from '../../lib/utils'

export interface ProgressProps extends HTMLAttributes<HTMLDivElement> {
  value: number
  max?: number
  showLabel?: boolean
  size?: 'sm' | 'md' | 'lg'
  variant?: 'default' | 'success' | 'warning' | 'error'
}

export const ProgressBar = forwardRef<HTMLDivElement, ProgressProps>(
  (
    { className, value, max = 100, showLabel = false, size = 'md', variant = 'default', ...props },
    ref
  ) => {
    const percentage = Math.min(Math.max((value / max) * 100, 0), 100)

    const sizeStyles = {
      sm: 'h-1',
      md: 'h-2',
      lg: 'h-3',
    }

    const variantStyles = {
      default: 'bg-primary-500',
      success: 'bg-success-500',
      warning: 'bg-warning-500',
      error: 'bg-error-500',
    }

    return (
      <div ref={ref} className={cn('w-full', className)} {...props}>
        <div className={cn('relative overflow-hidden rounded-full bg-bg-tertiary', sizeStyles[size])}>
          <ProgressPrimitive.Root value={value} max={max} className="relative h-full w-full">
            <ProgressPrimitive.Indicator
              className={cn(
                'h-full rounded-full transition-all duration-300 ease-out',
                variantStyles[variant]
              )}
              style={{ width: `${percentage}%` }}
            />
          </ProgressPrimitive.Root>
        </div>
        {showLabel && (
          <div className="flex justify-between mt-1.5 text-xs text-text-muted">
            <span>0%</span>
            <span>{Math.round(percentage)}%</span>
            <span>100%</span>
          </div>
        )}
      </div>
    )
  }
)

ProgressBar.displayName = 'ProgressBar'

export const Progress = ProgressBar

// Circular Progress
export interface CircularProgressProps extends HTMLAttributes<HTMLDivElement> {
  value: number
  max?: number
  size?: number
  strokeWidth?: number
  showLabel?: boolean
  variant?: 'default' | 'success' | 'warning' | 'error'
}

export function CircularProgress({
  className,
  value,
  max = 100,
  size = 48,
  strokeWidth = 4,
  showLabel = false,
  variant = 'default',
  ...props
}: CircularProgressProps) {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100)
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (percentage / 100) * circumference

  const variantStyles = {
    default: 'text-primary-500',
    success: 'text-success-500',
    warning: 'text-warning-500',
    error: 'text-error-500',
  }

  return (
    <div className={cn('relative inline-flex items-center justify-center', className)} {...props}>
      <svg width={size} height={size} className="transform -rotate-90">
        <circle
          className="text-bg-tertiary"
          strokeWidth={strokeWidth}
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        <circle
          className={cn('transition-all duration-500 ease-out', variantStyles[variant])}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          stroke="currentColor"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
      </svg>
      {showLabel && (
        <span className="absolute inset-0 flex items-center justify-center text-sm font-medium text-text-primary">
          {Math.round(percentage)}%
        </span>
      )}
    </div>
  )
}
