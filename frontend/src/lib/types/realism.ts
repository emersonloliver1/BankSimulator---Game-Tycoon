// ========================================
// Phase 1: Credit Cycle Types
// ========================================

export type RiskRating = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H'

export interface CreditRiskClassification {
  id: number
  classification: RiskRating
  provision_percentage: number
  days_overdue: number
  reason: string
}

export interface RatingBreakdown {
  count: number
  balance: number
  provision: number
}

export interface PortfolioProvisionResponse {
  total_provision: number
  total_balance: number
  provision_ratio: number
  by_rating: Record<RiskRating, RatingBreakdown>
}

export type CollateralType =
  | 'none'
  | 'real_estate'
  | 'vehicle'
  | 'receivables'
  | 'financial_investment'
  | 'payroll'

export interface CollateralInfo {
  type: CollateralType
  appraised_value: number
  ltv_ratio: number
  rate_discount: number
  max_amount: number
  description?: string
  valid?: boolean
}

export interface CollateralValidation {
  collateral_type: CollateralType
  appraised_value: number
  loan_amount: number
}

// ========================================
// Phase 2: Treasury Types
// ========================================

export interface TreasuryPosition {
  day: number
  demand_deposits: number
  compulsory_reserve_rate: number
  compulsory_reserve_amount: number
  available_cash: number
  reserve_deficit: number
  penalty_amount: number
}

export type BondType = 'LFT' | 'LTN' | 'NTNB'

export interface GovernmentBond {
  id: number
  type: BondType
  face_value: number
  purchase_price: number
  current_price: number
  purchase_day: number
  maturity_day: number
  status: 'held' | 'sold' | 'matured'
  unrealized_pnl: number
  coupon_rate?: number
}

export interface BondPortfolio {
  bonds: GovernmentBond[]
  total_invested: number
  total_current: number
  unrealized_pnl: number
  count: number
}

export interface BuyBondRequest {
  type: BondType
  face_value: number
  maturity_day: number
  coupon_rate?: number
}

export interface BondSaleResponse {
  bond_id: number
  profit: number
  capital: number
}

export interface CashFlowProjection {
  day: number
  projected_inflows: number
  projected_outflows: number
  net_flow: number
  liquidity_coverage_ratio: number
  maturity_gap?: Record<string, number>
}

export interface TreasurySummary {
  position: TreasuryPosition
  bonds: GovernmentBond[]
  bond_total_value: number
  cashflow: CashFlowProjection | null
}

// ========================================
// Phase 3: Compliance Types
// ========================================

export type BaselStatus = 'adequate' | 'warning' | 'critical' | 'intervention'

export interface BaselIndicators {
  day: number
  tier1_capital: number
  tier2_capital: number
  total_capital: number
  risk_weighted_assets: number
  basel_ratio: number
  minimum_required: number
  buffer_conservation: number
  status: BaselStatus
}

export type SuspiciousActivityType =
  | 'structured_deposits'
  | 'income_mismatch'
  | 'rapid_movement'
  | 'large_cash'
  | 'third_party_pattern'

export type SuspiciousActivityStatus = 'pending' | 'reported' | 'archived' | 'missed'

export interface SuspiciousActivity {
  id: number
  client_id: number
  client_name?: string
  type: SuspiciousActivityType
  description: string
  amount: number
  day: number
  status: SuspiciousActivityStatus
  is_real?: number
  deadline_day: number
  penalty_amount: number | null
}

export interface SuspiciousActivityListResponse {
  alerts: SuspiciousActivity[]
  pending_count: number
  overdue_count: number
}

export interface ActivityDecisionResponse {
  success: boolean
  was_real?: boolean
  risk?: boolean
  reason?: string
}

export type AuditType = 'internal' | 'external' | 'bacen'
export type AuditResult = 'approved' | 'qualified' | 'failed'
export type FindingSeverity = 'low' | 'medium' | 'high' | 'critical'

export interface AuditFinding {
  area: string
  severity: FindingSeverity
  description: string
  recommendation: string
}

export interface AuditPenalty {
  type: string
  amount: number
}

export interface Audit {
  id: number
  type: AuditType
  week: number
  areas_evaluated: string[]
  findings: AuditFinding[]
  result: AuditResult
  penalties: AuditPenalty[]
  response_deadline: number | null
  response: string | null
}

export interface AuditHistoryResponse {
  audits: Audit[]
}

export interface DailyBalanceSheet {
  day: number
  // Ativo
  cash_and_equivalents: number
  compulsory_reserve: number
  government_bonds: number
  credit_operations: number
  provision_pcld: number
  interbank_assets: number
  fixed_assets: number
  total_assets: number
  // Passivo
  demand_deposits: number
  time_deposits_cdb: number
  interbank_liabilities: number
  labor_obligations: number
  total_liabilities: number
  // PL
  equity_capital: number
  retained_earnings: number
  total_equity: number
}

export interface DailyRegulatorySnapshot {
  day: number
  basel_ratio: number
  basel_status: BaselStatus
  compulsory_deficit: number
  lcr: number
  pending_pld_alerts: number
  overdue_pld_alerts: number
  last_audit_result: AuditResult | null
  provision_adequacy: number
}

// ========================================
// Phase 4: Branch Management Types
// ========================================

export type BriefingPriority = 'captacao' | 'credito' | 'recuperacao' | 'vendas' | 'compliance'

export interface YesterdaySummary {
  receita_total: number
  lucro_liquido: number
  emprestimos_ativos: number
  inadimplencia: number
  provisao: number
  clientes_atendidos: number
  message?: string
}

export interface DailyBriefing {
  id: number
  session_id: number
  day: number
  yesterday_summary: YesterdaySummary
  today_priorities: BriefingPriority[]
  campaign_id: number | null
}

export interface EmployeeTarget {
  id: number
  employee_id: number
  week: number
  target_type: string
  target_value: number
  current_progress: number
  bonus_amount: number
}

export interface EmployeeTargetsResponse {
  targets: EmployeeTarget[]
}

export type CampaignStatus = 'active' | 'completed' | 'cancelled'

export interface Campaign {
  id: number
  bank_id: number
  name: string
  product_type: string
  bonus_description: string
  marketing_cost: number
  demand_multiplier: number
  duration_days: number
  days_remaining: number
  status: CampaignStatus
  results: {
    clients_attracted: number
    revenue_generated: number
    cost_total: number
  }
}

export interface CampaignCreateRequest {
  name: string
  product_type: string
  bonus_description: string
  marketing_cost: number
  demand_multiplier: number
  duration_days: number
}

export interface NPCActionEmployeeResult {
  employee_id: number
  employee_name: string
  role: string
  served: number
  escalated: number
  errors: number
  revenue: number
  accounts_opened?: number
  pareceres_prepared?: number
  complaints_resolved?: number
  pld_reviewed?: number
}

export interface NPCActionsResponse {
  teller: NPCActionEmployeeResult[]
  analyst: NPCActionEmployeeResult[]
  manager: NPCActionEmployeeResult[]
  director: NPCActionEmployeeResult[]
}

export type EmployeeSpecialization = 'credit' | 'service' | 'compliance' | 'commercial'
export type TrainingType = 'general' | 'credit_analysis' | 'customer_service' | 'compliance_training' | 'commercial'
