"use client"

import { useState, useEffect, useCallback } from "react"
import { motion } from "framer-motion"
import {
  CheckCircle2, XCircle,
} from "lucide-react"
import { api } from "@/lib/api"
import { useGameStore } from "@/lib/store"
import type { Client, CreditCommitteeSubmitResponse, RegistrationDecision, CompleteRegistrationResponse } from "@/lib/types"
import { getFollowUpDemandTypeForProductType, isFollowUpDemandType } from "@/lib/credit-flow"
import { SectionHeader, ActionButton } from "./SharedComponents"
import { PostRegistrationFlow } from "./PostRegistrationFlow"
import type { RegistrationResult } from "./types"
import {
  CommitteeResultPanel,
  CommitteeSubmissionPanel,
  DecisionLoadingPanel,
  DecisionOverview,
  OverridePanel,
  ProductOffersSection,
} from "./DecisionPanels"
import { buildDecisionDeskModel } from "./decision-model"

export function StepDecision({
  client,
  sessionId,
  playerRole,
  onComplete,
}: {
  client: Client
  sessionId: number
  playerRole: string
  onComplete: (result: RegistrationResult) => void
}) {
  const [loading, setLoading] = useState(true)
  const [decision, setDecision] = useState<RegistrationDecision | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [overriding, setOverriding] = useState(false)
  const [completing, setCompleting] = useState(false)
  const [selectedCrossSell, setSelectedCrossSell] = useState<Set<number>>(new Set())
  const [committeeLoading, setCommitteeLoading] = useState(false)
  const [committeeResult, setCommitteeResult] = useState<CreditCommitteeSubmitResponse | null>(null)
  const [completionResult, setCompletionResult] = useState<CompleteRegistrationResponse | null>(null)
  const products = useGameStore((s) => s.products)
  const refreshProducts = useGameStore((s) => s.refreshProducts)

  useEffect(() => {
    if (products.length === 0) refreshProducts()
  }, [products.length, refreshProducts])

  const canOverride = Boolean(
    decision?.can_override &&
    (playerRole === "manager" || playerRole === "director" || playerRole === "owner")
  )

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const result = await api.evaluateRegistration(sessionId, client.id)
        if (!cancelled) setDecision(result)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Erro na avaliacao")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 2800)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [sessionId, client.id])

  const toggleCrossSell = useCallback((productId: number) => {
    setSelectedCrossSell((prev) => {
      const next = new Set(prev)
      if (next.has(productId)) next.delete(productId)
      else next.add(productId)
      return next
    })
  }, [])

  const pendingCreditProduct = isFollowUpDemandType(client.demand_type)
    ? products.find((p) => {
        if (!p.is_active) return false
        return getFollowUpDemandTypeForProductType(p.product_type) === client.demand_type
      }) ?? null
    : null
  const pendingCDBProduct: typeof products[0] | null = null

  const handleComplete = useCallback(async () => {
    if (!decision) return
    setCompleting(true)
    try {
      const allIds = new Set(selectedCrossSell)
      const requestedType = client.demand_type === "buy_card" ? "credit_card"
        : client.demand_type === "open_account" ? "checking_account" : null
      if (requestedType) {
        const rp = products.find((p) => p.product_type === requestedType && p.is_active)
        if (rp) allIds.add(rp.id)
      }
      const result = await api.completeRegistration(sessionId, client.id, decision.approved, Array.from(allIds))
      if (decision.approved && (result.created_accounts?.length > 0 || result.created_products?.length > 0 || pendingCreditProduct || pendingCDBProduct)) {
        setCompletionResult(result)
        setCompleting(false)
      } else {
        onComplete({
          approved: decision.approved,
          nextDemandType: pendingCreditProduct ? getFollowUpDemandTypeForProductType(pendingCreditProduct.product_type) ?? undefined : undefined,
          nextProductId: pendingCreditProduct?.id,
        })
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao concluir")
      setCompleting(false)
    }
  }, [decision, sessionId, client.id, onComplete, selectedCrossSell, products, client.demand_type, pendingCreditProduct, pendingCDBProduct])

  const handleOverride = useCallback(
    async (approve: boolean) => {
      setOverriding(true)
      try {
        await api.overrideRegistration(sessionId, client.id, approve, "Intervencao manual do gestor")
        onComplete({
          approved: approve,
          nextDemandType: approve && pendingCreditProduct ? getFollowUpDemandTypeForProductType(pendingCreditProduct.product_type) ?? undefined : undefined,
          nextProductId: approve ? pendingCreditProduct?.id : undefined,
        })
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erro na intervencao")
        setOverriding(false)
      }
    },
    [sessionId, client.id, onComplete, pendingCreditProduct],
  )

  const handleCommitteeSubmit = useCallback(async () => {
    setCommitteeLoading(true)
    try {
      const details = client.demand_details || {}
      const targetProductType =
        client.demand_type === "buy_card"
          ? "credit_card"
          : client.demand_type === "request_mortgage"
            ? "mortgage"
            : client.demand_type === "request_working_capital"
              ? "working_capital"
              : details.purpose === "payroll"
                ? "payroll_loan"
                : "personal_loan"
      const requestedProduct = products.find((p) => p.product_type === targetProductType && p.is_active)
      if (!requestedProduct) {
        setError("Nenhum produto ativo para enviar ao comite")
        return
      }
      const payload: Record<string, unknown> = {
        demand_type: client.demand_type,
        product_id: requestedProduct.id,
      }
      if (client.demand_type === "buy_card") {
        if (typeof details.desired_limit === "number") payload.desired_limit = details.desired_limit
        if (typeof details.card_tier === "string") payload.card_tier = details.card_tier
      } else if (client.demand_type === "request_mortgage") {
        if (typeof details.property_value === "number") payload.property_value = details.property_value
        if (typeof details.down_payment === "number") payload.down_payment = details.down_payment
        if (typeof details.term_months === "number") payload.term_months = details.term_months
        if (typeof details.amortization_type === "string") payload.amortization_type = details.amortization_type
      } else {
        if (typeof details.amount === "number") payload.amount = details.amount
        if (typeof details.term_months === "number") payload.term_months = details.term_months
      }
      const result = await api.submitCreditCommittee(sessionId, client.id, payload)
      setCommitteeResult(result)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao submeter ao comite")
    } finally {
      setCommitteeLoading(false)
    }
  }, [sessionId, client.id, client.demand_details, client.demand_type, products])

  const handleCommitteeFinalize = useCallback(() => {
    if (!committeeResult) return
    if (committeeResult.status === "approved_immediate") {
      onComplete({
        approved: true,
        message: "Comitê aprovou imediatamente a operação",
      })
      return
    }
    if (committeeResult.status === "pending_analysis") {
      onComplete({
        approved: false,
        committeePending: true,
        committeeCaseId: committeeResult.case_id,
        committeeStatus: committeeResult.status,
        message: `Comitê em análise até o fim do dia: ${client.name}`,
      })
      return
    }
    onComplete({ approved: false, message: "Comitê reprovou a operação na triagem inicial" })
  }, [committeeResult, onComplete, client.name])

  const isCreditRequest =
    client.demand_type === "loan_request" ||
    client.demand_type === "request_mortgage" ||
    client.demand_type === "request_working_capital"
  const isCardRequest = client.demand_type === "buy_card"
  const usesCommittee = (isCreditRequest || isCardRequest) && decision?.approved === false
  const hasCreditDefense = isCreditRequest || isCardRequest
  const primaryRiskFactor = decision?.risk_factors?.find((factor) => factor.severity === "high")
    ?? decision?.risk_factors?.find((factor) => factor.severity === "medium")
    ?? decision?.risk_factors?.[0]
  const recommendedActionLabel = loading
    ? "Analise em processamento"
    : committeeResult
      ? committeeResult.status === "approved_immediate"
        ? "Comite aprovou a operacao imediatamente"
        : committeeResult.status === "pending_analysis"
          ? "Caso enviado ao comite para resposta no fim do dia"
          : "Comite reprovou o caso na triagem inicial"
      : decision?.approved
        ? "Confirmar onboarding e continuidade comercial"
        : usesCommittee
          ? "Encaminhar para comite ou manter reprova"
          : hasCreditDefense
            ? "Encaminhar para defesa de credito ou manter reprova"
          : "Registrar decisao final da mesa"
  const finalActionState = committeeResult
    ? committeeResult.status === "approved_immediate"
      ? "Aprovacao imediata"
      : committeeResult.status === "pending_analysis"
        ? "Em analise"
        : "Reprovado"
    : completionResult
      ? "Cadastro concluido"
      : "Aguardando operador"
  const deskModel = decision
    ? buildDecisionDeskModel({
        client,
        decision,
        committeeResult,
        canOverride,
        hasCreditDefense,
        recommendedActionLabel,
        finalActionState,
        primaryRiskFactor,
      })
    : null

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-4"
    >
      <SectionHeader label="Decisao do Sistema" color="amber" />

      {loading && (
        <DecisionLoadingPanel />
      )}

      {error && !loading && (
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-500/[0.06] border border-red-200 dark:border-red-500/15 text-center">
          <XCircle className="w-6 h-6 text-red-400 mx-auto mb-2" />
          <p className="text-sm text-red-400 font-mono font-bold">{error}</p>
        </div>
      )}

      {/* Completion screen — with post-registration modals (loan, CDB) */}
      {completionResult && (
        <PostRegistrationFlow
          sessionId={sessionId}
          client={client}
          completionResult={completionResult}
          pendingCreditProduct={pendingCreditProduct}
          pendingCDBProduct={pendingCDBProduct}
          onComplete={onComplete}
        />
      )}

      {decision && deskModel && !loading && !completionResult && (
        <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="space-y-4">
          <DecisionOverview
            decision={decision}
            model={deskModel}
            canOverride={canOverride}
            hasCreditDefense={hasCreditDefense}
            primaryRiskFactor={primaryRiskFactor}
          />

          {/* Credit Defense section - for denied loan/card requests */}
          {usesCommittee && !committeeResult && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              className="space-y-3"
            >
              <CommitteeSubmissionPanel committeeLoading={committeeLoading} onSubmit={handleCommitteeSubmit} />
            </motion.div>
          )}

          {committeeResult && (
            <CommitteeResultPanel result={committeeResult} onFinalize={handleCommitteeFinalize} />
          )}

          {/* Available products & limits */}
          {decision.approved && products.length > 0 && !usesCommittee && (
            <ProductOffersSection
              client={client}
              products={products}
              selectedCrossSell={selectedCrossSell}
              onToggle={toggleCrossSell}
            />
          )}

          {/* Override section */}
          {canOverride && !committeeResult && (
            <OverridePanel
              approved={decision.approved}
              loading={overriding}
              onOverride={() => handleOverride(!decision.approved)}
            />
          )}

          {/* Complete - hide when defense result is showing */}
          {!committeeResult && !usesCommittee && (
            <ActionButton
              onClick={handleComplete}
              label={selectedCrossSell.size > 0
                ? `> Concluir Cadastro + ${selectedCrossSell.size} produto${selectedCrossSell.size > 1 ? "s" : ""}`
                : "> Concluir Cadastro"}
              icon={CheckCircle2}
              variant={decision.approved ? "primary" : "ghost"}
              loading={completing}
            />
          )}
        </motion.div>
      )}
    </motion.div>
  )
}
