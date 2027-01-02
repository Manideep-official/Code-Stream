import { useState, useEffect, useCallback } from 'react'
import { AuthGate } from './components/AuthGate'
import { KpiGrid } from './components/KpiGrid'
import { AnalyticsCharts } from './components/AnalyticsCharts'
import { MembersTab } from './components/MembersTab'
import { CoursesTab } from './components/CoursesTab'
import { SubscriptionsTab } from './components/SubscriptionsTab'
import { DeletionRequestsTab } from './components/DeletionRequestsTab'
import { DeletedAccountsTab } from './components/DeletedAccountsTab'
import { adminApi } from './services/api'
import type { AnalyticsOverview, DeletionRequestsPayload, MemberFilterStatus, MembersPage } from './types'

type ActiveTab = 'members' | 'courses' | 'subscriptions' | 'deletion-requests' | 'deleted-accounts'

interface ToastMessage {
  text: string
  kind: 'success' | 'error' | 'info'
}

export function App() {
  const [checkingSession, setCheckingSession] = useState(true)
  const [adminEmail, setAdminEmail] = useState<string | null>(null)
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null)
  const [members, setMembers] = useState<MembersPage | null>(null)
  const [membersLoading, setMembersLoading] = useState(false)
  const [deletions, setDeletions] = useState<DeletionRequestsPayload | null>(null)
  const [deletionsLoading, setDeletionsLoading] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<ActiveTab>('members')
  const [statusFilter, setStatusFilter] = useState<MemberFilterStatus>('all')
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const showToast = useCallback((text: string, kind: 'success' | 'error' | 'info' = 'success') => {
    setToast({ text, kind })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const loadOverview = useCallback(async () => {
    setError('')
    const res = await adminApi.getOverview()
    if (res.status === 401 || res.status === 403) {
      setAdminEmail(null)
      return
    }
    if (!res.ok || !res.data) {
      setError(res.message || 'Failed to load analytics overview.')
      return
    }
    setOverview(res.data)
  }, [])

  const loadMembers = useCallback(async () => {
    setMembersLoading(true)
    try {
      const res = await adminApi.getMembers({
        status: statusFilter,
        search: debouncedSearch,
        page,
      })
      if (res.status === 401 || res.status === 403) {
        setAdminEmail(null)
        return
      }
      if (res.ok && res.data) {
        setMembers(res.data)
      }
    } finally {
      setMembersLoading(false)
    }
  }, [statusFilter, debouncedSearch, page])

  const loadDeletions = useCallback(async () => {
    setDeletionsLoading(true)
    try {
      const res = await adminApi.getDeletionRequests()
      if (res.status === 401 || res.status === 403) {
        setAdminEmail(null)
        return
      }
      if (res.ok && res.data) {
        setDeletions(res.data)
      }
    } finally {
      setDeletionsLoading(false)
    }
  }, [])

  useEffect(() => {
    adminApi
      .checkStatus()
      .then((res) => {
        if (res.ok && res.data?.email) {
          setAdminEmail(res.data.email)
        }
      })
      .finally(() => setCheckingSession(false))
  }, [])

  useEffect(() => {
    if (adminEmail) {
      void loadOverview()
      void loadDeletions()
    }
  }, [adminEmail, loadOverview, loadDeletions])

  useEffect(() => {
    if (adminEmail) {
      void loadMembers()
    }
  }, [adminEmail, loadMembers])

  const handleLogout = async () => {
    await adminApi.logout()
    setAdminEmail(null)
    setOverview(null)
    setMembers(null)
    showToast('Signed out and session revoked.', 'info')
  }

  const handleRefresh = async () => {
    await Promise.all([loadOverview(), loadMembers(), loadDeletions()])
    showToast('Analytics refreshed.', 'success')
  }

  const handleApproveDeletion = async (id: number, notes: string) => {
    const res = await adminApi.approveDeletionRequest(id, notes)
    if (res.status === 401 || res.status === 403) {
      setAdminEmail(null)
      return
    }
    if (res.ok) {
      showToast('Account removed from active users and sign-in.', 'success')
      await Promise.all([loadOverview(), loadMembers(), loadDeletions()])
    } else {
      showToast(res.message || 'Could not approve deletion request.', 'error')
    }
  }

  const handleRejectDeletion = async (id: number, notes: string) => {
    const res = await adminApi.rejectDeletionRequest(id, notes)
    if (res.status === 401 || res.status === 403) {
      setAdminEmail(null)
      return
    }
    if (res.ok) {
      showToast('Deletion request rejected; account remains active.', 'info')
      await Promise.all([loadOverview(), loadDeletions()])
    } else {
      showToast(res.message || 'Could not reject deletion request.', 'error')
    }
  }

  const handleExportExcel = async () => {
    setExporting(true)
    try {
      const result = await adminApi.downloadExcel(statusFilter, debouncedSearch)
      if (result.unauthorized) {
        setAdminEmail(null)
        showToast('Session expired. Please verify 2FA again.', 'error')
      } else if (result.ok) {
        showToast('Excel report (.xlsx) downloaded!', 'success')
      } else {
        showToast('Failed to generate Excel report.', 'error')
      }
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <div className="mts-accent-bar" />

      {checkingSession ? (
        <div className="d-flex align-items-center justify-content-center" style={{ minHeight: '90vh' }}>
          <div className="spinner-border text-primary" role="status" aria-label="Loading session" />
        </div>
      ) : !adminEmail ? (
        <AuthGate
          onAuthenticated={(email) => setAdminEmail(email)}
          onToast={showToast}
        />
      ) : (
        <div>
          <nav className="navbar navbar-expand-md bg-white border-bottom sticky-top shadow-sm">
            <div className="container-xl">
              <span className="navbar-brand d-flex align-items-center gap-2 mb-0">
                <span className="brand-wordmark fs-5">
                  <span className="b-blue">Madhu</span>
                  <span className="b-orange">Tech</span>
                  <span className="b-blue">Skill</span>
                </span>
                <span
                  className="badge rounded-pill bg-success-subtle text-success-emphasis border border-success-subtle fw-semibold"
                  style={{ fontSize: '0.68rem' }}
                >
                  Owner Analytics
                </span>
              </span>
              <div className="d-flex align-items-center gap-2 ms-auto flex-wrap">
                <span className="badge bg-light text-secondary border fw-normal px-3 py-2 d-none d-sm-inline-block">
                  {adminEmail}
                </span>
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => void handleRefresh()}>
                  <i className="bi bi-arrow-clockwise me-1" />
                  Refresh
                </button>
                <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => void handleLogout()}>
                  <i className="bi bi-box-arrow-right me-1" />
                  Sign Out
                </button>
              </div>
            </div>
          </nav>

          <div className="container-xl py-4">
            <div className="d-flex justify-content-between align-items-end flex-wrap gap-2 mb-4">
              <div>
                <h1 className="h4 fw-bold mb-1">Platform Analytics</h1>
                <p className="text-secondary small mb-0">
                  {overview
                    ? `Last updated: ${new Date(overview.generated_at).toLocaleString('en-IN')}`
                    : 'Loading latest data...'}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-success btn-sm"
                disabled={exporting}
                onClick={() => void handleExportExcel()}
              >
                {exporting ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <i className="bi bi-file-earmark-excel-fill me-1" />
                    Export Excel (.xlsx)
                  </>
                )}
              </button>
            </div>

            {error && (
              <div className="alert alert-danger mb-4" role="alert">
                {error}
              </div>
            )}

            {overview && (
              <>
                <KpiGrid data={overview} />
                <AnalyticsCharts data={overview} />

                <div className="card panel-card bg-white">
                  <div className="card-header bg-white border-bottom px-4 pt-3 pb-0">
                    <ul className="nav nav-tabs border-0 gap-1" role="tablist">
                      <li className="nav-item" role="presentation">
                        <button
                          type="button"
                          role="tab"
                          className={`nav-link fw-semibold ${activeTab === 'members' ? 'active' : ''}`}
                          onClick={() => setActiveTab('members')}
                        >
                          <i className="bi bi-people me-1" />
                          Students &amp; Members
                        </button>
                      </li>
                      <li className="nav-item" role="presentation">
                        <button
                          type="button"
                          role="tab"
                          className={`nav-link fw-semibold ${activeTab === 'courses' ? 'active' : ''}`}
                          onClick={() => setActiveTab('courses')}
                        >
                          <i className="bi bi-journal-code me-1" />
                          Course Performance
                        </button>
                      </li>
                      <li className="nav-item" role="presentation">
                        <button
                          type="button"
                          role="tab"
                          className={`nav-link fw-semibold ${activeTab === 'subscriptions' ? 'active' : ''}`}
                          onClick={() => setActiveTab('subscriptions')}
                        >
                          <i className="bi bi-credit-card me-1" />
                          Subscriptions &amp; Plans
                        </button>
                      </li>
                      <li className="nav-item" role="presentation">
                        <button
                          type="button"
                          role="tab"
                          className={`nav-link fw-semibold ${activeTab === 'deletion-requests' ? 'active' : ''}`}
                          onClick={() => setActiveTab('deletion-requests')}
                        >
                          <i className="bi bi-person-dash me-1" />
                          Deletion Requests
                          {(deletions?.counts.pending ?? 0) > 0 && (
                            <span className="badge rounded-pill text-bg-warning ms-1">
                              {deletions?.counts.pending}
                            </span>
                          )}
                        </button>
                      </li>
                      <li className="nav-item" role="presentation">
                        <button
                          type="button"
                          role="tab"
                          className={`nav-link fw-semibold ${activeTab === 'deleted-accounts' ? 'active' : ''}`}
                          onClick={() => setActiveTab('deleted-accounts')}
                        >
                          <i className="bi bi-trash me-1" />
                          Deleted Accounts
                          {(deletions?.counts.deleted ?? 0) > 0 && (
                            <span className="badge rounded-pill text-bg-danger ms-1">
                              {deletions?.counts.deleted}
                            </span>
                          )}
                        </button>
                      </li>
                    </ul>
                  </div>

                  <div className="card-body p-4">
                    {activeTab === 'members' && (
                      <MembersTab
                        statusFilter={statusFilter}
                        onStatusChange={(next) => {
                          setStatusFilter(next)
                          setPage(1)
                        }}
                        search={searchInput}
                        onSearchChange={setSearchInput}
                        members={members}
                        loading={membersLoading}
                        page={page}
                        onPageChange={setPage}
                      />
                    )}
                    {activeTab === 'courses' && <CoursesTab courses={overview.courses} />}
                    {activeTab === 'subscriptions' && (
                      <SubscriptionsTab
                        memberships={overview.memberships}
                        subscriptions={overview.recent_subscriptions}
                      />
                    )}
                    {activeTab === 'deletion-requests' && (
                      <DeletionRequestsTab
                        pending={deletions?.pending ?? []}
                        rejected={deletions?.rejected ?? []}
                        loading={deletionsLoading}
                        onApprove={handleApproveDeletion}
                        onReject={handleRejectDeletion}
                      />
                    )}
                    {activeTab === 'deleted-accounts' && (
                      <DeletedAccountsTab
                        items={deletions?.deleted_accounts ?? []}
                        loading={deletionsLoading}
                      />
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="toast-container position-fixed bottom-0 end-0 p-3" style={{ zIndex: 1080 }}>
          <div
            className={`toast show align-items-center border-0 ${
              toast.kind === 'error'
                ? 'text-bg-danger'
                : toast.kind === 'info'
                  ? 'text-bg-primary'
                  : 'text-bg-success'
            }`}
            role="alert"
          >
            <div className="d-flex">
              <div className="toast-body fw-medium">{toast.text}</div>
              <button
                type="button"
                className="btn-close btn-close-white me-2 m-auto"
                aria-label="Close"
                onClick={() => setToast(null)}
              />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
