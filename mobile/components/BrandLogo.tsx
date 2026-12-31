import React from 'react'
import { Image, type ImageStyle, type StyleProp } from 'react-native'

const LOGO_SOURCE = require('../assets/logo.png')
const ASPECT_RATIO = 1600 / 465

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg'
  style?: StyleProp<ImageStyle>
}

const HEIGHT_MAP = {
  sm: 28,
  md: 34,
  lg: 46,
}

export function BrandLogo({ size = 'md', style }: BrandLogoProps) {
  const height = HEIGHT_MAP[size]
  return (
    <Image
      source={LOGO_SOURCE}
      accessibilityLabel="MadhuTechSkills"
      resizeMode="contain"
      style={[{ height, width: Math.round(height * ASPECT_RATIO) }, style]}
    />
  )
}
