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
  tabLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94a3b8',
  },
})

export default Tabs
