import { formatDate } from '../services/api'
import type { MemberFilterStatus, MembersPage } from '../types'

interface MembersTabProps {
  statusFilter: MemberFilterStatus
  onStatusChange: (status: MemberFilterStatus) => void
  search: string
  onSearchChange: (value: string) => void
  members: MembersPage | null
  loading: boolean
  page: number
  onPageChange: (page: number) => void
}

const FILTER_OPTIONS: Array<{ key: MemberFilterStatus; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active Members' },
  { key: 'inactive', label: 'Inactive Members' },
  { key: 'disabled', label: 'Disabled' },
]

export function MembersTab({
  statusFilter,
  onStatusChange,
  search,
  onSearchChange,
  members,
  loading,
  page,
  onPageChange,
}: MembersTabProps) {
  const rows = members?.results ?? []
  const count = members?.count ?? 0
  const pageSize = members?.page_size ?? 20
  const totalPages = Math.max(1, Math.ceil(count / pageSize))

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
        <ul className="nav nav-pills gap-1">
          {FILTER_OPTIONS.map((opt) => (
            <li key={opt.key} className="nav-item">
              <button
                type="button"
                className={`nav-link ${statusFilter === opt.key ? 'active' : ''}`}
                onClick={() => onStatusChange(opt.key)}
              >
                {opt.label}
              </button>
            </li>
          ))}
        </ul>

        <div className="input-group" style={{ maxWidth: 290 }}>
          <span className="input-group-text bg-light">
            <i className="bi bi-search text-secondary" />
          </span>
          <input
            type="search"
            className="form-control"
            placeholder="Search name, email, phone..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>

      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>Student</th>
              <th>Phone</th>
              <th>Email</th>
              <th>Membership</th>
              <th>Enrollments</th>
              <th>Watch Time</th>
              <th>Certificates</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center text-secondary py-4">
                  <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                  Loading students...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center text-secondary py-4">
                  No students match this filter.
                </td>
              </tr>
            ) : (
              rows.map((m) => (
                <tr key={m.id}>
                  <td>
                    <div className="fw-semibold">{m.full_name}</div>
                    <small className="text-secondary">{m.email}</small>
                  </td>
                  <td className="text-nowrap">{m.phone || '—'}</td>
                  <td>
                    <span
                      className={`badge ${
                        m.is_email_verified
                          ? 'bg-success-subtle text-success-emphasis'
                          : 'bg-warning-subtle text-warning-emphasis'
                      }`}
                    >
                      {m.is_email_verified ? 'Verified' : 'Pending'}
                    </span>
                  </td>
                  <td>
                    {!m.is_active ? (
                      <span className="badge bg-danger-subtle text-danger-emphasis">Disabled</span>
                    ) : m.membership_status === 'active' ? (
                      <span className="badge bg-success-subtle text-success-emphasis">Active</span>
                    ) : (
                      <span className="badge bg-secondary-subtle text-secondary-emphasis">Inactive</span>
                    )}
                  </td>
                  <td>{m.enrollments_count}</td>
                  <td>{m.watch_minutes}m</td>
                  <td>{m.certificates_count}</td>
                  <td className="text-nowrap">{formatDate(m.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="d-flex justify-content-between align-items-center mt-3 pt-2 border-top flex-wrap gap-2">
        <small className="text-secondary">
          {count} student(s) · Page {page} of {totalPages}
        </small>
        <div className="btn-group btn-group-sm">
          <button
            type="button"
            className="btn btn-outline-secondary"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <i className="bi bi-chevron-left" /> Prev
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next <i className="bi bi-chevron-right" />
          </button>
        </div>
      </div>
    </div>
  )
}
