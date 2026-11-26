import { TouchableOpacity as RNTouchableOpacity, TouchableOpacityProps } from 'react-native'
import { cn } from '../../../lib/utils'

export const TouchableOpacity = (props: TouchableOpacityProps) => {
  const { className, style, children, activeOpacity = 0.7, ...rest } = props
  return <RNTouchableOpacity activeOpacity={activeOpacity} style={[style, className && { /* className handled by NativeWind */ }]} {...rest}>
    {children}
  </RNTouchableOpacity>
}

export const Pressable = ({ className, style, children, onPress, ...props }: any) => (
  <RNTouchableOpacity onPress={onPress} activeOpacity={0.7} style={[style, className && { /* className handled by NativeWind */ }]} {...props}>
    {children}
  </RNTouchableOpacity>
)