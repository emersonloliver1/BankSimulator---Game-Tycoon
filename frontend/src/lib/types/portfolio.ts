import type { RenegotiationHistoryItem } from './renegotiation'

export interface LoanPaymentRead {
  id: number
  loan_id: number
  installment_number: number
  amount: number
  status: string // paid, missed, late_paid, pending
  due_day: number
  paid_day: number | null
  late_interest_accrued: number
}

export interface LoanDetailRead {
  id: number
  client_id: number
  client_name: string
  product_name: string
  product_type: string
  amount: number
  interest_rate: number
  term_months: number
  monthly_payment: number
  status: string // active, overdue, defaulted, paid_off
  payments_made: number
  missed_payments: number
  remaining_balance: number | null
  approved_at: string
  payments: LoanPaymentRead[]
  renegotiation_eligible: boolean
  renegotiation_status: string | null
  last_renegotiation: RenegotiationHistoryItem | null
}

export interface PortfolioLoansSummary {
  total_active_loans: number
  total_outstanding: number
  total_overdue: number
  total_defaulted: number
  overdue_percentage: number
  daily_revenue: number
  collection_dept_active: boolean
  total_paid_off: number
  loan_profit: number
  card_profit: number
  late_fee_profit: number
  pension_profit: number
  total_profit: number
  profit_margin: number
  renegotiated_cases: number
  renegotiated_amount: number
}

export interface ProfitSnapshot {
  day: number
  week_number?: number
  loan_interest_revenue: number
  late_fee_revenue: number
  card_fee_revenue: number
  card_late_fee_revenue: number
  collection_cost: number
  total_revenue: number
  total_cost: number
  net_profit: number
  mortgage_revenue?: number
  working_capital_revenue?: number
  pension_admin_revenue?: number
  renegotiated_cases?: number
  renegotiated_amount?: number
  provision_expense?: number
  total_provision?: number
  collateral_recovery?: number
  bond_revenue?: number
  campaign_cost?: number
}

export interface LoanProposal {
  amount: number
  term_months: number
  interest_rate: number
  monthly_payment: number
  total_cost: number
  income_commitment_pct: number
}

export interface MarketContext {
  market_avg_rate: number
  player_position: "below_market" | "at_market" | "above_market"
  competitors_preview: Array<{ name: string; rate: number; reputation?: number }>
}

export interface RateBreakdown {
  base_rate: number
  product_spread: number
  risk_spread: number
  scenario_adjustment: number
  client_grade: string
  economic_scenario: string
}

export interface BundleOffer {
  product_type: string
  label: string
  description: string
  rate_discount: number
  monthly_cost: number
}

export interface LoanProposalResponse {
  auto_proposal: LoanProposal
  packages: Array<LoanProposal & { type: string; label: string }>
  limits: {
    max_amount: number
    min_amount: number
    max_term: number
    min_term: number
    min_rate: number
    max_rate: number
  }
  market_context?: MarketContext | null
  rate_breakdown?: RateBreakdown | null
  acceptance_estimate?: number
  bundles?: BundleOffer[]
}

export interface ClientReactionResponse {
  accepted: boolean
  reaction_type: string // accepted, rejected, counter_proposal
  reason: string | null
  counter_proposal: LoanProposal | null
}

export interface CollectionActionResponse {
  success: boolean
  message: string
  recovered_amount: number | null
  new_terms: Record<string, unknown> | null
}

export interface AccountSummary {
  id: number
  client_id: number
  client_name: string
  account_type: string
  account_number: string | null
  balance: number
  opened_at: string
}

export interface LatestInvoiceInfo {
  amount: number
  paid_amount: number
  due_day: number
  paid_day: number | null
  late_interest_accrued: number
  missed_cycles: number
  status: string
}

export interface InvoiceHistoryItem {
  id: number
  cycle_day: number
  due_day: number
  amount: number
  paid_amount: number
  status: string
  paid_day: number | null
  late_interest_accrued: number
  missed_cycles: number
}

export interface CreditCardSummary {
  id: number
  client_id: number
  client_name: string
  card_product: string
  credit_limit: number
  used_amount: number
  bill_status: string
  overdue_amount: number
  card_status: string
  bill_due_day: number
  annual_fee: number
  interest_rate: number
  latest_invoice: LatestInvoiceInfo | null
  invoices: InvoiceHistoryItem[]
  renegotiation_eligible: boolean
  renegotiation_status: string | null
  last_renegotiation: RenegotiationHistoryItem | null
}

export interface IssueCreditCardResponse {
  card_id: number
  client_id: number
  credit_limit: number
  used_amount: number
  due_day: number
  status: string
}
