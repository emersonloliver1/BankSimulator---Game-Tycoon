export type PlayerRole = 'teller' | 'analyst' | 'manager' | 'director' | 'owner'
export type GameMode = 'career' | 'sandbox'
export type DayPeriod = 'morning' | 'afternoon'
export type ClientStatus = 'waiting' | 'being_served' | 'served' | 'left_angry'
export type LoanStatus = 'active' | 'overdue' | 'paid_off' | 'defaulted'
export type EconomicScenario = 'stable' | 'growth' | 'recession' | 'crisis'
export type DemandType =
  | 'open_account'
  | 'deposit'
  | 'withdrawal'
  | 'complaint'
  | 'loan_request'
  | 'buy_insurance'
  | 'buy_card'
  | 'limit_increase'
  | 'invest_cdb'
  | 'request_mortgage'
  | 'request_working_capital'
  | 'buy_pension'
export type GameSidePanel =
  | 'finances'
  | 'team'
  | 'products'
  | 'events'
  | 'goals'
  | 'policy'
  | 'portfolio'
  | 'reports'
  | 'market'
  | 'shareholders'
  | 'prestige'
  | 'treasury'
  | 'compliance'
  | 'provision'
  | 'campaigns'
  | 'employee-targets'

export type TransactionCategory =
  | 'atendimento'
  | 'abertura_conta'
  | 'emprestimo'
  | 'cartao'
  | 'seguro'
  | 'deposito'
  | 'saque'
  | 'reclamacao'
  | 'treinamento'
  | 'salarios'
  | 'cobranca'
  | 'pagamento_emprestimo'
  | 'inadimplencia'
  | 'cdb'
  | 'poupanca'
  | 'juros_mora'
  | 'anuidade_cartao'
  | 'juros_cartao'
  | 'custo_cobranca'
  | 'inadimplencia_cartao'
  | 'desembolso_emprestimo'
  | 'contratacao'
  | 'financiamento'
  | 'capital_giro'
  | 'previdencia'
  | 'dividendos'
  | 'acionistas'

export interface GameNotificationAction {
  label: string
  clientId: number
  clientName: string
  productId: number
  preApproved: {
    product_type: string
    product_name: string
    amount: number
    term_months: number
    interest_rate: number
    monthly_payment: number
  }
}

export interface GameNotification {
  id: string
  type: 'success' | 'error' | 'info' | 'warning' | 'approval'
  message: string
  timestamp: number
  action?: GameNotificationAction
  persistent?: boolean
  meta?: Record<string, unknown>
}

export interface Transaction {
  id: string
  timestamp: number
  type: 'revenue' | 'expense'
  category: TransactionCategory
  description: string
  amount: number
  day: number
  period: DayPeriod
}
