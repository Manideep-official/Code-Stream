import { Text as RNText, TextProps as RNTextProps } from 'react-native'
import { cn } from '../../../lib/utils'

export interface TextProps extends RNTextProps {
  className?: string
}

export const Text = (props: TextProps) => {
  const { className, style, children, ...rest } = props
  return <RNText style={[style, className && { /* className handled by NativeWind */ }]} {...rest}>
    {children}
  </RNText>
}

export const Heading1 = (props: TextProps) => <Text {...props} className={cn('text-4xl font-bold text-white', props.className)} />
export const Heading2 = (props: TextProps) => <Text {...props} className={cn('text-3xl font-bold text-white', props.className)} />
export const Heading3 = (props: TextProps) => <Text {...props} className={cn('text-2xl font-semibold text-white', props.className)} />
export const Body = (props: TextProps) => <Text {...props} className={cn('text-base text-gray-300', props.className)} />
export const Caption = (props: TextProps) => <Text {...props} className={cn('text-sm text-gray-400', props.className)} />
export const Link = (props: TextProps) => <Text {...props} className={cn('text-blue-400 underline', props.className)} />