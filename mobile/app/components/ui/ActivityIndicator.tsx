import { ActivityIndicator as RNActivityIndicator, ActivityIndicatorProps } from 'react-native'

export const ActivityIndicator = (props: ActivityIndicatorProps) => {
  const { className, style, ...rest } = props
  return <RNActivityIndicator style={[style, className && { /* className handled by NativeWind */ }]} {...rest} />
}