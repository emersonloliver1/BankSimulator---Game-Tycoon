// --- Competitor / Market ---

export interface CompetitorBank {
  id: number
  name: string
  brand_color: string
  strategy: 'aggressive' | 'conservative' | 'balanced'
  capital: number
  reputation: number
  market_share: number
  base_loan_rate: number
  base_card_fee: number
  total_clients: number
  total_loans: number
}

export interface MarketRankingEntry {
  id: number
  name: string
  is_player: boolean
  capital: number
  reputation: number
  market_share: number
  total_clients: number
  total_loans: number
  base_loan_rate: number | null
  strategy: string | null
  brand_color: string
}

export interface MarketRanking {
  ranking: MarketRankingEntry[]
  player_position: number
  total_banks: number
}

export interface MarketEvent {
  id: number
  week: number
  event_type: string
  title: string
  description: string
  effect: Record<string, unknown> | null
}

// --- Shareholders ---

export interface ShareholderInfo {
  id: number
  name: string
  type: string
  shares_pct: number
  invested_amount: number
  expected_return_pct: number
  satisfaction: number
  joined_week: number
}

export interface OwnershipStructure {
  founder_pct: number
  is_public: boolean
  ipo_week: number | null
  shareholders: ShareholderInfo[]
}

export interface ValuationBreakdown {
  capital: number
  revenue_projection: number
  portfolio: number
  client_base: number
  reputation_multiplier: number
  debt: number
}

export interface ValuationData {
  total: number
  breakdown: ValuationBreakdown
}

export interface DividendInfo {
  id: number
  week: number
  total_amount: number
  per_share_amount: number
}

// --- Prestige ---

export interface PrestigePerk {
  id: string
  name: string
  description: string
  effect: Record<string, unknown>
  level?: number
}

export interface PrestigeHistoryEntry {
  id: number
  level: number
  bank_name: string
  valuation: number
  reputation: number
  weeks_played: number
  points: number
  perk: Record<string, unknown> | null
  sold_at: string | null
}

export interface PrestigeProfile {
  level: number
  total_banks_sold: number
  total_value_sold: number
  prestige_points: number
  active_perks: PrestigePerk[]
  available_perks: PrestigePerk[]
  bonuses: Record<string, unknown>
  history: PrestigeHistoryEntry[]
}

export interface PrestigeCalculation {
  total_points: number
  valuation: number
  breakdown: Record<string, number>
}
