import React from 'react'
import { View, PanResponder, StyleSheet, Animated } from 'react-native'

interface SliderProps {
  value: number
  onValueChange: (value: number) => void
  minimumValue?: number
  maximumValue?: number
  step?: number
  className?: string
  disabled?: boolean
}

export const Slider = ({ value, onValueChange, minimumValue = 0, maximumValue = 1, step = 0.01, className, disabled = false }: SliderProps) => {
  const animatedValue = React.useRef(new Animated.Value(value)).current

  React.useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: value,
      duration: 100,
      useNativeDriver: false,
    }).start()
  }, [value])

  const panResponder = React.useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !disabled,
      onPanResponderGrant: () => {
        animatedValue.setOffset((animatedValue as any)._value)
        animatedValue.setValue(0)
      },
      onPanResponderMove: (_, gesture) => {
        const width = 280
        const dx = gesture.dx
        const newValue = minimumValue + (((animatedValue as any)._offset + dx / width) * (maximumValue - minimumValue))
        const clampedValue = Math.max(minimumValue, Math.min(maximumValue, newValue))
        const steppedValue = Math.round(clampedValue / step) * step
        animatedValue.setValue(clampedValue - (animatedValue as any)._offset)
        onValueChange(steppedValue)
      },
      onPanResponderRelease: () => {
        animatedValue.flattenOffset()
      },
    })
  )

  const translateX = animatedValue.interpolate({
    inputRange: [minimumValue, maximumValue],
    outputRange: [0, 280],
    extrapolate: 'clamp',
  })

  return (
    <View style={[styles.container, className && { /* className handled by NativeWind */ }]} {...panResponder.current.panHandlers}>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, { width: translateX }]} />
      </View>
      <Animated.View style={[styles.thumb, { transform: [{ translateX }] }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    height: 40,
    justifyContent: 'center',
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#334155',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: '#3b82f6',
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    top: -8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#3b82f6',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
})