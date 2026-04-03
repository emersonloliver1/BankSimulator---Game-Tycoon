"use client"

import type { BundleOffer, Client, MarketContext, RateBreakdown } from "@/lib/types"

export interface LoanProposalModalProps {
  client: Client
  sessionId: number
  productId?: number
  preApproved?: boolean
  onComplete: (result: LoanProposalCompletion) => void
  onClose: () => void
}

export interface LoanProposalCompletion {
  status: "approved" | "pending_analysis" | "client_rejected" | "rejected"
  caseId?: number
  message?: string
}

export type ProposalMode = "auto" | "manual" | "packages"
export type PackageType = "conservative" | "moderate" | "aggressive"
export type ReactionType = "accepted" | "rejected" | "counter"

export interface ProposalData {
  amount: number
  min_amount: number
  max_amount: number
  term_months: number
  min_term: number
  max_term: number
  interest_rate: number
  min_rate: number
  max_rate: number
  monthly_payment: number
  total_cost: number
  income_commitment: number
  packages: PackageData[]
  market_context?: MarketContext | null
  rate_breakdown?: RateBreakdown | null
  acceptance_estimate?: number
  bundles?: BundleOffer[]
}

export interface PackageData {
  type: PackageType
  label: string
  amount: number
  term_months: number
  interest_rate: number
  monthly_payment: number
  total_cost: number
  income_commitment: number
}

export interface CounterOffer {
  amount: number
  term_months: number
  interest_rate: number
  monthly_payment: number
}

export interface SentProposal {
  amount: number
  term_months: number
  interest_rate: number
  monthly_payment: number
}
