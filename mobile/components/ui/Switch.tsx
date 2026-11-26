import { Switch as RNSwitch } from 'react-native'

export interface SwitchProps {
  value?: boolean
  onValueChange?: (value: boolean) => void
  disabled?: boolean
  style?: any
  className?: string
  trackColor?: { false?: string; true?: string }
  thumbColor?: string
  ios_backgroundColor?: string
}

export const Switch = (props: SwitchProps) => {
  const { className, style, ...rest } = props
  return <RNSwitch style={[style, className && { /* className handled by NativeWind */ }]} {...rest} />
}