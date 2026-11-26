import { ScrollView as RNScrollView, ScrollViewProps } from 'react-native'

export const ScrollView = (props: ScrollViewProps) => {
  const { className, style, children, ...rest } = props
  return <RNScrollView style={[style, className && { /* className handled by NativeWind */ }]} {...rest}>
    {children}
  </RNScrollView>
}