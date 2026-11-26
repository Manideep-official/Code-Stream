import React from 'react'
import { View, StyleSheet, Animated, Text } from 'react-native'
import { cn } from '../../../lib/utils'

export interface ProgressProps {
  value: number
  max?: number
  showLabel?: boolean
  size?: 'sm' | 'md' | 'lg'
  variant?: 'default' | 'success' | 'warning' | 'error'
  className?: string
  style?: any
}

export const ProgressBar = React.forwardRef<View, ProgressProps>(
  (
    { className, value, max = 100, showLabel = false, size = 'md', variant = 'default', ...props },
    ref
  ) => {
    const percentage = Math.min(Math.max((value / max) * 100, 0), 100)

    const sizeStyles = {
      sm: { height: 4 },
      md: { height: 8 },
      lg: { height: 12 },
    }

    const variantColors = {
      default: '#3b82f6',
      success: '#22c55e',
      warning: '#f59e0b',
      error: '#ef4444',
    }

    const animatedWidth = React.useMemo(() => {
      return {
        width: `${percentage}%`,
        height: '100%',
        backgroundColor: variantColors[variant],
        borderRadius: 9999,
        transition: 'width 0.3s ease-out',
      }
    }, [value, max, variant])

    return (
      <View ref={ref} className={cn('w-full', className)} {...props}>
        <View style={styles.track}>
          <Animated.View style={animatedWidth} />
        </View>
        {showLabel && (
          <View style={styles.labels}>
            <Text style={styles.label}>0%</Text>
            <Text style={styles.label}>{Math.round(percentage)}%</Text>
            <Text style={styles.label}>100%</Text>
          </View>
        )}
      </View>
    )
  }
)

ProgressBar.displayName = 'ProgressBar'

// Circular Progress - simplified for React Native
export interface CircularProgressProps {
  value: number
  max?: number
  size?: number
  strokeWidth?: number
  showLabel?: boolean
  variant?: 'default' | 'success' | 'warning' | 'error'
  className?: string
}

export function CircularProgress({
  className,
  value,
  max = 100,
  size = 48,
  strokeWidth = 4,
  showLabel = false,
  variant = 'default',
}: CircularProgressProps) {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100)
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (percentage / 100) * circumference

  const variantColors = {
    default: '#3b82f6',
    success: '#22c55e',
    warning: '#f59e0b',
    error: '#ef4444',
  }

  return (
    <View className={cn('relative inline-flex items-center justify-center', className)}>
      <View style={styles.circularContainer}>
        <Animated.View
          style={[
            styles.circularTrack,
            { width: size, height: size, borderWidth: strokeWidth, borderColor: '#334155', borderRadius: size / 2 },
          ]}
        />
        <Animated.View
          style={[
            styles.circularProgress,
            {
              width: size,
              height: size,
              borderWidth: strokeWidth,
              borderColor: variantColors[variant],
              borderRadius: size / 2,
              transform: [{ rotate: '-90deg' }],
              strokeDasharray: circumference,
              strokeDashoffset: offset,
            },
          ]}
        />
      </View>
      {showLabel && (
        <View style={styles.circularLabel}>
          <Text style={styles.circularLabelText}>{Math.round(percentage)}%</Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  track: {
    height: 8,
    backgroundColor: '#334155',
    borderRadius: 9999,
    overflow: 'hidden',
  },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  label: {
    fontSize: 10,
    color: '#94a3b8',
  },
  circularContainer: {
    position: 'relative',
    width: 48,
    height: 48,
  },
  circularTrack: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 9999,
  },
  circularProgress: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 9999,
    borderStyle: 'solid',
  },
  circularLabel: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  circularLabelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
  },
})