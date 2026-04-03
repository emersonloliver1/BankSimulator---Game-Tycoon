export interface Bank {
  id: number
  name: string
  capital: number
  reputation: number
  valuation: number
  founder_shares_pct?: number
  is_public?: boolean
}

export interface InterbankLoan {
  id: number
  loan_type: 'overnight' | 'manual'
  original_amount: number
  remaining_amount: number
  interest_rate: number
  daily_payment: number
  term_days: number
  days_remaining: number
  total_interest_paid: number
  status: 'active' | 'paid_off'
  created_at_day: number
  created_at_week: number
}

export interface InterbankSummary {
  total_debt: number
  overnight_debt: number
  manual_debt: number
  max_limit: number
  available_limit: number
  overnight_rate: number
  manual_rate: number
  selic_rate: number
  loans: InterbankLoan[]
}

export interface InterbankBorrowResponse {
  success: boolean
  loan_id: number
  amount: number
  rate: number
  term_days: number
  daily_payment: number
  total_cost: number
  total_interest: number
  message: string
}

export interface Agency {
  id: number
  bank_id: number
  name: string
  location: string
  level: number
  max_tellers: number
}

export interface Employee {
  id: number
  agency_id: number
  name: string
  role: string
  salary: number
  skill: number
  motivation: number
  experience: number
  specialization?: string | null
  autonomous_actions_today?: number
  errors_today?: number
  clients_served_today?: number
  revenue_generated_today?: number
}

export interface BankPolicy {
  id: number
  bank_id: number
  min_score_checking: number
  min_score_savings: number
  min_score_credit_card: number
  min_score_personal_loan: number
  min_score_payroll_loan: number
  min_income_checking: number
  min_income_savings: number
  min_income_credit_card: number
  min_income_personal_loan: number
  min_income_payroll_loan: number
  income_proof_policy: 'always' | 'never' | 'above_threshold'
  income_proof_threshold: number
  max_credit_score_a: number
  max_credit_score_b: number
  max_credit_score_c: number
  max_credit_score_d: number
  max_credit_score_e: number
  min_score_mortgage: number
  min_income_mortgage: number
  min_score_working_capital: number
  min_income_working_capital: number
  mortgage_down_payment_pct: number
  pension_admin_fee_pct: number
  late_fee_rate: number
  late_penalty_pct: number
  card_late_fee_rate: number
  renegotiation_max_extension_months?: number
  renegotiation_max_rate_discount_pct?: number
  renegotiation_max_late_fee_discount_pct?: number
  renegotiation_card_max_installments?: number
}

export type PolicyPayload = Omit<BankPolicy, 'id' | 'bank_id'>
