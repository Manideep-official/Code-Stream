import React, { useEffect, useState } from 'react'
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  LogOut,
  User,
} from 'lucide-react-native'
import { AppButton, AppCard } from '../../components/NativeUI'
import { useTheme } from '../../hooks/useTheme'
import { api } from '../../services/api'
import { useAuthStore, useUIStore } from '../../store'
import { APP_CONFIG } from '../../constants/config'

const REASON_OPTIONS = [
  { value: 'too_expensive', label: 'Pricing is too high' },
  { value: 'not_using', label: "I'm not using the platform enough" },
  { value: 'missing_content', label: "Courses I need aren't available" },
  { value: 'technical_issues', label: 'Technical or streaming issues' },
  { value: 'switching_platform', label: 'Switching to another platform' },
  { value: 'privacy_concerns', label: 'Privacy or data concerns' },
  { value: 'other', label: 'Other reason' },
]

const EXPERIENCE_OPTIONS = [
  { value: 'very_satisfied', label: 'Very satisfied' },
  { value: 'satisfied', label: 'Satisfied' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'dissatisfied', label: 'Dissatisfied' },
  { value: 'very_dissatisfied', label: 'Very dissatisfied' },
]

const RETURN_OPTIONS = [
  { value: 'yes', label: 'Yes, likely' },
  { value: 'maybe', label: 'Maybe in the future' },
  { value: 'no', label: 'No' },
]

interface Option {
  value: string
  label: string
}

function DropdownField({
  label,
  value,
  placeholder,
  options,
  onSelect,
}: {
  label: string
  value: string
  placeholder: string
  options: Option[]
  onSelect: (value: string) => void
}) {
  const { colors } = useTheme()
  const [open, setOpen] = useState(false)
  const selectedLabel = options.find((o) => o.value === value)?.label

  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <Pressable
        onPress={() => setOpen(true)}
        style={[
          styles.selectTrigger,
          { backgroundColor: colors.bgSecondary, borderColor: colors.border },
        ]}
      >
        <Text
          style={{
            color: selectedLabel ? colors.text : colors.textMuted,
            fontSize: 14,
            flex: 1,
          }}
          numberOfLines={1}
        >
          {selectedLabel || placeholder}
        </Text>
        <ChevronDown size={18} color={colors.textMuted} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800', marginBottom: 8 }}>
              {label}
            </Text>
            {options.map((opt) => {
              const active = opt.value === value
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    onSelect(opt.value)
                    setOpen(false)
                  }}
                  style={[
                    styles.optionRow,
                    { borderBottomColor: colors.border },
                    active && { backgroundColor: colors.primarySoft },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? colors.primaryDark : colors.text,
                      fontWeight: active ? '700' : '500',
                      fontSize: 14.5,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              )
            })}
          </View>
        </Pressable>
      </Modal>
    </View>
  )
}

export default function SettingsScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const { user, isAuthenticated, logout } = useAuthStore()
  const showToast = useUIStore((s) => s.showToast)

  const [showSurvey, setShowSurvey] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [existingRequest, setExistingRequest] = useState<any>(null)
  const [reason, setReason] = useState('')
  const [experienceRating, setExperienceRating] = useState('neutral')
  const [wouldReturn, setWouldReturn] = useState('maybe')
  const [feedback, setFeedback] = useState('')

  useEffect(() => {
    if (!isAuthenticated) {
      setExistingRequest(null)
      return
    }
    let active = true
    api
      .getDeletionRequest()
      .then((res) => {
        if (active && res?.data) setExistingRequest(res.data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [isAuthenticated])

  const handleSubmitDeletion = async () => {
    if (!reason) {
      showToast('Please select a reason first.', 'error')
      return
    }
    setSubmitting(true)
    try {
      const res = await api.submitDeletionRequest({
        reason,
        experience_rating: experienceRating,
        would_return: wouldReturn,
        additional_feedback: feedback.trim(),
      })
      if (res?.data) setExistingRequest(res.data)
      setShowSurvey(false)
      setReason('')
      setFeedback('')
      showToast('Request submitted. Our auditing team will contact you.', 'success')
    } catch (err) {
      showToast(api.extractError(err, 'Could not submit deletion request.'), 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout()
          router.replace('/(auth)/login')
        },
      },
    ])
  }

  const isPending = existingRequest?.status === 'pending'

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={[styles.title, { color: colors.text }]}>Settings</Text>

          {/* Profile */}
          <AppCard style={{ gap: 12 }}>
            <View style={styles.row}>
              <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                <User size={22} color={colors.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>
                  {isAuthenticated ? user?.full_name || user?.first_name || 'Learner' : 'Guest'}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 13 }} numberOfLines={1}>
                  {isAuthenticated ? user?.email : 'Sign in to sync progress across devices'}
                </Text>
              </View>
            </View>
            {isAuthenticated && user?.phone ? (
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>Mobile: {user.phone}</Text>
            ) : null}
            {!isAuthenticated ? (
              <AppButton title="Sign In / Create Account" onPress={() => router.push('/(auth)/login')} fullWidth />
            ) : null}
          </AppCard>

          {/* Support & Legal */}
          <AppCard style={{ gap: 6 }}>
            <Text style={[styles.cardTitle, { color: colors.text, marginBottom: 4 }]}>Support & Legal</Text>
            {[
              { label: 'Help Center', path: '/help' },
              { label: 'Contact Support', path: '/contact' },
              { label: 'Privacy Policy', path: '/privacy' },
              { label: 'Terms of Service', path: '/terms' },
            ].map((item, idx, arr) => (
              <Pressable
                key={item.path}
                onPress={() => Linking.openURL(`${APP_CONFIG.webUrl}${item.path}`)}
                style={[
                  styles.linkRow,
                  (isAuthenticated || idx < arr.length - 1) && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '500' }}>{item.label}</Text>
                <ExternalLink size={16} color={colors.textMuted} />
              </Pressable>
            ))}

            {isAuthenticated ? (
              isPending ? (
                <View style={[styles.linkRow, { gap: 10 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '500' }}>Delete Account</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
                      Pending review by our auditing team ({existingRequest.reason_display})
                    </Text>
                  </View>
                  <Clock size={16} color={colors.textMuted} />
                </View>
              ) : !showSurvey ? (
                <Pressable onPress={() => setShowSurvey(true)} style={styles.linkRow}>
                  <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '500' }}>Delete Account</Text>
                  <ChevronRight size={16} color={colors.textMuted} />
                </Pressable>
              ) : (
                <View style={{ gap: 12, paddingTop: 10 }}>
                  <View style={{ gap: 2 }}>
                    <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '700' }}>
                      Delete Account Request
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: 12.5, lineHeight: 18 }}>
                      Complete this brief survey. Our auditing team will contact you before any removal.
                    </Text>
                  </View>
                  <DropdownField
                    label="Why do you want to delete your account?"
                    value={reason}
                    placeholder="Select a reason..."
                    options={REASON_OPTIONS}
                    onSelect={setReason}
                  />
                  <DropdownField
                    label="How was your overall experience?"
                    value={experienceRating}
                    placeholder="Select rating..."
                    options={EXPERIENCE_OPTIONS}
                    onSelect={setExperienceRating}
                  />
                  <DropdownField
                    label="Would you consider returning?"
                    value={wouldReturn}
                    placeholder="Select an option..."
                    options={RETURN_OPTIONS}
                    onSelect={setWouldReturn}
                  />
                  <View style={{ gap: 6 }}>
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>
                      Additional comments (optional)
                    </Text>
                    <TextInput
                      value={feedback}
                      onChangeText={setFeedback}
                      placeholder="Share anything that could help our team..."
                      placeholderTextColor={colors.textMuted}
                      multiline
                      numberOfLines={3}
                      maxLength={1000}
                      style={[
                        styles.textarea,
                        { color: colors.text, backgroundColor: colors.bgSecondary, borderColor: colors.border },
                      ]}
                    />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <AppButton
                      title="Submit Request"
                      loading={submitting}
                      onPress={handleSubmitDeletion}
                      style={{ flex: 1 }}
                    />
                    <AppButton
                      title="Cancel"
                      variant="outline"
                      disabled={submitting}
                      onPress={() => setShowSurvey(false)}
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              )
            ) : null}
          </AppCard>

          {isAuthenticated ? (
            <AppButton
              title="Sign Out"
              variant="outline"
              icon={<LogOut size={17} color={colors.error} />}
              onPress={handleLogout}
              fullWidth
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  linkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 11 },
  selectTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  textarea: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 82,
    textAlignVertical: 'top',
  },
  pendingBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 28, 46, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalSheet: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    maxHeight: '80%',
  },
  optionRow: {
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
})
