import { View, Text, TouchableOpacity, TextInput, StyleSheet } from 'react-native'
import { ChevronDown } from 'lucide-react-native'

interface SelectOption {
  label: string
  value: string
}

interface SelectProps {
  value: string
  onChangeText: (text: string) => void
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  className?: string
}

export const Select = ({ value, onChangeText, options, placeholder, disabled = false, className }: SelectProps) => (
  <TouchableOpacity onPress={() => !disabled && onChangeText('')} disabled={disabled} style={styles.container}>
    <TextInput
      style={styles.input}
      value={value || placeholder || ''}
      onChangeText={onChangeText}
      editable={false}
      caretHidden
      placeholder={placeholder}
      placeholderTextColor="#64748b"
      editable={!disabled}
    />
    <ChevronDown color={disabled ? '#64748b' : '#94a3b8'} size={20} />
  </TouchableOpacity>
)

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#475569',
  },
  input: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 16,
  },
})