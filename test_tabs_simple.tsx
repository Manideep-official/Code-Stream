import React from 'react'
import { View, TouchableOpacity, Text, StyleSheet, Animated } from 'react-native'

interface TabItem {
  label: string
  icon?: any
  value: string
}

interface TabsProps {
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
            style={[styles.tab, value === item.value && styles.tabActive]}
          >
            <Animated.Text style={styles.tabLabel}>
              {item.label}
            </Animated.Text>
          </TouchableOpacity>
        )}
      />
      <Animated.View
        style={[
          { position: 'absolute', bottom: 4, height: 4, width: 60, backgroundColor: '#3b82f6', borderRadius: 2 },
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
})

export default Tabs
