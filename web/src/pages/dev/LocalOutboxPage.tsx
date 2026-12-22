'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { MainLayout } from '../../components/layout'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { api } from '../../services/api'
import { Mail, Trash2, RefreshCw, ExternalLink, Copy } from 'lucide-react'
import toast from 'react-hot-toast'

export function LocalOutboxPage() {
  const queryClient = useQueryClient()
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['dev', 'outbox'],
    queryFn: () => api.getDevOutbox(),
  })

  const emails = data?.data || []

  const handleClear = async () => {
    try {
      await api.clearDevOutbox()
      queryClient.invalidateQueries({ queryKey: ['dev', 'outbox'] })
      toast.success('Local email outbox cleared')
    } catch {
      toast.error('Failed to clear outbox')
    }
  }

  const copyToken = async (token: string) => {
    await navigator.clipboard.writeText(token)
    toast.success('Token copied!')
  }

  return (
    <MainLayout>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10 max-w-5xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border-primary pb-5">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-primary-600 dark:text-teal-300 font-semibold mb-1">
              Local Development Utility
            </p>
            <h1 className="font-display text-3xl font-bold text-text-primary">Local Email Outbox</h1>
            <p className="text-text-muted mt-1">
              Every verification link, password reset token, certificate email, and billing notice is captured here — zero SMTP required.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => refetch()} isLoading={isFetching}>
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            <Button variant="ghost" size="sm" className="text-error-500" onClick={handleClear}>
              <Trash2 className="h-4 w-4" /> Clear
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="h-28 animate-pulse" />
            ))}
          </div>
        ) : emails.length === 0 ? (
          <Card className="p-14 text-center">
            <Mail className="h-14 w-14 mx-auto text-text-muted mb-3 opacity-50" />
            <h2 className="font-display text-xl font-bold text-text-primary mb-1">Outbox is empty</h2>
            <p className="text-sm text-text-muted">
              Register a new account, request a password reset, or earn a certificate to see captured emails appear here instantly.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {emails.map((email: any) => (
              <Card key={email.id} className="p-6 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="primary" size="sm" className="capitalize">
                        {String(email.category || 'email').replace(/_/g, ' ')}
                      </Badge>
                      <span className="text-xs font-mono text-text-muted">
                        To: {email.recipient}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-text-primary">{email.subject}</h3>
                  </div>
                  <span className="text-xs text-text-muted">
                    {new Date(email.created_at).toLocaleString()}
                  </span>
                </div>
                <pre className="p-4 rounded-xl bg-bg-secondary border border-border-primary text-xs font-mono whitespace-pre-wrap text-text-secondary">
                  {email.message}
                </pre>
                {(email.metadata?.url || email.metadata?.token) && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {email.metadata?.url && (
                      <Button size="sm" asChild>
                        <a href={email.metadata.url}>
                          <ExternalLink className="h-3.5 w-3.5" /> Open Link
                        </a>
                      </Button>
                    )}
                    {email.metadata?.token && (
                      <Button size="sm" variant="outline" onClick={() => copyToken(email.metadata.token)}>
                        <Copy className="h-3.5 w-3.5" /> Copy Token
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </MainLayout>
  )
}
