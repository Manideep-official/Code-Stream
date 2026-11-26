import { FlatList as RNFlatList, FlatListProps, ListRenderItem, SectionList as RNSectionList, SectionListProps, SectionListRenderItem } from 'react-native'
import React from 'react'

export interface FlatListComponent {
  <T>({
    className,
    style,
    data,
    renderItem,
    keyExtractor,
    ...props
  }: FlatListProps<T> & { className?: string }): React.JSX.Element
}

export const FlatList: FlatListComponent = (props) => {
  const { className, style, data, renderItem, keyExtractor, ...rest } = props
  return (
    <RNFlatList
      data={data}
      renderItem={renderItem as ListRenderItem<any>}
      keyExtractor={keyExtractor}
      style={[style, className && { /* className handled by NativeWind */ }]}
      {...rest}
    />
  )
}

export interface SectionListComponent {
  <T>({
    className,
    style,
    sections,
    renderItem,
    keyExtractor,
    ...props
  }: SectionListProps<T> & { className?: string }): React.JSX.Element
}

export const SectionList: SectionListComponent = (props) => {
  const { className, style, sections, renderItem, keyExtractor, ...rest } = props
  return (
    <RNSectionList
      sections={sections}
      renderItem={renderItem as SectionListRenderItem<any, any>}
      keyExtractor={keyExtractor}
      style={[style, className && { /* className handled by NativeWind */ }]}
      {...rest}
    />
  )
}