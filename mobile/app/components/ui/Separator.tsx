import { View, StyleSheet } from 'react-native'

interface SeparatorProps {
  className?: string
  orientation?: 'horizontal' | 'vertical'
}

export const Separator = ({ className, orientation = 'horizontal' }: SeparatorProps) => (
  <View style={[styles.separator, orientation === 'vertical' ? styles.vertical : styles.horizontal, className && { /* className handled by NativeWind */ }]} />
)

const styles = StyleSheet.create({
  separator: {
    backgroundColor: '#334155',
  },
  horizontal: {
    width: '100%',
    height: StyleSheet.hairlineWidth,
  },
  vertical: {
    width: StyleSheet.hairlineWidth,
    height: '100%',
  },
})