import React from 'react'
import { Image as RNImage, ImageProps as RNImageProps, StyleSheet } from 'react-native'
import { cn } from '../../../lib/utils'

export interface ImageProps {
  source?: RNImageProps['source']
  resizeMode?: RNImageProps['resizeMode']
  style?: RNImageProps['style']
  className?: string
  fill?: boolean
  onLoad?: RNImageProps['onLoad']
  onError?: RNImageProps['onError']
  onLoadStart?: RNImageProps['onLoadStart']
  onLoadEnd?: RNImageProps['onLoadEnd']
  onProgress?: RNImageProps['onProgress']
  blurRadius?: RNImageProps['blurRadius']
  fadeDuration?: RNImageProps['fadeDuration']
  loadingIndicatorSource?: RNImageProps['loadingIndicatorSource']
  progressiveRenderingEnabled?: RNImageProps['progressiveRenderingEnabled']
  defaultSource?: RNImageProps['defaultSource']
}

export const Image = React.forwardRef<HTMLImageElement, ImageProps>(
  ({ className, fill, style, ...props }, ref) => (
    <RNImage
      ref={ref}
      style={[
        styles.image,
        fill && styles.fill,
        className && { /* className handled by NativeWind */ },
        style,
      ]}
      {...props}
    />
  )
)

Image.displayName = 'Image'

const styles = StyleSheet.create({
  image: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  fill: {
    width: '100%',
    height: '100%',
  },
})