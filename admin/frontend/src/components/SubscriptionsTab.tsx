import { formatDate, formatINR } from '../services/api'
import type { MembershipMetrics, SubscriptionRow } from '../types'

interface SubscriptionsTabProps {
  memberships: MembershipMetrics
  subscriptions: SubscriptionRow[]
}

export function SubscriptionsTab({ memberships, subscriptions }: SubscriptionsTabProps) {
  return (
    <div>
      <div className="mb-4">
        <h3 className="h6 fw-bold mb-2">Active Subscribers by Plan</h3>
        {memberships.subscriptions_by_plan.length === 0 ? (
          <div className="text-secondary small">No plans configured yet.</div>
        ) : (
          <div className="row g-3">
            {memberships.subscriptions_by_plan.map((plan) => (
              <div key={plan.plan_id} className="col-sm-6 col-lg-4">
                <div className="border rounded-3 p-3 d-flex justify-content-between align-items-center bg-light-subtle">
                  <div>
                    <div className="fw-bold">{plan.name}</div>
                    <small className="text-secondary">
                      {formatINR(plan.price)} / {plan.interval}
                    </small>
                  </div>
                  <span className="badge rounded-pill bg-success-subtle text-success-emphasis fs-6 px-3">
                    {plan.active_count}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <h3 className="h6 fw-bold mb-2">Recent Subscriptions</h3>
      <div className="table-responsive">
        <table className="table table-hover align-middle mb-0">
          <thead className="table-light">
            <tr>
              <th>User</th>
              <th>Plan</th>
              <th>Price</th>
              <th>Status</th>
              <th>Period End</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {subscriptions.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center text-secondary py-4">
                  No subscriptions recorded yet.
                </td>
              </tr>
            ) : (
              subscriptions.map((sub) => {
                const badgeCls =
                  sub.status === 'active' || sub.status === 'trialing'
                    ? 'bg-success-subtle text-success-emphasis'
                    : sub.status === 'past_due'
                      ? 'bg-warning-subtle text-warning-emphasis'
                      : 'bg-secondary-subtle text-secondary-emphasis'
                return (
                  <tr key={sub.id}>
                    <td>{sub.user_email}</td>
                    <td className="fw-semibold">{sub.plan_name}</td>
                    <td>
                      {formatINR(sub.price)} / {sub.interval}
                    </td>
                    <td>
                      <span className={`badge text-capitalize ${badgeCls}`}>
                        {sub.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td>{formatDate(sub.current_period_end)}</td>
                    <td>{formatDate(sub.created_at)}</td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
