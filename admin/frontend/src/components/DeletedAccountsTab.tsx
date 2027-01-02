import { formatDate } from '../services/api'
import type { DeletionRequestItem } from '../types'

interface DeletedAccountsTabProps {
  items: DeletionRequestItem[]
  loading: boolean
}

export function DeletedAccountsTab({ items, loading }: DeletedAccountsTabProps) {
  if (loading) {
    return (
      <div className="text-center py-5 text-secondary">
        <div className="spinner-border spinner-border-sm me-2" role="status" />
        Loading deleted accounts...
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="border rounded-3 bg-light p-4 text-center text-secondary small">
        No accounts have been deleted yet.
      </div>
    )
  }

  return (
    <div className="table-responsive border rounded-3">
      <table className="table table-hover align-middle mb-0 small">
        <thead className="table-light">
          <tr>
            <th>Deleted User</th>
            <th>Phone</th>
            <th>Reason</th>
            <th>Experience</th>
            <th>Would Return</th>
            <th>Deleted On</th>
            <th>Approved By</th>
            <th>Audit Notes</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>
                <div className="fw-semibold">{item.user_full_name}</div>
                <div className="text-secondary">{item.user_email}</div>
              </td>
              <td>{item.user_phone || '—'}</td>
              <td>
                <span className="badge text-bg-danger-subtle text-danger-emphasis border border-danger-subtle">
                  {item.reason_display}
                </span>
              </td>
              <td>{item.experience_display}</td>
              <td>{item.would_return_display}</td>
              <td>{formatDate(item.deleted_at || item.reviewed_at)}</td>
              <td className="text-secondary">{item.reviewed_by_email || '—'}</td>
              <td className="text-secondary" style={{ maxWidth: 220 }}>
                {item.admin_notes || item.additional_feedback || '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
