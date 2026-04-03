import type { PortfolioClient } from './types'

export type OpportunitySort = 'balanced' | 'conversion' | 'revenue'
export type OpportunityRiskLevel = 'baixo' | 'medio' | 'alto'

export interface PortfolioOpportunityProduct {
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

export interface PortfolioOpportunityItem {
  client_id: number
  client_name: string
  client_personality?: string | null
  products_count: number
  opportunity_score: number
  conversion_chance: number
  expected_commission: number
  risk_level: OpportunityRiskLevel
  action_hint: string
  reasoning: string
  top_product: PortfolioOpportunityProduct
  client: PortfolioClient
}

export interface PortfolioOpportunitiesResponse {
  opportunities: PortfolioOpportunityItem[]
  total: number
}
