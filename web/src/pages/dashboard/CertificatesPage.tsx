'use client'

import { useState, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../../components/ui/Dialog'
import { AppShell, DashboardLayout } from '../../components/layout'
import { useAuthStore } from '../../store'
import { api, queryKeys } from '../../services/api'
import { useQuery } from '@tanstack/react-query'
import { Trophy, Award, CheckCircle, Share2, Copy, ExternalLink, Search, AlertCircle, Download, Printer } from 'lucide-react'
import { cn } from '../../lib/utils'
import toast from 'react-hot-toast'

interface Certificate {
  id: number
  certificate_id: string
  course_title: string
  course_slug?: string
  user_name: string
  issued_at: string
  expires_at: string | null
  is_revoked: boolean
  final_score: number
  verification_url: string
  download_url?: string
}

export function CertificatesPage({ verifyOnly = false }: { verifyOnly?: boolean }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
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

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard!')
  }

  const shareCertificate = async (cert: Certificate) => {
    const url = `${window.location.origin}/verify/${cert.certificate_id}`
    if (navigator.share) {
      await navigator.share({
        title: `MadhuTechSkills Certificate: ${cert.course_title}`,
        text: `I earned a certificate in ${cert.course_title}!`,
        url,
      })
    } else {
      await copyToClipboard(url)
    }
  }

  if (verifyOnly) {
    return (
      <AppShell>
        <div
          className={cn(
            'flex items-center justify-center',
            isAuthenticated
              ? 'py-8'
              : 'min-h-[75vh] hero-gradient editorial-grid px-4 py-14'
          )}
        >
          <div className="w-full max-w-2xl space-y-6">
            <Card className="p-8 no-print">
              <div className="text-center mb-6">
                <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-teal-100 flex items-center justify-center">
                  <Trophy className="h-8 w-8 text-primary-600" />
                </div>
                <h1 className="font-display text-3xl font-bold text-text-primary mb-2">Verify Certificate</h1>
                <p className="text-sm text-text-muted">Enter a MadhuTechSkills certificate ID to verify authenticity or download the official PDF.</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={verifyId}
                  onChange={(e) => setVerifyId(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && runVerification(verifyId)}
                  placeholder="CS-PYT-A1B2C3D4"
                  className="flex-1 px-4 py-2.5 bg-bg-card border border-border-primary rounded-xl font-mono text-text-primary placeholder:text-text-muted focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 focus:outline-none"
                />
                <Button onClick={() => runVerification(verifyId)} isLoading={verifying}>
                  Verify
                </Button>
              </div>
              {verifyResult && !verifyResult.valid && (
                <div className="mt-4 p-4 rounded-xl bg-error-50 border border-error-500/30">
                  <p className="text-error-600 font-medium flex items-center gap-2 text-sm">
                    <AlertCircle className="h-5 w-5" /> Certificate not found or revoked.
                  </p>
                </div>
              )}
            </Card>

            {verifyResult?.valid && verifyResult.data && (
              <Card className="p-8 sm:p-10 print-certificate border-2 border-navy-900 text-center space-y-5 relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-2 bg-primary-500" />
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-success-100 text-success-700 text-xs font-bold">
                  <CheckCircle className="h-4 w-4" /> VERIFIED MADHUTECHSKILLS CREDENTIAL
                </div>
                <p className="text-sm text-text-muted uppercase tracking-widest font-semibold">Certificate of Completion</p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-text-primary">
                  {verifyResult.data.user_name}
                </h2>
                <p className="text-text-secondary">has successfully completed</p>
                <h3 className="font-display text-2xl font-bold text-primary-600">
                  {verifyResult.data.course_title}
                </h3>
                <div className="flex flex-wrap justify-center gap-6 pt-4 border-t border-border-primary text-sm">
                  <div>
                    <p className="text-xs uppercase text-text-muted">Score</p>
                    <p className="font-mono font-bold text-text-primary">{verifyResult.data.final_score}%</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-text-muted">Issued</p>
                    <p className="font-semibold text-text-primary">{formatDate(verifyResult.data.issued_at)}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase text-text-muted">Certificate ID</p>
                    <p className="font-mono font-bold text-primary-600">{verifyResult.data.certificate_id}</p>
                  </div>
                </div>
                <div className="flex flex-wrap justify-center gap-3 pt-4 no-print">
                  {verifyResult.data.certificate_id && (
                    <Button asChild>
                      <a href={api.getCertificateDownloadUrl(verifyResult.data.certificate_id)} target="_blank" rel="noopener noreferrer">
                        <Download className="h-4 w-4" /> Download Official PDF
                      </a>
                    </Button>
                  )}
                  <Button variant="outline" onClick={() => window.print()}>
                    <Printer className="h-4 w-4" /> Print Certificate
                  </Button>
                </div>
              </Card>
            )}
          </div>
        </div>
      </AppShell>
    )
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-primary-600 font-semibold mb-1">
              Credentials
            </p>
            <h1 className="font-display text-3xl font-bold text-text-primary">My Certificates</h1>
            <p className="text-text-muted">{certificates.length} certificate{certificates.length !== 1 ? 's' : ''} earned</p>
          </div>
          <Button variant="outline" onClick={() => setVerifyDialogOpen(true)}>
            <Search className="h-4 w-4" /> Verify Any ID
          </Button>
        </div>

        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => <Card key={i} className="animate-pulse h-64" />)}
          </div>
        ) : certificates.length === 0 ? (
          <Card className="text-center py-16">
            <Trophy className="h-14 w-14 mx-auto text-text-muted mb-4 opacity-50" />
            <h3 className="font-display text-xl font-bold text-text-primary mb-2">No certificates yet</h3>
            <p className="text-text-muted mb-6">Complete all lessons and quizzes in any track to auto-generate your PDF certificate.</p>
            <Button asChild><Link to="/courses">Browse Courses</Link></Button>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {certificates.map((cert: Certificate) => (
              <Card key={cert.id} className="h-full p-6 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-warning-100 flex items-center justify-center">
                    <Award className="h-6 w-6 text-warning-600" />
                  </div>
                  <Badge variant={cert.is_revoked ? 'error' : 'success'}>{cert.is_revoked ? 'Revoked' : 'Verified'}</Badge>
                </div>
                <h3 className="font-display font-bold text-lg text-text-primary mb-1">{cert.course_title}</h3>
                <p className="text-sm text-text-muted mb-1">Issued: {formatDate(cert.issued_at)}</p>
                <p className="text-sm text-text-secondary mb-3">Final Score: <span className="font-mono font-bold">{cert.final_score}%</span></p>
                <p className="text-xs font-mono text-primary-600 bg-bg-secondary px-2.5 py-1.5 rounded-lg mb-4 truncate">
                  {cert.certificate_id}
                </p>
                <div className="mt-auto flex flex-wrap gap-2">
                  <Button size="sm" className="flex-1" asChild>
                    <a href={api.getCertificateDownloadUrl(cert.certificate_id)} target="_blank" rel="noopener noreferrer">
                      <Download className="h-4 w-4" /> PDF
                    </a>
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => shareCertificate(cert)}>
                    <Share2 className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => copyToClipboard(`${window.location.origin}/verify/${cert.certificate_id}`)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to={`/verify/${cert.certificate_id}`}>
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={verifyDialogOpen} onOpenChange={setVerifyDialogOpen}>
          <DialogContent>
            <DialogHeader className="-mx-6 -mt-6 mb-4">
              <DialogTitle>Verify Certificate</DialogTitle>
              <DialogDescription>Enter a certificate ID to verify its authenticity</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <input
                type="text"
                value={verifyId}
                onChange={(e) => setVerifyId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && runVerification(verifyId)}
                placeholder="CS-PYT-A1B2C3D4"
                className="w-full px-4 py-2.5 bg-bg-secondary border border-border-primary rounded-xl font-mono text-text-primary placeholder:text-text-muted focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
              />
              <Button className="w-full" onClick={() => runVerification(verifyId)} isLoading={verifying}>
                Verify
              </Button>
              {verifyResult && (
                <div className={cn('p-4 rounded-xl', verifyResult.valid ? 'bg-success-500/10 border border-success-500/30' : 'bg-error-500/10 border border-error-500/30')}>
                  {verifyResult.valid ? (
                    <div className="space-y-1.5 text-sm">
                      <p className="font-bold text-success-600 flex items-center gap-2">
                        <CheckCircle className="h-5 w-5" /> Certificate is valid
                      </p>
                      <p className="text-text-primary font-semibold">{verifyResult.data?.course_title}</p>
                      <p className="text-text-secondary">Issued to: {verifyResult.data?.user_name}</p>
                      <p className="text-text-secondary">Score: {verifyResult.data?.final_score}%</p>
                    </div>
                  ) : (
                    <p className="text-error-500 flex items-center gap-2 text-sm">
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

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}
