import { ActivityIndicator as RNActivityIndicator } from 'react-native'

export interface ActivityIndicatorProps {
  animating?: boolean
  color?: string
  size?: number | 'small' | 'large'
  style?: any
  className?: string
}

export const ActivityIndicator = (props: ActivityIndicatorProps) => {
  const { className, style, ...rest } = props
  return <RNActivityIndicator style={[style, className && { /* className handled by NativeWind */ }]} {...rest} />
}