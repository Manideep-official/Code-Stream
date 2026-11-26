import { View as RNView, ViewProps, ScrollView as RNScrollView, SafeAreaView as RNSafeAreaView } from 'react-native'
import { cn } from '../../../lib/utils'

export interface ViewProps extends ViewProps {
  className?: string
}

export interface ScrollViewProps extends RNScrollViewProps {
  className?: string
}

export interface SafeAreaViewProps extends RNSafeAreaViewProps {
  className?: string
}

export const View = (props: ViewProps) => {
  const { className, style, children, ...rest } = props
  return <RNView style={[style, className && { /* className handled by NativeWind */ }]} {...rest}>
    {children}
  </RNView>
}

export const ScrollView = (props: ScrollViewProps) => {
  const { className, style, children, ...rest } = props
  return <RNScrollView style={[style, className && { /* className handled by NativeWind */ }]} {...rest}>
    {children}
  </RNScrollView>
}

export const SafeAreaView = (props: SafeAreaViewProps) => {
  const { className, style, children, ...rest } = props
  return <RNSafeAreaView style={[style, className && { /* className handled by NativeWind */ }]} {...rest}>
    {children}
  </RNSafeAreaView>
}