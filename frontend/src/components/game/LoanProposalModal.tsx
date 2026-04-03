"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion } from "framer-motion"
import { CheckCircle2, XCircle } from "lucide-react"
import { api } from "@/lib/api"
import type { ClientReactionResponse, CollateralInfo, CollateralType, CreditCommitteeSubmitResponse, LoanProposalResponse } from "@/lib/types"
import { useKeyboardScope } from "@/hooks/useKeyboardScope"
import { ActionButton, LoanProposalShell, TerminalLines } from "./loan-proposal/chrome"
import { calcMonthlyPayment, getFinancialContext } from "./loan-proposal/helpers"
import { AutoMode, ManualMode, PackagesMode } from "./loan-proposal/modes"
import { ClientReaction, CommitteeDecision } from "./loan-proposal/outcomes"
import type { CounterOffer, PackageType, ProposalData, ProposalMode, ReactionType, SentProposal } from "./loan-proposal/types"
import type { LoanProposalCompletion, LoanProposalModalProps } from "./loan-proposal/types"

type ModalPhase = "loading" | "proposal" | "submitting" | "reaction"

export function LoanProposalModal({
  client,
  sessionId,
  productId,
  preApproved = false,
  onComplete,
  onClose,
}: LoanProposalModalProps) {
  const scopeRef = useRef<HTMLDivElement | null>(null)

  useKeyboardScope({
    rootRef: scopeRef,
    onEscape: onClose,
    enterActivatesPrimary: true,
    autoFocus: "primary",
  })

  const [phase, setPhase] = useState<ModalPhase>("loading")
  const [mode, setMode] = useState<ProposalMode>("auto")
  const [error, setError] = useState<string | null>(null)
  const [proposalData, setProposalData] = useState<ProposalData | null>(null)
  const [manualAmount, setManualAmount] = useState(0)
  const [manualTerm, setManualTerm] = useState(12)
  const [manualRate, setManualRate] = useState(0)
  const [collateralType, setCollateralType] = useState<CollateralType>("none")
  const [collateralValue, setCollateralValue] = useState(0)
  const [collateralInfo, setCollateralInfo] = useState<CollateralInfo | null>(null)
  const [selectedPackage, setSelectedPackage] = useState<PackageType | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [reaction, setReaction] = useState<ReactionType | null>(null)
  const [rejectReason, setRejectReason] = useState("")
  const [counterOffer, setCounterOffer] = useState<CounterOffer | null>(null)
  const [sentProposal, setSentProposal] = useState<SentProposal | null>(null)
  const [acceptingCounter, setAcceptingCounter] = useState(false)
  const [committeeSubmitting, setCommitteeSubmitting] = useState(false)
  const [committeeResult, setCommitteeResult] = useState<CreditCommitteeSubmitResponse | null>(null)
  const financialContext = getFinancialContext(client)

  const submitToCommittee = useCallback(async (proposal: { amount: number; term_months: number; interest_rate: number }) => {
    setCommitteeSubmitting(true)
    try {
      const result = await api.submitCreditCommittee(sessionId, client.id, {
        demand_type: client.demand_type,
        product_id: productId,
        amount: proposal.amount,
        term_months: proposal.term_months,
        interest_rate: proposal.interest_rate,
      })
      setCommitteeResult(result)
      return result
    } finally {
      setCommitteeSubmitting(false)
    }
  }, [sessionId, client.id, client.demand_type, productId])

  useEffect(() => {
    let cancelled = false

    const loadData = async () => {
      try {
        const result = await api.getLoanProposal(sessionId, client.id, productId) as LoanProposalResponse
        if (cancelled) return

        const source = result as LoanProposalResponse & { auto_proposal?: LoanProposalResponse["auto_proposal"] }
        const auto = source.auto_proposal || result.auto_proposal || {
          amount: 10000,
          term_months: 24,
          interest_rate: 2.5,
          monthly_payment: 0,
          total_cost: 0,
          income_commitment_pct: 0,
        }
        const limits = result.limits || {
          max_amount: Math.max(financialContext.base * 24, 50000),
          min_amount: 1000,
          max_term: 60,
          min_term: 3,
          min_rate: 0.5,
          max_rate: 8,
        }

        const data: ProposalData = {
          amount: auto.amount,
          min_amount: limits.min_amount,
          max_amount: limits.max_amount,
          term_months: auto.term_months,
          min_term: limits.min_term,
          max_term: limits.max_term,
          interest_rate: auto.interest_rate,
          min_rate: limits.min_rate,
          max_rate: limits.max_rate,
          monthly_payment: calcMonthlyPayment(auto.amount, auto.interest_rate, auto.term_months),
          total_cost: calcMonthlyPayment(auto.amount, auto.interest_rate, auto.term_months) * auto.term_months,
          income_commitment: financialContext.base > 0
            ? (calcMonthlyPayment(auto.amount, auto.interest_rate, auto.term_months) / financialContext.base) * 100
            : 0,
          packages: [],
        }

        const demand = client.demand_details || {}
        if (typeof demand.amount === "number" && demand.amount > 0) {
          data.amount = Math.max(data.min_amount, Math.min(demand.amount, data.max_amount))
        }
        if (typeof demand.term_months === "number" && demand.term_months > 0) {
          data.term_months = Math.max(data.min_term, Math.min(demand.term_months, data.max_term))
        }

        const apiPackages = result.packages
        if (apiPackages?.length === 3) {
          const packageTypes: PackageType[] = ["conservative", "moderate", "aggressive"]
          data.packages = apiPackages.map((pkg, index) => {
            const monthly = calcMonthlyPayment(pkg.amount, pkg.interest_rate, pkg.term_months)
            return {
              type: packageTypes[index],
              label: pkg.label,
              amount: pkg.amount,
              term_months: pkg.term_months,
              interest_rate: pkg.interest_rate,
              monthly_payment: monthly,
              total_cost: monthly * pkg.term_months,
              income_commitment: financialContext.base > 0 ? (monthly / financialContext.base) * 100 : 0,
            }
          })
        } else {
          const presets: Array<{ type: PackageType; factor: number; termFactor: number; rateFactor: number; label: string }> = [
            { type: "conservative", factor: 0.6, termFactor: 1.35, rateFactor: 0.84, label: "Conservador" },
            { type: "moderate", factor: 1.0, termFactor: 1.0, rateFactor: 1.0, label: "Moderado" },
            { type: "aggressive", factor: 1.35, termFactor: 0.7, rateFactor: 1.25, label: "Agressivo" },
          ]
          data.packages = presets.map((preset) => {
            const amount = Math.round(Math.min(data.max_amount, Math.max(data.min_amount, data.amount * preset.factor)) / 100) * 100
            const term = Math.max(data.min_term, Math.min(data.max_term, Math.round(data.term_months * preset.termFactor)))
            const rate = Math.max(data.min_rate, Math.min(data.max_rate, Number((data.interest_rate * preset.rateFactor).toFixed(2))))
            const monthly = calcMonthlyPayment(amount, rate, term)
            return {
              type: preset.type,
              label: preset.label,
              amount,
              term_months: term,
              interest_rate: rate,
              monthly_payment: monthly,
              total_cost: monthly * term,
              income_commitment: financialContext.base > 0 ? (monthly / financialContext.base) * 100 : 0,
            }
          })
        }

        setProposalData(data)
        setManualAmount(data.amount)
        setManualTerm(data.term_months)
        setManualRate(data.interest_rate)
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Erro ao carregar proposta")
      }
    }

    const timer = setTimeout(loadData, 2800)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [sessionId, client.id, productId, client.demand_details, financialContext.base])

  useEffect(() => {
    if (proposalData && phase === "loading") setPhase("proposal")
  }, [proposalData, phase])

  const getSubmissionPayload = useCallback(() => {
    if (!proposalData) return null
    const base: Record<string, unknown> = { product_id: productId, preapproved: preApproved }

    // Attach collateral fields when type is not 'none'
    if (collateralType !== "none" && collateralValue > 0) {
      base.collateral_type = collateralType
      base.collateral_value = collateralValue
    }

    if (mode === "auto") {
      return { ...base, amount: proposalData.amount, term_months: proposalData.term_months, interest_rate: proposalData.interest_rate, mode: "auto" as const }
    }
    if (mode === "manual") {
      return { ...base, amount: manualAmount, term_months: manualTerm, interest_rate: manualRate, mode: "manual" as const }
    }

    if (!selectedPackage) return null
    const pkg = proposalData.packages.find((item) => item.type === selectedPackage)
    if (!pkg) return null
    return { ...base, amount: pkg.amount, term_months: pkg.term_months, interest_rate: pkg.interest_rate, mode: "package" as const, package_type: selectedPackage }
  }, [proposalData, productId, preApproved, mode, manualAmount, manualTerm, manualRate, selectedPackage, collateralType, collateralValue])

  const handleSubmit = useCallback(async () => {
    const payload = getSubmissionPayload()
    if (!payload) return

    setSubmitting(true)
    setPhase("submitting")
    setSentProposal({
      amount: payload.amount,
      term_months: payload.term_months,
      interest_rate: payload.interest_rate,
      monthly_payment: calcMonthlyPayment(payload.amount, payload.interest_rate, payload.term_months),
    })

    try {
      const result = await api.submitLoanProposal(sessionId, client.id, payload) as ClientReactionResponse & Record<string, unknown>
      const status = String(result.status || result.reaction || "accepted")

      if (status === "accepted" || status === "approved") {
        if (preApproved) {
          setReaction("accepted")
        } else {
          await submitToCommittee(payload)
        }
      } else if (status === "rejected" || status === "denied") {
        setReaction("rejected")
        setRejectReason(String(result.reason || result.message || "O cliente nao aceitou as condicoes propostas."))
      } else if (status === "counter" || status === "counter_proposal" || status === "counter-proposal") {
        const counter = (result.counter_proposal || result.counter_offer || result.counter || {}) as Record<string, unknown>
        setReaction("counter")
        setCounterOffer({
          amount: Number(counter.amount || payload.amount),
          term_months: Number(counter.term_months || payload.term_months),
          interest_rate: Number(counter.interest_rate || payload.interest_rate),
          monthly_payment: Number(counter.monthly_payment || calcMonthlyPayment(
            Number(counter.amount || payload.amount),
            Number(counter.interest_rate || payload.interest_rate),
            Number(counter.term_months || payload.term_months),
          )),
        })
      } else {
        setReaction("accepted")
      }

      setPhase("reaction")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erro ao enviar proposta")
      setPhase("proposal")
    } finally {
      setSubmitting(false)
    }
  }, [client.id, getSubmissionPayload, preApproved, sessionId, submitToCommittee])

  const handleAcceptCounter = useCallback(async () => {
    if (!counterOffer) return
    setAcceptingCounter(true)

    try {
      await submitToCommittee(counterOffer)
      setSentProposal({
        amount: counterOffer.amount,
        term_months: counterOffer.term_months,
        interest_rate: counterOffer.interest_rate,
        monthly_payment: counterOffer.monthly_payment || calcMonthlyPayment(counterOffer.amount, counterOffer.interest_rate, counterOffer.term_months),
      })
      setPhase("reaction")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erro ao aceitar contraproposta")
    } finally {
      setAcceptingCounter(false)
    }
  }, [counterOffer, submitToCommittee])

  const phaseLabel = useMemo(() => {
    switch (phase) {
      case "loading":
        return "Carregando"
      case "proposal":
        return "Proposta"
      case "submitting":
        return "Enviando"
      case "reaction":
        return "Resultado"
      default:
        return "Mesa"
    }
  }, [phase])

  const loadingLines = [
    "Iniciando modulo de emprestimos...",
    `Carregando perfil do cliente #${client.id}...`,
    "Consultando politicas vigentes da mesa...",
    "Calculando faixa elegivel, taxa e prazo...",
    "Preparando dossie da proposta...",
  ]

  return createPortal(
    <AnimatePresence>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="absolute inset-0 bg-game-overlay-heavy backdrop-blur-sm" />

        <LoanProposalShell
          client={client}
          sessionId={sessionId}
          phaseLabel={phaseLabel}
          scopeRef={scopeRef}
          mode={mode}
          showModes={phase === "proposal"}
          onModeChange={setMode}
          onClose={onClose}
        >
          {error && (
            <div className="mb-4 rounded-xl border border-red-500/15 bg-red-500/[0.06] p-4 text-center">
              <XCircle className="mx-auto mb-2 h-6 w-6 text-red-400" />
              <p className="text-sm font-mono font-bold text-red-400">{error}</p>
            </div>
          )}

          <AnimatePresence mode="wait">
            {phase === "loading" && (
              <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="py-10">
                <TerminalLines lines={loadingLines} />
              </motion.div>
            )}

            {phase === "proposal" && proposalData && (
              <motion.div key="proposal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <AnimatePresence mode="wait">
                  {mode === "auto" && <AutoMode key="auto" proposal={proposalData} client={client} onSubmit={handleSubmit} submitting={submitting} />}
                  {mode === "manual" && (
                    <ManualMode
                      key="manual"
                      proposal={proposalData}
                      client={client}
                      sessionId={sessionId}
                      onSubmit={handleSubmit}
                      submitting={submitting}
                      amount={manualAmount}
                      term={manualTerm}
                      rate={manualRate}
                      onAmountChange={setManualAmount}
                      onTermChange={setManualTerm}
                      onRateChange={setManualRate}
                      collateralType={collateralType}
                      collateralValue={collateralValue}
                      collateralInfo={collateralInfo}
                      onCollateralTypeChange={setCollateralType}
                      onCollateralValueChange={setCollateralValue}
                      onCollateralInfoChange={setCollateralInfo}
                    />
                  )}
                  {mode === "packages" && (
                    <PackagesMode
                      key="packages"
                      proposal={proposalData}
                      client={client}
                      onSubmit={handleSubmit}
                      submitting={submitting}
                      selectedPackage={selectedPackage}
                      onSelectPackage={setSelectedPackage}
                    />
                  )}
                </AnimatePresence>
              </motion.div>
            )}

            {phase === "submitting" && (
              <motion.div key="submitting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4 py-10">
                <TerminalLines
                  lines={[
                    "Transmitindo proposta para decisao do cliente...",
                    "Capturando resposta comercial...",
                    committeeSubmitting ? "Encaminhando aceite para comite..." : "Consolidando retorno operacional...",
                  ]}
                />
              </motion.div>
            )}

            {phase === "reaction" && committeeResult && (
              <motion.div key="committee" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <CommitteeDecision result={committeeResult} onClose={onComplete} />
              </motion.div>
            )}

            {phase === "reaction" && reaction && sentProposal && !committeeResult && (
              <motion.div key="reaction" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <ClientReaction
                  reaction={reaction}
                  originalProposal={sentProposal}
                  counterOffer={counterOffer}
                  onAcceptCounter={handleAcceptCounter}
                  onRejectCounter={() => onComplete({ status: "client_rejected" })}
                  onClose={onComplete}
                  acceptingCounter={acceptingCounter || committeeSubmitting}
                  rejectReason={rejectReason}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {phase === "proposal" && !proposalData && !error && (
            <ActionButton onClick={onClose} label="> Fechar Mesa" icon={CheckCircle2} variant="ghost" />
          )}
        </LoanProposalShell>
      </motion.div>
    </AnimatePresence>,
    document.body,
  )
}

export type { LoanProposalCompletion }
