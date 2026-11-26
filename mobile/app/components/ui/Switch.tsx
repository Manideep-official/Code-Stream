import { Switch as RNSwitch, SwitchProps } from 'react-native'

export const Switch = (props: SwitchProps) => {
  const { className, style, ...rest } = props
  return <RNSwitch style={[style, className && { /* className handled by NativeWind */ }]} {...rest} />
}