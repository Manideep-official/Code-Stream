import React from 'react'
import { View, TouchableOpacity, Text, StyleSheet, Animated, FlatList } from 'react-native'
import { cn } from '../../../lib/utils'

export interface TabItem {
  label: string
  icon?: React.ComponentType<{ color?: string; size?: number }> | React.ReactNode
  value: string
}

export interface TabsProps {
  tabs: TabItem[]
  value: string
  onChange: (value: string) => void
  className?: string
}

const Tabs = ({ tabs, value, onChange, className }: TabsProps) => {
  const scrollX = React.useRef(new Animated.Value(0)).current

  return (
    <View style={styles.container}>
      <Animated.FlatList
        data={tabs}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.value}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => onChange(item.value)}
            style={[
              styles.tab,
              value === item.value && styles.tabActive,
            ]}
          >
            {item.icon && (React.isValidElement(item.icon)
              ? React.cloneElement(item.icon as React.ReactElement<any>, { color: value === item.value ? '#3b82f6' : '#94a3b8', size: 20 })
              : typeof item.icon === 'function' ? (
                  React.createElement(item.icon as React.ComponentType<{ color?: string; size?: number }>, { color: value === item.value ? '#3b82f6' : '#94a3b8', size: 20 })
                ) : (
                  <View>{item.icon}</View>
                ))}
            <Animated.Text
              style={[
                styles.tabLabel,
                value === item.value && styles.tabLabelActive,
              ]}
            >
              {item.label}
            </Animated.Text>
          </TouchableOpacity>
        )}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: true }
        )}
      />
      <Animated.View
        style={[
          styles.indicator,
          {
            transform: [
              {
                translateX: scrollX.interpolate({
                  inputRange: tabs.map((_, i) => i * 80),
                  outputRange: tabs.map((_, i) => i * 80),
                }),
              },
            ],
          },
        ]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 4,
    overflow: 'hidden',
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  tabActive: {
    backgroundColor: '#3b82f6',
  },
  tabIcon: {
    // icon
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94a3b8',
  },
  tabLabelActive: {
    color: 'white',
  },
  indicator: {
    position: 'absolute',
    bottom: 4,
    height: 4,
    width: 60,
    backgroundColor: '#3b82f6',
    borderRadius: 2,
  },
})

export default Tabs