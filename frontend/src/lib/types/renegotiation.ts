export interface RenegotiationOffer {
  key: string
  label: string
  monthly_payment: number
  term_months: number
  interest_rate: number
  late_fee_discount_pct: number
  projected_recovery: number
  payment_relief_pct: number
}

export interface RenegotiationHistoryItem {
  id: number
  target_type: 'loan' | 'card'
  target_id: number
  status: 'accepted' | 'rejected' | string
  origin: string
  created_day: number
  week_number: number
  debt_amount: number
  projected_recovery: number
  offered_terms: Record<string, unknown>
  outcome: Record<string, unknown>
  created_at: string
}

export interface RenegotiationPreview {
  eligible: boolean
  target_type: 'loan' | 'card'
  target_id: number
  debt_amount: number
  current_payment: number
  payment_label: string
  reasons: string[]
  limits: Record<string, number>
  recommended_offer_key: string | null
  offers: RenegotiationOffer[]
  last_case: RenegotiationHistoryItem | null
}

export interface RenegotiationSubmitPayload {
  offer_key?: string
  term_months?: number
  interest_rate?: number
  late_fee_discount_pct?: number
}

export interface RenegotiationSubmitResult {
  success: boolean
  accepted: boolean
  message: string
  reaction_chance: number
  reaction_reason: string
  case: RenegotiationHistoryItem | null
  applied_terms: Record<string, unknown> | null
}
