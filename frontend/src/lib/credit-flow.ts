import type { Client, DemandType, Product } from "./types"

export type FollowUpDemandType = Extract<
  DemandType,
  "loan_request" | "request_mortgage" | "request_working_capital" | "buy_pension"
>

export type CreditDemandType = Extract<
  FollowUpDemandType,
  "loan_request" | "request_mortgage" | "request_working_capital"
>

const FOLLOW_UP_LABELS: Record<FollowUpDemandType, string> = {
  loan_request: "Emprestimo",
  request_mortgage: "Financiamento",
  request_working_capital: "Capital de Giro",
  buy_pension: "Previdencia Privada",
}

const PRODUCT_TO_FOLLOW_UP_DEMAND: Record<string, FollowUpDemandType> = {
  personal_loan: "loan_request",
  payroll_loan: "loan_request",
  mortgage: "request_mortgage",
  working_capital: "request_working_capital",
  pension: "buy_pension",
}

export function isCreditDemandType(value: string | null | undefined): value is CreditDemandType {
  return value === "loan_request" || value === "request_mortgage" || value === "request_working_capital"
}

export function isFollowUpDemandType(value: string | null | undefined): value is FollowUpDemandType {
  return isCreditDemandType(value) || value === "buy_pension"
}

export function getFollowUpDemandTypeForProductType(productType: string | null | undefined): FollowUpDemandType | null {
  if (!productType) return null
  return PRODUCT_TO_FOLLOW_UP_DEMAND[productType] ?? null
}

export function getCreditDemandTypeForProductType(productType: string | null | undefined): CreditDemandType | null {
  const demandType = getFollowUpDemandTypeForProductType(productType)
  return isCreditDemandType(demandType) ? demandType : null
}

export function getFollowUpDemandTypeForProduct(product: Pick<Product, "product_type"> | null | undefined): FollowUpDemandType | null {
  return getFollowUpDemandTypeForProductType(product?.product_type)
}

export function getCreditDemandTypeForProduct(product: Pick<Product, "product_type"> | null | undefined): CreditDemandType | null {
  return getCreditDemandTypeForProductType(product?.product_type)
}

export function resolveClientFollowUpDemandType(client: Pick<Client, "demand_type" | "demand_details">): FollowUpDemandType | null {
  if (isFollowUpDemandType(client.demand_type)) {
    return client.demand_type
  }

  const followUpDemandType = client.demand_details?.follow_up_demand_type
  if (typeof followUpDemandType === "string" && isFollowUpDemandType(followUpDemandType)) {
    return followUpDemandType
  }

  const productType = client.demand_details?.product_type
  if (typeof productType === "string") {
    return getFollowUpDemandTypeForProductType(productType)
  }

  return null
}

export function resolveClientCreditDemandType(client: Pick<Client, "demand_type" | "demand_details">): CreditDemandType | null {
  const demandType = resolveClientFollowUpDemandType(client)
  return isCreditDemandType(demandType) ? demandType : null
}

export function getFollowUpLabel(demandType: FollowUpDemandType | null | undefined): string {
  if (!demandType) return "Atendimento"
  return FOLLOW_UP_LABELS[demandType]
}

export function getCreditFlowLabel(demandType: CreditDemandType | null | undefined): string {
  return getFollowUpLabel(demandType)
}
