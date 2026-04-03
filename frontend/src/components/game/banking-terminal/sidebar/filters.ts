import type { PortfolioClient } from '@/lib/types'

export type CategoryKey =
  | 'all'
  | 'high_income'
  | 'in_good_standing'
  | 'offer_potential'
  | 'high_risk'
  | 'new_clients'
  | 'unsatisfied'
  | 'critical_score'

export interface CategoryConfig {
  key: CategoryKey
  label: string
  icon: string
  color: string
  filter: (clients: PortfolioClient[]) => PortfolioClient[]
}

function monthsDiff(dateStr: string): number {
  const now = new Date()
  const then = new Date(dateStr)
  return (now.getFullYear() - then.getFullYear()) * 12 + (now.getMonth() - then.getMonth())
}

export const CATEGORIES: CategoryConfig[] = [
  {
    key: 'all',
    label: 'Todos',
    icon: 'Users',
    color: '#5cffb1',
    filter: (c) => c,
  },
  {
    key: 'high_income',
    label: 'Alta Renda',
    icon: 'TrendingUp',
    color: '#fbbf24',
    filter: (c) => c.filter((cl) => cl.income >= 30000),
  },
  {
    key: 'in_good_standing',
    label: 'Em Dia',
    icon: 'CheckCircle',
    color: '#34d399',
    filter: (c) => c.filter((cl) => cl.satisfaction >= 70),
  },
  {
    key: 'offer_potential',
    label: 'Potencial Oferta',
    icon: 'Gift',
    color: '#a78bfa',
    filter: (c) =>
      c.filter((cl) => {
        if (cl.products_count !== undefined && cl.products_count !== null) {
          return cl.products_count < 2 && cl.internal_score >= 50
        }
        return cl.internal_score >= 60 && cl.income >= 15000
      }),
  },
  {
    key: 'high_risk',
    label: 'Risco Alto',
    icon: 'AlertTriangle',
    color: '#f87171',
    filter: (c) => c.filter((cl) => cl.risk_profile === 'high'),
  },
  {
    key: 'new_clients',
    label: 'Novos',
    icon: 'UserPlus',
    color: '#38bdf8',
    filter: (c) =>
      c.filter((cl) => cl.relationship_start && monthsDiff(cl.relationship_start) < 3),
  },
  {
    key: 'unsatisfied',
    label: 'Insatisfeitos',
    icon: 'Frown',
    color: '#fb923c',
    filter: (c) => c.filter((cl) => cl.satisfaction < 40),
  },
  {
    key: 'critical_score',
    label: 'Score Critico',
    icon: 'ShieldAlert',
    color: '#ef4444',
    filter: (c) =>
      c.filter((cl) => cl.internal_score < 30 || cl.credit_score < 300),
  },
]
