'use client'

import { useState, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../../components/ui/Dialog'
import { DashboardLayout, MainLayout } from '../../components/layout'
import { api, queryKeys } from '../../services/api'
import { useQuery } from '@tanstack/react-query'
import { Trophy, Award, CheckCircle, Download, Share2, Copy, ExternalLink, Calendar, Search, AlertCircle } from 'lucide-react'
import { cn } from '../../lib/utils'
import toast from 'react-hot-toast'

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

export function CertificatesPage({ verifyOnly = false }: { verifyOnly?: boolean }) {
  const { certificateId: paramCertId } = useParams<{ certificateId?: string }>()
  const [verifyDialogOpen, setVerifyDialogOpen] = useState(!!paramCertId)
  const [verifyId, setVerifyId] = useState(paramCertId || '')
  const [verifying, setVerifying] = useState(false)
  const [verifyResult, setVerifyResult] = useState<{ valid: boolean; data?: any } | null>(null)

  const { data: certificatesData, isLoading } = useQuery({
    queryKey: queryKeys.certificates.list,
    queryFn: () => api.getCertificates(),
    enabled: !verifyOnly,
  })

  const certificates = certificatesData?.data || certificatesData?.results || (Array.isArray(certificatesData) ? certificatesData : [])

  const runVerification = async (idToCheck: string) => {
    if (!idToCheck.trim()) return
    setVerifying(true)
    try {
      const response = await api.verifyCertificate(idToCheck.trim())
      setVerifyResult({ valid: response.data.valid, data: response.data })
    } catch {
      setVerifyResult({ valid: false })
    } finally {
      setVerifying(false)
    }
  }

  useEffect(() => {
    if (paramCertId) {
      setVerifyId(paramCertId)
      setVerifyDialogOpen(true)
      runVerification(paramCertId)
    }
  }, [paramCertId])

  const handleVerify = async () => {
    await runVerification(verifyId)
  }

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard!')
  }

  const shareCertificate = async (cert: Certificate) => {
    const url = `${window.location.origin}/verify/${cert.certificate_id}`
    if (navigator.share) {
      await navigator.share({
        title: `CodeStream Certificate: ${cert.course_title}`,
        text: `I earned a certificate in ${cert.course_title}!`,
        url,
      })
    } else {
      await copyToClipboard(url)
    }
  }

  if (verifyOnly) {
    return (
      <MainLayout>
        <div className="min-h-[75vh] flex items-center justify-center bg-bg-secondary px-4 py-12">
          <Card className="w-full max-w-md p-8">
            <div className="text-center mb-6">
              <Trophy className="h-14 w-14 mx-auto text-primary-600 mb-3" />
              <h1 className="text-2xl font-extrabold text-navy-900 mb-2">Verify Certificate</h1>
              <p className="text-sm text-text-muted">Enter a CodeStream certificate ID to verify its authenticity</p>
            </div>
            <div className="space-y-4">
              <input
                type="text"
                value={verifyId}
                onChange={(e) => setVerifyId(e.target.value)}
                placeholder="CS-PYT-A1B2C3D4"
                className="w-full px-4 py-2.5 bg-white border border-border-primary rounded-lg text-navy-900 placeholder:text-text-muted focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 focus:outline-none"
              />
              <Button className="w-full" onClick={handleVerify} isLoading={verifying}>
                Verify Certificate
              </Button>
              {verifyResult && (
                <div className={cn('p-4 rounded-xl border', verifyResult.valid ? 'bg-success-50 border-success-500/30' : 'bg-error-50 border-error-500/30')}>
                  {verifyResult.valid ? (
                    <div className="space-y-1.5 text-sm">
                      <p className="font-bold text-success-700 flex items-center gap-2">
                        <CheckCircle className="h-5 w-5" /> Certificate is valid
                      </p>
                      <p className="text-navy-900 font-semibold">{verifyResult.data?.course_title}</p>
                      <p className="text-text-secondary">Issued to: {verifyResult.data?.user_name}</p>
                      <p className="text-text-secondary">Score: {verifyResult.data?.final_score}%</p>
                    </div>
                  ) : (
                    <p className="text-error-600 font-medium flex items-center gap-2 text-sm">
                      <AlertCircle className="h-5 w-5" /> Certificate not found or revoked
                    </p>
                  )}
                </div>
              )}
            </div>
          </Card>
        </div>
      </MainLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-text-primary">My Certificates</h1>
            <p className="text-text-secondary">{certificates.length} certificate{certificates.length !== 1 ? 's' : ''} earned</p>
          </div>
          <Button variant="outline" onClick={() => setVerifyDialogOpen(true)}>
            <Search className="h-4 w-4 mr-2" /> Verify Certificate
          </Button>
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <Card key={i} className="animate-pulse h-64" />
            ))}
          </div>
        ) : certificates.length === 0 ? (
          <Card className="text-center py-16">
            <Trophy className="h-16 w-16 mx-auto text-text-muted mb-4" />
            <h3 className="text-xl font-semibold text-text-primary mb-2">No certificates yet</h3>
            <p className="text-text-secondary mb-6">Complete courses to earn verified certificates</p>
            <Button asChild><Link to="/courses">Browse Courses</Link></Button>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {certificates.map((cert: Certificate) => (
              <CertificateCard key={cert.id} certificate={cert} onShare={shareCertificate} onCopy={copyToClipboard} />
            ))}
          </div>
        )}

        <Dialog open={verifyDialogOpen} onOpenChange={setVerifyDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Verify Certificate</DialogTitle>
              <DialogDescription>Enter a certificate ID to verify its authenticity</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-1">Certificate ID</label>
                <input
                  type="text"
                  value={verifyId}
                  onChange={(e) => setVerifyId(e.target.value)}
                  placeholder="CS-PYT-A1B2C3D4"
                  className="w-full px-4 py-2.5 bg-bg-secondary border border-border-primary rounded-lg text-text-primary placeholder:text-text-muted focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
                />
              </div>
              <Button className="w-full" onClick={handleVerify} isLoading={verifying}>
                Verify
              </Button>
              {verifyResult && (
                <div className={cn('p-4 rounded-lg', verifyResult.valid ? 'bg-success-500/10 border border-success-500/30' : 'bg-error-500/10 border border-error-500/30')}>
                  {verifyResult.valid ? (
                    <div className="space-y-2">
                      <p className="font-medium text-success-500 flex items-center gap-2">
                        <CheckCircle className="h-5 w-5" /> Certificate is valid
                      </p>
                      <p className="text-sm text-text-secondary">{verifyResult.data?.course_title}</p>
                      <p className="text-sm text-text-secondary">Issued to: {verifyResult.data?.user_name}</p>
                      <p className="text-sm text-text-secondary">Score: {verifyResult.data?.final_score}%</p>
                    </div>
                  ) : (
                    <p className="text-error-500 flex items-center gap-2">
                      <AlertCircle className="h-5 w-5" /> Certificate not found or revoked
                    </p>
                  )}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  )
}

function CertificateCard({ certificate, onShare, onCopy }: { certificate: Certificate; onShare: (cert: Certificate) => void; onCopy: (text: string) => Promise<void> }) {
  return (
    <Card className="h-full p-6 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <Award className="h-10 w-10 text-warning-500" />
        <Badge variant={certificate.is_revoked ? 'error' : 'success'}>{certificate.is_revoked ? 'Revoked' : 'Valid'}</Badge>
      </div>
      <h3 className="font-semibold text-text-primary mb-1">{certificate.course_title}</h3>
      <p className="text-sm text-text-muted mb-2">Issued: {formatDate(certificate.issued_at)}</p>
      <p className="text-sm text-text-muted mb-4">Score: {certificate.final_score}%</p>
      <p className="text-xs text-text-muted mb-4 font-mono">{certificate.certificate_id}</p>
      <div className="mt-auto flex gap-2">
        <Button variant="outline" size="sm" className="flex-1" onClick={() => onShare(certificate)}>
          <Share2 className="h-4 w-4 mr-1" /> Share
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onCopy(certificate.verification_url)}>
          <Copy className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <a href={certificate.verification_url} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-4 w-4" />
          </a>
        </Button>
      </div>
    </Card>
  )
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}