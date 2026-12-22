import type { ReactNode } from 'react'

export function StatCard({ label, value, detail }: { label: ReactNode; value: ReactNode; detail?: ReactNode }) {
  return <div className="stat-card"><span className="stat-card-label">{label}</span><strong className="stat-card-value">{value}</strong>{detail && <span className="stat-card-detail">{detail}</span>}</div>
}
