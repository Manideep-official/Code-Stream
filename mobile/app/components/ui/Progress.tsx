import { View, StyleSheet, Animated } from 'react-native'

interface ProgressProps {
  value: number
  size?: 'sm' | 'md' | 'lg'
  variant?: 'default' | 'success' | 'warning' | 'error'
  showLabel?: boolean
  className?: string
}

export const Progress = ({ value, size = 'md', variant = 'default', showLabel = false, className }: ProgressProps) => {
  const percentage = Math.min(Math.max(value, 0), 100)

  const sizeStyles = {
    sm: 4,
    md: 8,
    lg: 12,
  }

  const variantStyles = {
    default: '#3b82f6',
    success: '#22c55e',
    warning: '#f59e0b',
    error: '#ef4444',
  }

  const width = animatedWidth.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  })

  const animatedWidth = React.useRef(new Animated.Value(percentage)).current

  React.useEffect(() => {
    Animated.timing(animatedWidth, {
      toValue: percentage,
      duration: 300,
      useNativeDriver: false,
    }).start()
  }, [percentage])

  return (
    <View style={[styles.container, className && { /* className handled by NativeWind */ }]}>
      <View style={[styles.track, { height: sizeStyles[size] }]}>
        <Animated.View
          style={[
            styles.fill,
            { height: '100%', backgroundColor: variantStyles[variant] },
            { width },
          ]}
        />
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

const sizeStyles = {
  sm: 4,
  md: 8,
  lg: 12,
}

export const CircularProgress = ({ value, size = 48, strokeWidth = 4, showLabel = false, variant = 'default' }: {
  value: number
  size?: number
  strokeWidth?: number
  showLabel?: boolean
  variant?: 'default' | 'success' | 'warning' | 'error'
}) => {
  const percentage = Math.min(Math.max(value, 0), 100)
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (percentage / 100) * circumference

  const variantStyles = {
    default: '#3b82f6',
    success: '#22c55e',
    warning: '#f59e0b',
    error: '#ef4444',
  }

  return (
    <View style={styles.circularContainer}>
      <Animated.View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={strokeWidth}
            stroke="#334155"
            fill="none"
          />
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={strokeWidth}
            stroke="#3b82f6"
            fill="none"
            strokeDasharray={2 * Math.PI * radius}
            strokeDashoffset={circumference}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>
      {showLabel && (
        <Text style={styles.circularLabel}>{Math.round(value)}%</Text>
      )}
    </View>
  )
}

import { View, Text, StyleSheet, Svg, Circle } from 'react-native'
import { Animated } from 'react-native'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)