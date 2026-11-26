import { Image as RNImage, ImageProps as RNImageProps, ImageSourcePropType, View, Text } from 'react-native'
import { cn } from '../../../lib/utils'

export const Image = (props: RNImageProps) => {
  const { className, style, source, resizeMode = 'cover', ...rest } = props
  return <RNImage source={source} resizeMode={resizeMode} style={[style, className && { /* className handled by NativeWind */ }]} {...rest} />
}

export const Avatar = ({ source, className, style, size = 40, name, ...props }: { source?: ImageSourcePropType; className?: string; style?: any; size?: number; name?: string; }) => {
  const initials = name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?'
  const hasImage = !!source

  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: '#3b82f6' }, style, className && { /* className handled by NativeWind */ }]}>
      {hasImage ? (
        <RNImage source={source} style={{ width: '100%', height: '100%' }} />
      ) : (
        <View style={{ width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: size * 0.4 }}>{initials}</Text>
        </View>
      )}
    </View>
  )
}