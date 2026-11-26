import { View, Text, TouchableOpacity, StyleSheet, Modal as RNModal, ModalProps } from 'react-native'
import { X } from 'lucide-react-native'

interface ModalProps extends Omit<ModalProps, 'visible' | 'onRequestClose'> {
  visible: boolean
  onClose: () => void
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full'
}

export const Modal = ({ visible, onClose, children, size = 'md', ...props }: ModalProps) => {
  if (!visible) return null

  const sizeStyles = {
    sm: styles.sizeSm,
    md: styles.sizeMd,
    lg: styles.sizeLg,
    xl: styles.sizeXl,
    full: styles.sizeFull,
  }

  return (
    <RNModal visible={visible} onRequestClose={onClose} transparent animationType="fade" {...props}>
      <TouchableOpacity onPress={onClose} style={styles.overlay} />
      <View style={[styles.modalWrapper, sizeStyles[size]]}>
        <View style={styles.modalContent}>
          {children}
        </View>
      </View>
    </RNModal>
  )
}

export const ModalHeader = ({ children, style }: { children: React.ReactNode; style?: any }) => (
  <View style={[styles.modalHeader, style]}>{children}</View>
)

export const ModalTitle = ({ children, style }: { children: React.ReactNode; style?: any }) => (
  <Text style={[styles.modalTitle, style]}>{children}</Text>
)

export const ModalDescription = ({ children, style }: { children: React.ReactNode; style?: any }) => (
  <Text style={[styles.modalDescription, style]}>{children}</Text>
)

export const ModalClose = ({ onPress, style }: { onPress: () => void; style?: any }) => (
  <TouchableOpacity onPress={onPress} style={[styles.modalClose, style]}>
    <X color="white" size={24} />
  </TouchableOpacity>
)

import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { X } from 'lucide-react-native'

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalWrapper: {
    width: '100%',
    maxHeight: '90%',
  },
  modalContent: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
    maxHeight: '100%',
  },
  sizeSm: {
    width: '90%',
    maxWidth: 320,
  },
  sizeMd: {
    width: '90%',
    maxWidth: 400,
  },
  sizeLg: {
    width: '90%',
    maxWidth: 500,
  },
  sizeXl: {
    width: '90%',
    maxWidth: 600,
  },
  sizeFull: {
    width: '100%',
    maxWidth: '100%',
    height: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#334155',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#f8fafc',
  },
  modalDescription: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 8,
  },
  modalClose: {
    padding: 8,
  },
})

import { View, Text, StyleSheet } from 'react-native'