import { View as RNView, ViewProps } from 'react-native'
import { cn } from '../../../lib/utils'

export const View = (props: ViewProps) => {
  const { className, style, children, ...rest } = props
  return <RNView style={[style, className && { /* className handled by NativeWind */ }]} {...rest}>
    {children}
  </RNView>
}

export const ScrollView = ({ className, style, children, ...props }: any) => (
  <RNView style={[style, className && { /* className handled by NativeWind */ }]} {...props}>
    {children}
  </RNView>
)

export const SafeAreaView = ({ className, style, children, ...props }: any) => (
  <RNView style={[style, className && { /* className handled by NativeWind */ }]} {...props}>
    {children}
  </RNView>
)