import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { useQuery } from '@tanstack/react-query'
import { api, queryKeys } from '../../services/api'
import { Card, Badge, Button, Modal } from '../../components/ui'
import { Trophy, Award, CheckCircle, Download, Share2, Copy, ExternalLink, Search, Calendar } from 'lucide-react-native'
import { formatRelativeTime } from '../../lib/utils'
import React from 'react'

interface Certificate {
  id: number
  certificate_id: string
  course_title: string
  user_name: string
  issued_at: string
  expires_at: string | null
  is_revoked: boolean
  final_score: number
  verification_url: string
}

export default function CertificatesScreen() {
  const router = useRouter()
  const [verifyDialogOpen, setVerifyDialogOpen] = React.useState(false)
  const [verifyId, setVerifyId] = React.useState('')
  const [verifying, setVerifying] = React.useState(false)
  const [verifyResult, setVerifyResult] = React.useState<{ valid: boolean; data?: any } | null>(null)

  const { data: certificatesData, isLoading } = useQuery({
    queryKey: queryKeys.certificates.list,
    queryFn: () => api.getCertificates(),
  })

  const certificates = certificatesData?.data || []

  const handleVerify = async () => {
    if (!verifyId.trim()) return
    setVerifying(true)
    try {
      const response = await api.verifyCertificate(verifyId)
      setVerifyResult({ valid: response.data.valid, data: response.data })
    } catch {
      setVerifyResult({ valid: false })
    } finally {
      setVerifying(false)
    }
  }

  const copyToClipboard = async (text: string) => {
    await require('expo-clipboard').setStringAsync(text)
    require('react-native-toast-message').show({ type: 'success', text1: 'Copied to clipboard!' })
  }

  const shareCertificate = async (cert: Certificate) => {
    const url = `${require('../../constants/config').FRONTEND_URL}/verify/${cert.certificate_id}`
    await require('expo-sharing').shareAsync(url, {
      mimeType: 'text/plain',
      dialogTitle: 'Share Certificate',
      UTI: 'public.plain-text',
    })
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>My Certificates</Text>
          <Text style={styles.headerSubtitle}>{certificates.length} certificate{certificates.length !== 1 ? 's' : ''} earned</Text>
        </View>
        <TouchableOpacity onPress={() => setVerifyDialogOpen(true)} style={styles.verifyButton}>
          <Search color="#3b82f6" size={20} />
          <Text style={styles.verifyButtonText}>Verify</Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          {[...Array(3)].map((_, i) => (
            <View key={i} style={styles.skeletonCard} />
          ))}
        </View>
      ) : certificates.length === 0 ? (
        <View style={styles.emptyState}>
          <Trophy color="#64748b" size={48} />
          <Text style={styles.emptyTitle}>No certificates yet</Text>
          <Text style={styles.emptySubtitle}>Complete courses to earn verified certificates</Text>
          <Button onPress={() => router.push('/catalog')}>Browse Courses</Button>
        </View>
      ) : (
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
          {certificates.map((cert: Certificate) => (
            <CertificateCard key={cert.id} certificate={cert} onShare={shareCertificate} onCopy={copyToClipboard} />
          ))}
        </ScrollView>
      )}

      {/* Verify Dialog */}
      <Modal visible={verifyDialogOpen} onClose={() => setVerifyDialogOpen(false)}>
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Verify Certificate</Text>
            <TouchableOpacity onPress={() => setVerifyDialogOpen(false)}>
              <Text style={styles.modalClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.modalDescription}>Enter a certificate ID to verify its authenticity</Text>
          <View style={styles.modalInputContainer}>
            <Text style={styles.modalInputLabel}>Certificate ID</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="CS-PYT-A1B2C3D4"
              value={verifyId}
              onChangeText={setVerifyId}
              autoCapitalize="characters"
            />
          </View>
          <Button style={styles.modalButton} onPress={handleVerify} disabled={verifying}>
            {verifying ? 'Verifying...' : 'Verify'}
          </Button>
          {verifyResult && (
            <View style={[styles.modalResult, verifyResult.valid ? styles.modalResultSuccess : styles.modalResultError]}>
              {verifyResult.valid ? (
                <>
                  <CheckCircle color="#22c55e" size={24} style={styles.modalResultIcon} />
                  <Text style={styles.modalResultTitle}>Certificate is valid</Text>
                  <Text style={styles.modalResultDetail}>{verifyResult.data?.course_title}</Text>
                  <Text style={styles.modalResultDetail}>Issued to: {verifyResult.data?.user_name}</Text>
                  <Text style={styles.modalResultDetail}>Score: {verifyResult.data?.final_score}%</Text>
                </>
              ) : (
                <>
                  <Text style={styles.modalResultTitle}>Certificate not found or revoked</Text>
                </>
              )}
            </View>
          )}
        </View>
      </Modal>
    </View>
  )
}

function CertificateCard({ certificate, onShare, onCopy }: { certificate: Certificate; onShare: (cert: Certificate) => void; onCopy: (text: string) => Promise<void> }) {
  return (
    <Card style={styles.certificateCard} padding="md">
      <View style={styles.certificateHeader}>
        <View style={styles.certificateIcon}>
          <Trophy color="#f59e0b" size={28} />
        </View>
        <Badge variant={certificate.is_revoked ? 'error' : 'success'} style={styles.certificateBadge}>
          {certificate.is_revoked ? 'Revoked' : 'Valid'}
        </Badge>
      </View>
      <Text style={styles.certificateTitle}>{certificate.course_title}</Text>
      <Text style={styles.certificateDate}>Issued: {formatRelativeTime(certificate.issued_at)}</Text>
      <Text style={styles.certificateScore}>Score: {certificate.final_score}%</Text>
      <Text style={styles.certificateId}>{certificate.certificate_id}</Text>
      <View style={styles.certificateActions}>
        <Button variant="outline" size="sm" style={styles.certificateActionButton} onPress={() => onShare(certificate)}>
          <Share2 color="white" size={16} style={styles.certificateActionIcon} />
          <Text style={styles.certificateActionText}>Share</Text>
        </Button>
        <Button variant="ghost" size="sm" style={styles.certificateActionButton} onPress={() => onCopy(certificate.verification_url)}>
          <Copy color="white" size={16} style={styles.certificateActionIcon} />
          <Text style={styles.certificateActionText}>Copy Link</Text>
        </Button>
        <Button variant="ghost" size="sm" style={styles.certificateActionButton} onPress={() => require('expo-web-browser').openBrowserAsync(certificate.verification_url)}>
          <ExternalLink color="white" size={16} style={styles.certificateActionIcon} />
          <Text style={styles.certificateActionText}>Verify</Text>
        </Button>
      </View>
    </Card>
  )
}

import { Modal as RNModal, Image, TextInput } from 'react-native'

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 20,
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f8fafc',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 4,
  },
  verifyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  verifyButtonText: {
    color: '#3b82f6',
    fontWeight: '600',
    fontSize: 14,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    gap: 12,
  },
  loadingContainer: {
    padding: 20,
    gap: 12,
  },
  skeletonCard: {
    height: 180,
    backgroundColor: '#1e293b',
    borderRadius: 16,
    marginHorizontal: 16,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#f8fafc',
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
  },
  certificateCard: {
    marginLeft: 16,
    marginRight: 16,
  },
  certificateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  certificateIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  certificateBadge: {
    fontSize: 11,
  },
  certificateTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f8fafc',
    marginBottom: 4,
  },
  certificateDate: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 4,
  },
  certificateScore: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 4,
  },
  certificateId: {
    fontSize: 11,
    color: '#64748b',
    fontFamily: 'monospace',
    marginBottom: 16,
  },
  certificateActions: {
    flexDirection: 'row',
    gap: 8,
  },
  certificateActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  certificateActionIcon: {
    // icon
  },
  certificateActionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  modalWrapper: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#f8fafc',
  },
  modalClose: {
    fontSize: 24,
    color: '#94a3b8',
  },
  modalDescription: {
    fontSize: 14,
    color: '#94a3b8',
    marginBottom: 20,
  },
  modalInputContainer: {
    marginBottom: 20,
  },
  modalInputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#cbd5e1',
    marginBottom: 8,
  },
  modalInput: {
    backgroundColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#f8fafc',
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#475569',
  },
  modalButton: {
    marginBottom: 16,
  },
  modalResult: {
    padding: 16,
    borderRadius: 12,
  },
  modalResultSuccess: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  modalResultError: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  modalResultIcon: {
    marginBottom: 8,
    alignSelf: 'center',
  },
  modalResultTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f8fafc',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalResultDetail: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 2,
  },
})