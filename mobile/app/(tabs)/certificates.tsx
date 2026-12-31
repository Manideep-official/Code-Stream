import React, { useState } from 'react'
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useQuery } from '@tanstack/react-query'
import { Award, CheckCircle, Download, Search, Share2, X } from 'lucide-react-native'
import { AppBadge, AppButton, AppCard, AppInput, EmptyState } from '../../components/NativeUI'
import { useTheme } from '../../hooks/useTheme'
import { api, normalizeList } from '../../services/api'
import { useAuthStore, useUIStore } from '../../store'
import { APP_CONFIG } from '../../constants/config'
import type { Certificate } from '../../types'

export default function CertificatesScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const { isAuthenticated } = useAuthStore()
  const showToast = useUIStore((s) => s.showToast)

  const [verifyOpen, setVerifyOpen] = useState(false)
  const [verifyId, setVerifyId] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [verifyResult, setVerifyResult] = useState<any>(null)

  const certsQuery = useQuery({
    queryKey: ['mobile', 'certificates'],
    queryFn: () => api.getCertificates(),
    enabled: isAuthenticated,
  })

  const certificates = normalizeList<Certificate>(certsQuery.data)

  const handleShare = async (cert: Certificate) => {
    const url = `${APP_CONFIG.webUrl}/verify/${cert.certificate_id}`
    try {
      await Share.share({
        title: `MadhuTechSkills Certificate: ${cert.course_title}`,
        message: `Verified MadhuTechSkills credential for ${cert.course_title}: ${url}`,
        url,
      })
    } catch {}
  }

  const handleVerify = async () => {
    if (!verifyId.trim()) {
      showToast('Enter a certificate ID', 'error')
      return
    }
    setVerifying(true)
    setVerifyResult(null)
    try {
      const res = await api.verifyCertificate(verifyId.trim())
      const payload = res?.data ?? res
      setVerifyResult(payload)
      if (!payload?.valid) {
        showToast('Certificate not found or revoked', 'error')
      }
    } catch {
      setVerifyResult({ valid: false })
      showToast('Certificate not found', 'error')
    } finally {
      setVerifying(false)
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          isAuthenticated ? (
            <RefreshControl
              refreshing={certsQuery.isRefetching}
              onRefresh={() => {
                void certsQuery.refetch()
              }}
              tintColor={colors.primary}
            />
          ) : undefined
        }
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]}>Certificates</Text>
            <Text style={{ color: colors.textMuted, fontSize: 13.5 }}>
              {isAuthenticated
                ? `${certificates.length} earned credential${certificates.length === 1 ? '' : 's'}`
                : 'Verify any MadhuTechSkills certificate ID'}
            </Text>
          </View>
          <AppButton
            title="Verify"
            variant="outline"
            size="sm"
            icon={<Search size={15} color={colors.text} />}
            onPress={() => setVerifyOpen(true)}
          />
        </View>

        {!isAuthenticated ? (
          <EmptyState
            icon={<Award size={28} color={colors.primary} />}
            title="Sign in to view your certificates"
            subtitle="Complete 100% of any course to unlock verifiable PDF credentials."
            action={<AppButton title="Sign In" onPress={() => router.push('/(auth)/login')} />}
          />
        ) : certificates.length === 0 ? (
          <EmptyState
            icon={<Award size={28} color={colors.textMuted} />}
            title="No certificates yet"
            subtitle="Finish all lessons in a course to automatically earn your certificate."
            action={<AppButton title="Explore Courses" onPress={() => router.push('/(tabs)/catalog')} />}
          />
        ) : (
          certificates.map((cert) => (
            <AppCard key={cert.id} style={styles.certCard}>
              <View style={styles.certHeader}>
                <View style={[styles.iconBox, { backgroundColor: colors.warningSoft }]}>
                  <Award size={24} color={colors.warning} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>
                    {cert.course_title}
                  </Text>
                  <Text style={{ color: colors.primary, fontSize: 12.5, fontWeight: '600', marginTop: 2 }}>
                    {cert.certificate_id}
                  </Text>
                </View>
                <AppBadge label={`${cert.final_score}%`} tone="success" />
              </View>
              <View style={styles.actions}>
                <AppButton
                  title="Download PDF"
                  size="sm"
                  icon={<Download size={15} color={colors.white} />}
                  onPress={() => Linking.openURL(api.getCertificateDownloadUrl(cert.certificate_id))}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title="Share"
                  variant="outline"
                  size="sm"
                  icon={<Share2 size={15} color={colors.text} />}
                  onPress={() => handleShare(cert)}
                  style={{ flex: 1 }}
                />
              </View>
            </AppCard>
          ))
        )}
      </ScrollView>

      {/* Verify Modal */}
      <Modal visible={verifyOpen} animationType="slide" transparent onRequestClose={() => setVerifyOpen(false)}>
        <KeyboardAvoidingView
          style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.modalSheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.modalHeader}>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>Verify Certificate</Text>
              <Pressable onPress={() => setVerifyOpen(false)} hitSlop={12} accessibilityLabel="Close verify dialog">
                <X size={22} color={colors.textMuted} />
              </Pressable>
            </View>

            <AppInput
              label="Certificate ID"
              value={verifyId}
              onChangeText={setVerifyId}
              placeholder="CS-PYT-A1B2C3D4"
              autoCapitalize="characters"
            />
            <AppButton title="Check Authenticity" onPress={handleVerify} loading={verifying} fullWidth />

            {verifyResult?.valid ? (
              <View style={[styles.resultBox, { backgroundColor: colors.successSoft, borderColor: colors.success }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <CheckCircle size={18} color={colors.success} />
                  <Text style={{ color: colors.success, fontWeight: '700' }}>Verified Credential</Text>
                </View>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15, marginTop: 6 }}>
                  {verifyResult.user_name}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 13.5 }}>
                  {verifyResult.course_title} · {verifyResult.final_score}%
                </Text>
              </View>
            ) : verifyResult && !verifyResult.valid ? (
              <Text style={{ color: colors.error, fontWeight: '600', textAlign: 'center' }}>
                Certificate not found or revoked.
              </Text>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, gap: 14, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 26, fontWeight: '800' },
  certCard: { gap: 14 },
  certHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 10 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end' },
  modalSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    padding: 20,
    paddingBottom: 34,
    gap: 14,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  resultBox: { padding: 14, borderRadius: 12, borderWidth: 1 },
})
