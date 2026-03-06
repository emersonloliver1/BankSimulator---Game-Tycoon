export type PlayerRole = 'teller' | 'analyst' | 'manager' | 'director' | 'owner'
export type GameMode = 'career' | 'sandbox'
export type DayPeriod = 'morning' | 'afternoon' | 'end_of_day'
export type ClientStatus = 'waiting' | 'being_served' | 'served' | 'left_angry'
export type LoanStatus = 'active' | 'overdue' | 'paid_off' | 'defaulted'
export type EconomicScenario = 'stable' | 'growth' | 'recession' | 'crisis'
export type DemandType = 'open_account' | 'deposit' | 'withdrawal' | 'complaint' | 'loan_request' | 'buy_insurance' | 'buy_card'

export interface Bank {
  id: number
  name: string
  capital: number
  reputation: number
  valuation: number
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
}

export interface Client {
  id: number
  name: string
  income: number
  credit_score: number
  risk_profile: string
  satisfaction: number
  demand_type: DemandType
  demand_details: Record<string, unknown>
  status: ClientStatus
  patience: number
  arrived_at: string
}

export interface Account {
  id: number
  client_id: number
  agency_id: number
  account_type: string
  balance: number
}

export interface Product {
  id: number
  name: string
  product_type: string
  interest_rate: number
  commission: number
  min_credit_score: number
  min_income: number
  is_active: boolean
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

export interface GameSession {
  id: number
  mode: GameMode
  player_role: PlayerRole
  current_day: number
  current_period: DayPeriod
  score: number
  week_number: number
  timer_duration: number
  status: string
  selic_rate: number
  inflation: number
  economic_scenario: EconomicScenario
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
}

export interface DaySummary {
  clients_served: number
  clients_lost: number
  revenue: number
  loans_approved: number
  loans_denied: number
  avg_satisfaction: number
}

export interface WeekReport {
  total_score: number
  goals_completed: number
  goals_total: number
  promotion: { eligible: boolean; new_role?: PlayerRole } | null
}

export interface LoanEvaluation {
  approved: boolean
  risk_score: number
  suggested_rate: number
  monthly_payment: number
  reasons: string[]
}

export const ROLE_LABELS: Record<PlayerRole, string> = {
  teller: 'Atendente',
  analyst: 'Analista de Crédito',
  manager: 'Gerente',
  director: 'Diretor',
  owner: 'Dono do Banco',
}

export const DEMAND_LABELS: Record<DemandType, string> = {
  open_account: 'Abrir Conta',
  deposit: 'Depósito',
  withdrawal: 'Saque',
  complaint: 'Reclamação',
  loan_request: 'Empréstimo',
  buy_insurance: 'Seguro',
  buy_card: 'Cartão de Crédito',
}

export const DEMAND_ICONS: Record<DemandType, string> = {
  open_account: 'UserPlus',
  deposit: 'ArrowDownToLine',
  withdrawal: 'ArrowUpFromLine',
  complaint: 'MessageSquareWarning',
  loan_request: 'HandCoins',
  buy_insurance: 'Shield',
  buy_card: 'CreditCard',
}

export const SCENARIO_LABELS: Record<EconomicScenario, string> = {
  stable: 'Estável',
  growth: 'Crescimento',
  recession: 'Recessão',
  crisis: 'Crise',
}
