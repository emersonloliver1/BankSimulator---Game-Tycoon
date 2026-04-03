import type { SessionState } from './session-game'

export interface IncomeVerificationResponse {
  financial_label: string
  declared_amount: number
  verified_amount: number
  match: boolean
  actual_income?: number | null
  actual_monthly_revenue?: number | null
}

export interface PreApprovedLoan {
  product_id: number
  product_type: string
  product_name: string
  amount: number
  term_months: number
  interest_rate: number
  monthly_payment: number
}

export interface QuickLoanContractResponse {
  success: boolean
  loan_id: number | null
  amount: number
  term_months: number
  interest_rate: number
  monthly_payment: number
  total_cost: number
  product_type: string
  product_name: string
  message: string
}

export interface CompleteRegistrationResponse {
  success: boolean
  is_bank_client: boolean
  created_accounts: string[]
  created_products: string[]
  pre_approved_loans?: PreApprovedLoan[]
}

export interface CreditCommitteeCase {
  case_id: number
  client_id: number
  client_name: string
  status:
    | 'approved_immediate'
    | 'pending_analysis'
    | 'rejected_immediate'
    | 'approved_final'
    | 'rejected_final'
  product_type: string
  committee_score: number
  requested_terms: Record<string, unknown>
  recommended_terms: Record<string, unknown>
  reasons: string[]
  resolved_day?: number | null
  execution_result?: Record<string, unknown> | null
  committee_meta?: {
    route_label: string
    sla_label: string
    queue_position: number | null
    status_stamp: string
  } | null
}

export interface CreditCommitteeSubmitResponse extends CreditCommitteeCase {
  requires_end_of_day: boolean
  analysis_fee: number
}

export interface RegistrationOverrideResponse {
  success: boolean
  message: string
  risk_warning?: string
}

export interface ServeClientResponse extends Record<string, unknown> {
  success?: boolean
  message?: string
  session?: SessionState
  account_number?: string
}

export interface ProductRecommendationItem {
  product_id: number
  name: string
  product_type: string
  interest_rate: number
  commission: number
  annual_fee: number
  min_credit_score: number
  min_income: number
  eligible: boolean
  reasoning: string
  recommended: boolean
}

export interface RecommendationsResponse {
  recommendations: ProductRecommendationItem[]
  other_products: ProductRecommendationItem[]
}

export interface CreditCommitteeResult extends CreditCommitteeCase {}
