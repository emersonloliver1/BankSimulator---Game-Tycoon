export interface GuicheTickResult {
  employee_id: number
  employee_name: string
  client_id: number
  client_name: string
  action_type: string
  success: boolean
  revenue: number
  satisfaction_change: number
}

export interface GuicheState {
  employee_id: number
  status: 'idle' | 'served' | 'cooldown'
  cooldown_remaining: number
}

export interface GuicheTickResponse {
  results: GuicheTickResult[]
  guiche_states: GuicheState[]
}

// Banking Terminal - Chat types
export interface ChatDialogueOption {
  id: string
  text: string
  quality: 'good' | 'neutral' | 'bad'
}

export interface ChatStartResponse {
  greeting: string
  options: ChatDialogueOption[]
  turn: number
  total_turns: number
  client_personality?: string | null
}

export interface ChatInteractResponse {
  client_response: {
    text: string
    mood: string
  }
  next_options: ChatDialogueOption[]
  is_final: boolean
}

export interface ChatResolveResponse {
  accepted: boolean
  chance: number
  message: string
}

export type ChatMood = 'positive' | 'neutral' | 'negative'

export interface ChatMessage {
  id: string
  sender: 'system' | 'employee' | 'client'
  text: string
  mood?: ChatMood
  timestamp: number
}

export interface PortfolioClient {
  id: number
  name: string
  person_type: 'pf' | 'pj'
  cpf?: string
  cnpj?: string
  income: number
  monthly_revenue?: number
  credit_score: number
  internal_score: number
  serasim_score?: number
  risk_profile: string
  satisfaction: number
  personality?: string
  is_bank_client: boolean
  relationship_start?: string
  company_legal_name?: string
  trade_name?: string
  company_size?: 'mei' | 'micro' | 'pequena' | 'media'
  products_count?: number
}
