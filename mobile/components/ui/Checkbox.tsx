import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { CheckCircle } from 'lucide-react-native'

interface CheckboxProps {
  checked?: boolean
  onChange?: (checked: boolean) => void
  label?: string
  disabled?: boolean
  className?: string
}

export const Checkbox = ({ checked = false, onChange, label, disabled = false, className }: CheckboxProps) => (
  <TouchableOpacity onPress={() => !disabled && onChange?.(!checked)} disabled={disabled} style={styles.container}>
    <View style={[styles.checkbox, checked && styles.checkboxChecked, disabled && styles.checkboxDisabled]}>
      {checked && <CheckCircle color="white" size={16} />}
    </View>
    {label && <Text style={styles.label}>{label}</Text>}
  </TouchableOpacity>
)

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#475569',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1e293b',
  },
  checkboxChecked: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  checkboxDisabled: {
    opacity: 0.5,
  },
  label: {
    fontSize: 14,
    color: '#cbd5e1',
  },
})