import { useState } from 'react'
import { formatDate } from '../services/api'
import type { DeletionRequestItem } from '../types'

interface DeletionRequestsTabProps {
  pending: DeletionRequestItem[]
  rejected: DeletionRequestItem[]
  loading: boolean
  onApprove: (id: number, notes: string) => Promise<void>
  onReject: (id: number, notes: string) => Promise<void>
}

export function DeletionRequestsTab({
  pending,
  rejected,
  loading,
  onApprove,
  onReject,
}: DeletionRequestsTabProps) {
  const [notesById, setNotesById] = useState<Record<number, string>>({})
  const [busyId, setBusyId] = useState<number | null>(null)
  const [confirmApproveId, setConfirmApproveId] = useState<number | null>(null)

  const handleAction = async (id: number, action: 'approve' | 'reject') => {
    setBusyId(id)
    try {
      const notes = notesById[id] || ''
      if (action === 'approve') {
        await onApprove(id, notes)
      } else {
        await onReject(id, notes)
      }
      setConfirmApproveId(null)
    } finally {
      setBusyId(null)
    }
  }

  if (loading) {
    return (
      <div className="text-center py-5 text-secondary">
        <div className="spinner-border spinner-border-sm me-2" role="status" />
        Loading deletion requests...
      </div>
    )
  }

  return (
    <div className="d-flex flex-column gap-4">
      <div>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="h6 fw-bold mb-0">Pending Review ({pending.length})</h2>
          <span className="text-secondary small">Contact the user before approving deletion.</span>
        </div>

        {pending.length === 0 ? (
          <div className="border rounded-3 bg-light p-4 text-center text-secondary small">
            No pending account deletion requests.
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            {pending.map((req) => (
              <div key={req.id} className="border rounded-3 p-3 bg-white shadow-sm">
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                  <div>
                    <div className="fw-bold">{req.user_full_name}</div>
                    <div className="small text-secondary">
                      {req.user_email}
                      {req.user_phone ? ` · ${req.user_phone}` : ''}
                    </div>
                  </div>
                  <div className="text-end">
                    <span className="badge text-bg-warning">Pending Audit</span>
                    <div className="small text-secondary mt-1">Requested {formatDate(req.created_at)}</div>
                  </div>
                </div>

                <div className="row g-2 small mb-3">
                  <div className="col-md-4">
                    <div className="p-2 rounded bg-light h-100">
                      <div className="text-secondary fw-semibold">Primary Reason</div>
                      <div className="fw-medium">{req.reason_display}</div>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="p-2 rounded bg-light h-100">
                      <div className="text-secondary fw-semibold">Overall Experience</div>
                      <div className="fw-medium">{req.experience_display}</div>
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="p-2 rounded bg-light h-100">
                      <div className="text-secondary fw-semibold">Would Return?</div>
                      <div className="fw-medium">{req.would_return_display}</div>
                    </div>
                  </div>
                </div>

                {req.additional_feedback && (
                  <div className="p-2 rounded bg-light border small mb-3">
                    <div className="text-secondary fw-semibold mb-1">User Feedback</div>
                    <div>{req.additional_feedback}</div>
                  </div>
                )}

                <div className="mb-3">
                  <label className="form-label small fw-semibold text-secondary mb-1">
                    Audit Notes (optional)
                  </label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="e.g., Called user on Jan 2, confirmed account removal..."
                    value={notesById[req.id] || ''}
                    onChange={(e) => setNotesById((prev) => ({ ...prev, [req.id]: e.target.value }))}
                  />
                </div>

                <div className="d-flex align-items-center justify-content-end gap-2 flex-wrap">
                  {confirmApproveId === req.id ? (
                    <>
                      <span className="small text-danger fw-semibold me-auto">
                        Confirm permanent removal from active users &amp; sign-in?
                      </span>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        disabled={busyId === req.id}
                        onClick={() => setConfirmApproveId(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={busyId === req.id}
                        onClick={() => void handleAction(req.id, 'approve')}
                      >
                        {busyId === req.id ? 'Removing...' : 'Confirm Delete Account'}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        disabled={busyId === req.id}
                        onClick={() => void handleAction(req.id, 'reject')}
                      >
                        Reject Request
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        disabled={busyId === req.id}
                        onClick={() => setConfirmApproveId(req.id)}
                      >
                        Accept &amp; Delete Account
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {rejected.length > 0 && (
        <div>
          <h2 className="h6 fw-bold mb-2 text-secondary">Previously Rejected ({rejected.length})</h2>
          <div className="table-responsive border rounded-3">
            <table className="table table-sm table-hover align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th>User</th>
                  <th>Reason</th>
                  <th>Reviewed</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {rejected.map((req) => (
                  <tr key={req.id}>
                    <td>
                      <div className="fw-semibold">{req.user_full_name}</div>
                      <div className="text-secondary">{req.user_email}</div>
                    </td>
                    <td>{req.reason_display}</td>
                    <td>{formatDate(req.reviewed_at)}</td>
                    <td className="text-secondary">{req.admin_notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
