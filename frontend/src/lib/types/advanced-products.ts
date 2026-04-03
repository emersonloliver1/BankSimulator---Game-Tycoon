export interface MortgageEvaluation {
  approved: boolean
  loan_amount: number
  rate: number
  monthly_payment: number
  term_months: number
  down_payment_pct: number
  appraisal_fee: number
  reasons: string[]
}

export interface WorkingCapitalEvaluation {
  approved: boolean
  amount: number
  rate: number
  monthly_payment: number
  term_months: number
  opening_fee: number
  reasons: string[]
}

export interface PensionFundInfo {
  id: number
  client_id: number
  client_name?: string | null
  monthly_contribution: number
  admin_fee_pct: number
  balance: number
  total_contributed: number
  started_day: number
  maturity_day: number
  status: string
}
