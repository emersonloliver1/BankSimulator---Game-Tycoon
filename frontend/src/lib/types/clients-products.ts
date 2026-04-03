import type { ClientStatus, DemandType, LoanStatus } from './core'

export interface SerasimData {
  score: number
  grade: 'A' | 'B' | 'C' | 'D' | 'E'
  debts: Array<{ bank: string; amount: number; status: string }>
  credit_history_months: number
  recent_queries: number
  is_negative: boolean
}

export interface SerasimConsultResponse extends SerasimData {
  consultation_cost: number
  consultation_meta?: {
    protocol: string
    provider_label: string
    queried_at: string
    alert_summary: string[]
  } | null
}

export interface RiskFactor {
  type: string
  severity: 'positive' | 'low' | 'medium' | 'high'
  label: string
  detail: string
}

export interface PolicyThresholds {
  min_score: number
  min_income: number
  original_min_score: number
  original_min_income: number
  income_proof_policy: string
  income_proof_threshold: number
  economic_scenario: string
  max_credit_for_grade?: number | null
  client_grade?: string | null
  payroll_margin?: number | null
}

export interface RegistrationDecision {
  approved: boolean
  reasons: string[]
  can_override: boolean
  offered_amount?: number | null
  risk_factors: RiskFactor[]
  policy_thresholds?: PolicyThresholds | null
  operational_context?: {
    protocol: string
    approval_level: 'auto' | 'mesa' | 'gerencial' | 'comite'
    sla_label: string
    document_status: 'ok' | 'pendente' | 'divergente'
    next_step_label: string
  } | null
  decision_breakdown?: {
    impediments: string[]
    mitigants: string[]
    commercial_conditions: string[]
  } | null
}

export interface CreditDefenseResponse {
  approved: boolean
  defense_type: 'loan' | 'card' | 'mortgage' | 'working_capital'
  product_type?: string | null
  original_amount: number
  approved_amount: number
  interest_rate: number
  term_months: number
  monthly_payment: number
  total_cost: number
  income_commitment_pct: number
  analysis_fee: number
  reasons: string[]
  // Card-specific
  card_tier?: string
  approved_limit?: number
  annual_fee?: number
}

export interface Portfolio {
  clients: Client[]
  total: number
  limit: number
}

export interface Client {
  id: number
  name: string
  person_type: 'pf' | 'pj'
  cpf?: string
  cnpj?: string
  address?: string
  income: number
  monthly_revenue?: number
  actual_income?: number
  actual_monthly_revenue?: number
  income_verified?: boolean
  credit_score: number
  serasim_score?: number
  serasim_data?: SerasimData
  internal_score: number
  risk_profile: string
  satisfaction: number
  demand_type: DemandType
  demand_details: Record<string, unknown>
  status: ClientStatus
  patience: number
  arrived_at?: string
  is_bank_client: boolean
  bank_id?: number
  relationship_start?: string
  company_legal_name?: string
  trade_name?: string
  company_size?: 'mei' | 'micro' | 'pequena' | 'media'
  business_context?: Record<string, unknown>
  personality?: 'receptivo' | 'cauteloso' | 'impaciente' | 'desconfiado' | 'fiel'
  accounts?: Account[]
  behavioral_score?: number | null
  relationship_months?: number
  products_count?: number
  on_time_payments?: number
  late_payments_count?: number
  total_payments?: number
  average_balance?: number
  income_commitment_ratio?: number
}

export interface Account {
  id: number
  client_id: number
  agency_id: number
  account_type: string
  account_number?: string
  balance: number
}

export interface Product {
  id: number
  name: string
  product_type: string
  interest_rate: number
  commission: number
  annual_fee: number
  min_credit_score: number
  min_income: number
  is_active: boolean
}

export interface ProductRecommendation {
  name: string
  product_type: string
  interest_rate: number
  commission: number
  annual_fee: number
  min_credit_score: number
  min_income: number
  reasoning: string
}

export interface Loan {
  id: number
  client_id: number
  product_id: number
  amount: number
  interest_rate: number
  term_months: number
  monthly_payment: number
  status: LoanStatus
  payments_made: number
}
