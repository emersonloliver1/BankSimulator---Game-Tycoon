import type { Client, SerasimConsultResponse, RegistrationDecision, Product } from "@/lib/types"
import type { FollowUpDemandType } from "@/lib/credit-flow"

export interface RegistrationResult {
  approved: boolean
  committeePending?: boolean
  committeeCaseId?: number
  committeeStatus?: string
  message?: string
  nextDemandType?: FollowUpDemandType
  nextProductId?: number
  pendingCDBProductId?: number
  loanContracted?: boolean
}

export interface RegistrationModalProps {
  client: Client
  sessionId: number
  playerRole: string
  onComplete: (result: RegistrationResult) => void
  onClose: () => void
}

export interface IncomeVerification {
  declared: number
  actual: number
  match: boolean
}

export type { Client, SerasimConsultResponse, RegistrationDecision, Product }
