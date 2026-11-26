import { ScrollView as RNScrollView } from 'react-native'

export interface ScrollViewProps {
  children?: React.ReactNode
  style?: any
  className?: string
  contentContainerStyle?: any
  horizontal?: boolean
  showsHorizontalScrollIndicator?: boolean
  showsVerticalScrollIndicator?: boolean
  scrollEventThrottle?: number
  onScroll?: (event: any) => void
  refreshControl?: React.ReactElement<any>
  refreshing?: boolean
  onRefresh?: () => void
  contentInset?: { top?: number; bottom?: number; left?: number; right?: number }
  scrollIndicatorInsets?: { top?: number; bottom?: number; left?: number; right?: number }
  stickyHeaderIndices?: number[]
  removeClippedSubviews?: boolean
  nestedScrollEnabled?: boolean
}

export const ScrollView = (props: ScrollViewProps) => {
  const { className, style, children, ...rest } = props
  return <RNScrollView style={[style, className && { /* className handled by NativeWind */ }]} {...rest}>
    {children}
  </RNScrollView>
}