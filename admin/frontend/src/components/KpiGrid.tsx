import { formatINR } from '../services/api'
import type { AnalyticsOverview } from '../types'

interface KpiGridProps {
  data: AnalyticsOverview
}

export function KpiGrid({ data }: KpiGridProps) {
  const s = data.summary
  const u = data.users
  const m = data.memberships
  const c = data.courses

  const items = [
    {
      label: 'Total Students',
      value: s.total_students,
      sub: `${u.new_signups_7d} joined last 7d`,
      icon: 'bi-mortarboard-fill',
      tint: 'bg-primary-subtle text-primary',
    },
    {
      label: 'Active Members',
      value: s.active_members,
      sub: `${m.trialing_members} trialing`,
      icon: 'bi-patch-check-fill',
      tint: 'bg-success-subtle text-success',
    },
    {
      label: 'Inactive Members',
      value: s.inactive_members,
      sub: 'No active subscription',
      icon: 'bi-person-dash-fill',
      tint: 'bg-warning-subtle text-warning-emphasis',
    },
    {
      label: 'Est. MRR',
      value: formatINR(s.estimated_mrr_inr),
      sub: `ARR: ${formatINR(s.estimated_arr_inr)}`,
      icon: 'bi-currency-rupee',
      tint: 'bg-info-subtle text-info-emphasis',
    },
    {
      label: 'Account Status',
      value: `${u.active_accounts} / ${u.inactive_accounts}`,
      sub: 'Active / Disabled',
      icon: 'bi-person-gear',
      tint: 'bg-secondary-subtle text-secondary-emphasis',
    },
    {
      label: 'Email Verified',
      value: `${u.verified_emails} / ${u.unverified_emails}`,
      sub: 'Verified / Pending',
      icon: 'bi-envelope-check-fill',
      tint: 'bg-success-subtle text-success',
    },
    {
      label: 'Watch Hours',
      value: `${s.total_watch_hours}h`,
      sub: `${u.recently_active_7d} active last 7d`,
      icon: 'bi-play-circle-fill',
      tint: 'bg-primary-subtle text-primary',
    },
    {
      label: 'Enrollments',
      value: s.total_enrollments,
      sub: `${s.total_certificates_issued} certs · ${c.completed_enrollments} completed`,
      icon: 'bi-award-fill',
      tint: 'bg-warning-subtle text-warning-emphasis',
    },
  ]

  return (
    <div className="row g-3 mb-4">
      {items.map((item) => (
        <div key={item.label} className="col-6 col-lg-3">
          <div className="card kpi-card bg-white h-100">
            <div className="card-body p-3 p-sm-4">
              <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                <span
                  className="text-secondary text-uppercase fw-bold"
                  style={{ fontSize: '0.7rem', letterSpacing: '0.04em' }}
                >
                  {item.label}
                </span>
                <span className={`kpi-icon ${item.tint}`}>
                  <i className={`bi ${item.icon}`} />
                </span>
              </div>
              <div className="kpi-value mb-1">{item.value}</div>
              <div className="text-secondary" style={{ fontSize: '0.78rem' }}>
                {item.sub}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
