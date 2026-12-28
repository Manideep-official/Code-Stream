'use client'

import * as SliderPrimitive from '@radix-ui/react-slider'
import React, { forwardRef } from 'react'
import { cn } from '../../lib/utils'

export interface SliderProps extends Omit<React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>, 'dir'> {
  className?: string
  dir?: 'ltr' | 'rtl'
  showValue?: boolean
  valueLabel?: (value: number[]) => React.ReactNode
}

export const SliderRoot = forwardRef<HTMLDivElement, SliderProps>(
  ({ className, showValue = false, valueLabel, value, min = 0, max = 100, ...props }, ref) => {
    const currentValue = Array.isArray(value) && value.length > 0 ? value[0] : min
    const range = max - min || 1
    const percent = Math.max(0, Math.min(100, ((currentValue - min) / range) * 100))

    return (
      <SliderPrimitive.Root
        ref={ref}
        value={value}
        min={min}
        max={max}
        className={cn('relative flex items-center select-none touch-none w-full h-5', className)}
        {...props}
      >
        <SliderPrimitive.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-bg-tertiary">
          <SliderPrimitive.Range className="absolute h-full bg-primary-500 rounded-full transition-all duration-100" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb className="block h-5 w-5 rounded-full bg-white border-2 border-primary-500 shadow-lg transition-all duration-100 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary data-[disabled]:pointer-events-none data-[disabled]:opacity-50" />
        {showValue && value && (
          <span
            style={{ left: `${percent}%` }}
            className="absolute bottom-full -translate-x-1/2 mb-1.5 px-2 py-1 text-xs font-medium text-text-primary bg-bg-card border border-border-primary rounded-md shadow-lg whitespace-nowrap"
          >
            {valueLabel ? valueLabel(value as number[]) : currentValue}
          </span>
        )}
      </SliderPrimitive.Root>
    )
  }
)

SliderRoot.displayName = 'SliderRoot'

export const Slider = SliderRoot
