"use client"

import type { Client, CreditCommitteeSubmitResponse, RegistrationDecision, RiskFactor } from "@/lib/types"
import { formatMoney } from "./helpers"

export const ANALYSIS_STEPS = [
  "Consolidando dados cadastrais e comprovacao de renda",
  "Lendo consulta Serasim e exposicao externa",
  "Aplicando score interno e politica vigente",
  "Classificando risco, alcada e margem comercial",
  "Emitindo parecer final da mesa de cadastro",
]

export interface DecisionDeskModel {
  protocol: string
  deskStatus: string
  queueLabel: string
  approvalLevel: string
  slaLabel: string
  documentStatus: string
  routeLabel: string
  commercialCondition: string
  rationale: string
  impediments: string[]
  mitigants: string[]
  conditions: string[]
  dominantRiskLabel: string
  dominantRiskDetail: string
  dominantRiskTone: string
  operatorGuidance: string
}

function getDecisionProtocol(client: Client) {
  const scoreSeed = client.serasim_score || client.credit_score || 0
  return `REG-${String(client.id).padStart(5, "0")}-${String(scoreSeed).padStart(3, "0")}`
}

function getDominantRiskTone(factor?: RiskFactor) {
  if (!factor) return "#10b981"
  if (factor.severity === "high") return "#ef4444"
  if (factor.severity === "medium") return "#f59e0b"
  if (factor.severity === "low") return "#38bdf8"
  return "#10b981"
}

export function buildDecisionDeskModel({
  client,
  decision,
  committeeResult,
  canOverride,
  hasCreditDefense,
  recommendedActionLabel,
  finalActionState,
  primaryRiskFactor,
}: {
  client: Client
  decision: RegistrationDecision
  committeeResult: CreditCommitteeSubmitResponse | null
  canOverride: boolean
  hasCreditDefense: boolean
  recommendedActionLabel: string
  finalActionState: string
  primaryRiskFactor?: RiskFactor
}): DecisionDeskModel {
  const riskFactors = decision.risk_factors || []
  const positiveFactors = riskFactors.filter((factor) => factor.severity === "positive" || factor.severity === "low")
  const restrictiveFactors = riskFactors.filter((factor) => factor.severity === "high" || factor.severity === "medium")
  const protocol = getDecisionProtocol(client)
  const documentStatus = client.income_verified ? "Dossie validado" : "Comprovacao pendente"
  const approvalLevel = canOverride
    ? "Alcada gerencial"
    : committeeResult
      ? "Escalada ao comite"
      : decision.approved
        ? "Mesa automatizada"
        : hasCreditDefense
          ? "Mesa com defesa"
          : "Mesa final"
  const queueLabel = committeeResult?.status === "pending_analysis"
    ? "Fila EOD / comite"
    : decision.approved
      ? "Fila de onboarding"
      : hasCreditDefense
        ? "Fila de excecao"
        : "Fila de encerramento"
  const slaLabel = committeeResult?.status === "pending_analysis"
    ? "Resposta no fechamento do dia"
    : decision.approved
      ? "Tratativa imediata"
      : "Encerrar nesta interacao"
  const routeLabel = decision.approved
    ? "Cadastro > onboarding > continuidade comercial"
    : hasCreditDefense
      ? "Cadastro > mesa > comite/encerramento"
      : "Cadastro > encerramento"
  const commercialCondition = decision.offered_amount != null
    ? `Oferta condicionada em ${formatMoney(decision.offered_amount)}`
    : decision.approved
      ? "Sem condicionantes comerciais adicionais"
      : "Sem oferta comercial liberada"
  const impediments = restrictiveFactors.map((factor) => `${factor.label}: ${factor.detail}`)
  const fallbackImpediments = decision.approved ? [] : decision.reasons
  const mitigants = positiveFactors.map((factor) => `${factor.label}: ${factor.detail}`)
  if (client.income_verified) {
    mitigants.unshift("Comprovacao de renda/faturamento validada na mesa")
  }
  if (decision.approved && mitigants.length === 0) {
    mitigants.push("Perfil enquadrado na politica vigente do banco")
  }
  const conditions = [
    commercialCondition,
    `Tratamento operacional: ${finalActionState}`,
    `Acao recomendada: ${recommendedActionLabel}`,
  ]
  if (committeeResult?.status === "pending_analysis") {
    conditions.push(`Custo operacional de analise: ${formatMoney(committeeResult.analysis_fee)}`)
  }
  return {
    protocol,
    deskStatus: finalActionState,
    queueLabel,
    approvalLevel,
    slaLabel,
    documentStatus,
    routeLabel,
    commercialCondition,
    rationale: recommendedActionLabel,
    impediments: impediments.length > 0 ? impediments : fallbackImpediments,
    mitigants,
    conditions,
    dominantRiskLabel: primaryRiskFactor?.label || "Sem alertas dominantes",
    dominantRiskDetail: primaryRiskFactor?.detail || "Parecer sem ocorrencias relevantes fora da politica.",
    dominantRiskTone: getDominantRiskTone(primaryRiskFactor),
    operatorGuidance: decision.approved
      ? "Formalize o onboarding e aproveite a janela para empacotar a oferta."
      : hasCreditDefense
        ? "Avalie a escalada para comite ou encerre mantendo o parecer da mesa."
        : "Registre o parecer final e conclua a tratativa sem escalonamento.",
  }
}
