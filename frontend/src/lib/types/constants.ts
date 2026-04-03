import type { DemandType, EconomicScenario, PlayerRole } from './core'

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
  limit_increase: 'Aumento de Limite',
  invest_cdb: 'Investimento CDB',
  request_mortgage: 'Financiamento Imobiliário',
  request_working_capital: 'Capital de Giro',
  buy_pension: 'Previdência Privada',
}

export const DEMAND_ICONS: Record<DemandType, string> = {
  open_account: 'UserPlus',
  deposit: 'ArrowDownToLine',
  withdrawal: 'ArrowUpFromLine',
  complaint: 'MessageSquareWarning',
  loan_request: 'HandCoins',
  buy_insurance: 'Shield',
  buy_card: 'CreditCard',
  limit_increase: 'TrendingUp',
  invest_cdb: 'TrendingUp',
  request_mortgage: 'Building2',
  request_working_capital: 'Briefcase',
  buy_pension: 'PiggyBank',
}

export const SCENARIO_LABELS: Record<EconomicScenario, string> = {
  stable: 'Estável',
  growth: 'Crescimento',
  recession: 'Recessão',
  crisis: 'Crise',
}

export const SERASIM_GRADE_COLORS: Record<string, string> = {
  A: '#10b981',
  B: '#22d3ee',
  C: '#f59e0b',
  D: '#f97316',
  E: '#ef4444',
}

export const PRODUCT_TYPE_LABELS: Record<string, string> = {
  checking_account: 'Conta Corrente',
  savings_account: 'Poupanca',
  personal_loan: 'Credito Pessoal',
  payroll_loan: 'Consignado',
  insurance: 'Seguro',
  credit_card: 'Cartao de Credito',
  cdb: 'CDB',
  premium_savings: 'Poupanca Premium',
  mortgage: 'Financiamento Imobiliário',
  working_capital: 'Capital de Giro',
  pension: 'Previdência Privada',
}

export const REGISTRATION_DEMANDS: DemandType[] = [
  'open_account',
  'loan_request',
  'buy_card',
  'request_mortgage',
  'request_working_capital',
  'buy_pension',
]
