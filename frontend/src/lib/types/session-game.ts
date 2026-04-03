import type { Agency, Bank, Employee } from './banking'
import type { Client, Product } from './clients-products'
import type { DayPeriod, EconomicScenario, GameMode, PlayerRole } from './core'
import type { CreditCommitteeResult } from './registration-committee'

export interface GameSession {
  id: number
  mode: GameMode
  player_role: PlayerRole
  current_day: number
  current_period: DayPeriod
  score: number
  week_number: number
  timer_duration: number
  period_time_remaining: number
  status: string
  selic_rate: number
  inflation: number
  economic_scenario: EconomicScenario
}

export interface SessionState extends GameSession {
  user_id?: number | null
  bank?: Bank | null
  agency?: Agency | null
  queue?: Client[]
  employees?: Employee[]
  products?: Product[]
  goals?: WeeklyGoal[]
  events?: GameEvent[]
}

export interface WeeklyGoal {
  id: number
  description: string
  target_value: number
  current_value: number
  goal_type: string
  is_completed: boolean
}

export interface GameEvent {
  id: number
  day: number
  event_type: string
  title: string
  description: string
  effect: Record<string, unknown>
  duration_days?: number
}

export interface DaySummary {
  day: number
  week_number: number
  clients_served: number
  clients_left_angry: number
  revenue: number
  average_satisfaction: number
  active_loans: number
  default_risk_average: number
  loan_revenue: number
  missed_payments: number
  defaulted_loans: number
  paid_off_loans: number
  collection_recovered: number
  collection_active: boolean
  card_revenue: number
  overdue_cards: number
  defaulted_cards: number
  late_fee_revenue: number
  card_fee_revenue: number
  card_late_fee_revenue: number
  collection_cost: number
  defaulted_loan_amount: number
  defaulted_card_amount: number
  salary_expense: number
  renegotiated_cases?: number
  renegotiated_amount?: number
  pension_admin_revenue?: number
  mortgage_revenue?: number
  working_capital_revenue?: number
  dividends_paid?: number
}

export interface WeekPerformance {
  total_score: number
  components: Record<string, number>
  completed_goals: number
  average_satisfaction: number
  revenue: number
  efficiency: number
}

export interface PromotionInfo {
  old_role: string
  new_role: string
  requirements_met: boolean
  completed_goals: number
  score: number
}

export interface WeekReport {
  week_number: number
  score: number
  completed_goals: number
  goals_total: number
  performance: WeekPerformance
  xp_gained: number
  promotion: PromotionInfo | null
  competitor_events?: Array<{ title: string; event_type: string; source_bank: string }>
  clients_stolen?: number
  dividends_paid?: number
  shareholder_alerts?: Array<{ type: string; shareholder: string; message: string }>
}

export interface LoanEvaluation {
  approved: boolean
  risk_score: number
  suggested_rate: number
  monthly_payment: number
  reasons: string[]
}

export interface StartGameResponse {
  session: SessionState
}

export interface AdvancePeriodResponse {
  session: SessionState
  new_clients: number[]
  event: GameEvent | null
  summary: DaySummary | null
  week_report: WeekReport | null
  committee_results: CreditCommitteeResult[]
}

export interface QueueResponse {
  session_id: number
  current_day: number
  current_period: DayPeriod
  queue: Client[]
}

export interface EmployeesResponse {
  employees: Employee[]
}

export interface ProductsResponse {
  products: Product[]
}

export interface GoalsResponse {
  goals: WeeklyGoal[]
}

export interface EventsResponse {
  events: GameEvent[]
}

export interface SessionsResponse {
  sessions: SessionState[]
}
