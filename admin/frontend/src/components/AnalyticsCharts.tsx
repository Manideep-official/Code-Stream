import { useEffect, useRef } from 'react'
import Chart from 'chart.js/auto'
import type { AnalyticsOverview } from '../types'

interface AnalyticsChartsProps {
  data: AnalyticsOverview
}

export function AnalyticsCharts({ data }: AnalyticsChartsProps) {
  const barCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const doughnutCanvasRef = useRef<HTMLCanvasElement | null>(null)

  const total14d = data.daily_signups_14d.reduce((acc, p) => acc + p.count, 0)
  const activeCount = data.memberships.active_members
  const inactiveCount = data.memberships.inactive_students

  useEffect(() => {
    if (!barCanvasRef.current) return
    const chart = new Chart(barCanvasRef.current, {
      type: 'bar',
      data: {
        labels: data.daily_signups_14d.map((p) => p.date.slice(5)),
        datasets: [
          {
            label: 'New Signups',
            data: data.daily_signups_14d.map((p) => p.count),
            backgroundColor: 'rgba(0, 104, 183, 0.85)',
            hoverBackgroundColor: '#0d9488',
            borderRadius: 6,
            maxBarThickness: 28,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#f1f5f9' } },
          x: { grid: { display: false } },
        },
      },
    })
    return () => chart.destroy()
  }, [data.daily_signups_14d])

  useEffect(() => {
    if (!doughnutCanvasRef.current) return
    const empty = activeCount === 0 && inactiveCount === 0
    const chart = new Chart(doughnutCanvasRef.current, {
      type: 'doughnut',
      data: {
        labels: ['Active Members', 'Inactive Students'],
        datasets: [
          {
            data: empty ? [1, 0] : [activeCount, inactiveCount],
            backgroundColor: empty ? ['#e2e8f0', '#e2e8f0'] : ['#0d9488', '#cbd5e1'],
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, padding: 14 } },
          tooltip: { enabled: !empty },
        },
      },
    })
    return () => chart.destroy()
  }, [activeCount, inactiveCount])

  return (
    <div className="row g-3 mb-4">
      <div className="col-lg-8">
        <div className="card panel-card bg-white h-100">
          <div className="card-body p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <div>
                <h2 className="h6 fw-bold mb-0">New Signups (Last 14 Days)</h2>
                <small className="text-secondary">Daily learner registrations</small>
              </div>
              <span className="badge bg-primary-subtle text-primary-emphasis">{total14d} total</span>
            </div>
            <div className="chart-box">
              <canvas ref={barCanvasRef} />
            </div>
          </div>
        </div>
      </div>

      <div className="col-lg-4">
        <div className="card panel-card bg-white h-100">
          <div className="card-body p-4 d-flex flex-column">
            <h2 className="h6 fw-bold mb-0">Membership Split</h2>
            <small className="text-secondary mb-3">Active paid vs. inactive students</small>
            <div className="chart-box flex-grow-1" style={{ height: 200 }}>
              <canvas ref={doughnutCanvasRef} />
            </div>
            <div className="d-flex justify-content-center gap-2 flex-wrap mt-3">
              <span className="badge bg-success-subtle text-success-emphasis">Active: {activeCount}</span>
              <span className="badge bg-secondary-subtle text-secondary-emphasis">
                Canceled: {data.memberships.canceled_members}
              </span>
              <span className="badge bg-warning-subtle text-warning-emphasis">
                Past due: {data.memberships.past_due_members}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
