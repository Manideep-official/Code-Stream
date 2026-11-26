import React from 'react'
import { View, PanResponder, StyleSheet, Animated } from 'react-native'

const value = 0.5
const animatedValue = React.useRef(new Animated.Value(value)).current

const panResponder = React.useRef(
  PanResponder.create({
    onStartShouldSetPanResponder: () => true,
  }).current
)

const translateX = animatedValue.interpolate({
  inputRange: [0, 1],
  outputRange: [0, 280],
  extrapolate: 'clamp',
})
