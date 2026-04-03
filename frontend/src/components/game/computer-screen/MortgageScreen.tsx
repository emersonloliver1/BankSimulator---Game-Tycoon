"use client"

import { useEffect, useMemo, useState } from "react"
import { motion } from "framer-motion"
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  DollarSign,
  Home,
  Loader2,
  Percent,
  Shield,
  TrendingDown,
  Wallet,
  XCircle,
} from "lucide-react"
import { api } from "@/lib/api"
import { useGameStore } from "@/lib/store"
import type { Client, MortgageEvaluation } from "@/lib/types"
import type { CreditCommitteeSubmitResponse } from "@/lib/types"
import { ActionButton, DataCell, SectionHeader, formatMoney } from "./ComputerScreenShell"
import { getClientFinancialValue } from "@/lib/utils"

interface MortgageScreenProps {
  client: Client
  sessionId: number
  onClose: () => void
}

const AMORTIZATION_TYPES = [
  { value: "SAC", label: "SAC", desc: "Parcelas decrescentes" },
  { value: "PRICE", label: "Price", desc: "Parcelas fixas" },
]

function EligibilityItem({
  label,
  met,
  detail,
  index,
}: {
  label: string
  met: boolean
  detail?: string
  index: number
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.1 + index * 0.08 }}
      className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${
        met ? "border-emerald-500/10 bg-emerald-500/5" : "border-red-500/10 bg-red-500/5"
      }`}
    >
      {met ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
      ) : (
        <XCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
      )}
      <div className="min-w-0 flex-1">
        <span className={`text-[11px] font-mono font-bold ${met ? "text-emerald-300" : "text-red-300"}`}>
          {label}
        </span>
        {detail ? <span className="ml-2 text-[9px] font-mono text-muted-foreground/60">{detail}</span> : null}
      </div>
    </motion.div>
  )
}

export function MortgageScreen({ client, sessionId, onClose }: MortgageScreenProps) {
  const { serveClient, products, addNotification, refreshProducts } = useGameStore()
  const [loading, setLoading] = useState(false)
  const [evaluation, setEvaluation] = useState<MortgageEvaluation | null>(null)
  const [evaluating, setEvaluating] = useState(false)

  // Ensure products are loaded
  useEffect(() => {
    if (products.length === 0) refreshProducts()
  }, [products.length, refreshProducts])
  const [error, setError] = useState<string | null>(null)
  const [amortType, setAmortType] = useState("SAC")
  const [committeeLoading, setCommitteeLoading] = useState(false)
  const [committeeResult, setCommitteeResult] = useState<CreditCommitteeSubmitResponse | null>(null)

  const details = client.demand_details as Record<string, unknown> | undefined
  const propertyValue = Number(details?.property_value) || 200_000
  const downPayment = Number(details?.down_payment) || 40_000
  const termMonths = Number(details?.term_months) || 240

  const mortgageProduct = products.find((p) => p.product_type === "mortgage" && p.is_active)
  const downPaymentPct = useMemo(() => (propertyValue <= 0 ? 0 : (downPayment / propertyValue) * 100), [downPayment, propertyValue])
  const loanAmount = useMemo(() => propertyValue - downPayment, [downPayment, propertyValue])
  const financialValue = getClientFinancialValue(client)
  const financialLabel = client.person_type === "pj" ? "faturamento" : "renda"

  useEffect(() => {
    if (!mortgageProduct) return
    setEvaluating(true)
    setError(null)
    api.evaluateMortgage(sessionId, {
      client_id: client.id,
      product_id: mortgageProduct.id,
      property_value: propertyValue,
      down_payment: downPayment,
      term_months: termMonths,
    })
      .then((result) => setEvaluation(result))
      .catch((err) => setError(err.message || "Erro ao avaliar financiamento"))
      .finally(() => setEvaluating(false))
  }, [client.id, downPayment, mortgageProduct, propertyValue, sessionId, termMonths])

  const eligibilityChecks = useMemo(() => {
    if (!evaluation) return []
    return [
      {
        label: "Score de credito",
        met: !evaluation.reasons.some((r) => r.toLowerCase().includes("score")),
        detail: `Score: ${client.credit_score}`,
      },
      {
        label: `${client.person_type === "pj" ? "Faturamento" : "Renda"} compativel`,
        met: !evaluation.reasons.some((r) => {
          const lower = r.toLowerCase()
          return lower.includes("renda") || lower.includes("income") || lower.includes("faturamento")
        }),
        detail: `${formatMoney(financialValue)}/mes`,
      },
      {
        label: "Entrada minima",
        met: !evaluation.reasons.some((r) => r.toLowerCase().includes("entrada") || r.toLowerCase().includes("payment")),
        detail: `${downPaymentPct.toFixed(1)}% do imovel`,
      },
      {
        label: `Comprometimento de ${financialLabel}`,
        met: evaluation.approved,
        detail: evaluation.monthly_payment > 0 ? `Parcela: ${formatMoney(evaluation.monthly_payment)}` : undefined,
      },
    ]
  }, [client.credit_score, client.person_type, downPaymentPct, evaluation, financialLabel, financialValue])

  async function handleApprove() {
    if (!mortgageProduct || !evaluation) return
    setLoading(true)
    try {
      const result = await api.submitCreditCommittee(sessionId, client.id, {
        demand_type: client.demand_type,
        product_id: mortgageProduct.id,
        property_value: propertyValue,
        down_payment: downPayment,
        term_months: termMonths,
        interest_rate: evaluation.rate,
        amortization_type: amortType,
      })
      if (result.status === "approved_immediate") {
        addNotification("success", `Comitê aprovou imediatamente o financiamento de ${client.name}`, {
          id: `committee-approved-${result.case_id}`,
          persistent: true,
          meta: { caseId: result.case_id, committeeStatus: result.status, clientId: client.id },
        })
        setCommitteeResult(result)
        return
      }
      if (result.status === "pending_analysis") {
        addNotification("warning", `Comitê analisará o financiamento de ${client.name} até o fim do dia`, {
          id: `committee-pending-${result.case_id}`,
          persistent: true,
          meta: { caseId: result.case_id, committeeStatus: result.status, clientId: client.id },
        })
        setCommitteeResult(result)
        return
      }
      setError(result.reasons.join(" | ") || "Financiamento reprovado pelo comitê")
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erro ao aprovar")
    } finally {
      setLoading(false)
    }
  }

  async function handleDeny() {
    setLoading(true)
    try {
      await serveClient(client.id, { type: "deny_loan" })
      onClose()
    } finally {
      setLoading(false)
    }
  }

  async function handleRequestDefense() {
    setCommitteeLoading(true)
    setError(null)
    try {
      await handleApprove()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erro ao encaminhar ao comitê")
    } finally {
      setCommitteeLoading(false)
    }
  }

  if (!mortgageProduct) {
    if (products.length === 0) {
      return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center py-16 gap-3">
          <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
          <span className="text-[10px] font-mono text-muted-foreground/50">Carregando produtos...</span>
        </motion.div>
      )
    }
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
        <div className="flex items-center gap-3 rounded-lg border border-amber-500/10 bg-amber-500/5 p-4">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="text-[13px] font-mono font-bold text-amber-400">Produto indisponivel</p>
            <p className="mt-1 text-[11px] font-mono text-muted-foreground">
              Nenhum produto de financiamento imobiliario ativo. Crie um na aba de Produtos.
            </p>
          </div>
        </div>
        <ActionButton onClick={handleDeny} label="Dispensar Cliente" variant="danger" icon={XCircle} loading={loading} />
        <ActionButton onClick={onClose} label="Cancelar" variant="ghost" icon={XCircle} />
      </motion.div>
    )
  }

  if (evaluating) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
        <span className="ml-3 text-[12px] font-mono text-muted-foreground">Avaliando financiamento imobiliario...</span>
      </div>
    )
  }

  if (error && !evaluation) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
        <div className="flex items-center gap-3 rounded-lg border border-red-500/10 bg-red-500/5 p-4">
          <AlertTriangle className="h-5 w-5 shrink-0 text-red-400" />
          <p className="text-[13px] font-mono font-bold text-red-400">{error}</p>
        </div>
        <ActionButton onClick={onClose} label="Voltar" variant="ghost" icon={XCircle} />
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      <div>
        <SectionHeader label="Dados do Imovel" color="sky" />
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="overflow-hidden rounded-lg border border-sky-500/20"
        >
          <div className="grid grid-cols-3 gap-px bg-game-border/30">
            <DataCell label="Valor do Imovel" value={formatMoney(propertyValue)} icon={Home} color="#0ea5e9" />
            <DataCell label="Entrada" value={`${formatMoney(downPayment)} (${downPaymentPct.toFixed(1)}%)`} icon={Wallet} color="#0ea5e9" />
            <DataCell label="Financiamento" value={formatMoney(loanAmount)} icon={DollarSign} color="#0ea5e9" />
          </div>
        </motion.div>
      </div>

      <div>
        <SectionHeader label="Prazo e Tipo de Amortizacao" color="cyan" />
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="space-y-3"
        >
          <div className="overflow-hidden rounded-lg border border-cyan-500/15">
            <div className="grid grid-cols-2 gap-px bg-game-border/30">
              <DataCell label="Prazo" value={`${termMonths} meses (${Math.round(termMonths / 12)} anos)`} icon={Clock} color="#06b6d4" />
              <DataCell label="Taxa do Produto" value={`${mortgageProduct.interest_rate}% a.a.`} icon={Percent} color="#06b6d4" />
            </div>
          </div>

          <div className="flex gap-2">
            {AMORTIZATION_TYPES.map((opt) => (
              <motion.button
                key={opt.value}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setAmortType(opt.value)}
                className={`flex-1 rounded-lg border px-3 py-2.5 text-left transition-all ${
                  amortType === opt.value
                    ? "border-cyan-500/30 bg-cyan-500/15 shadow-[0_0_10px_rgba(6,182,212,0.1)]"
                    : "border-game-border bg-card/60 hover:border-game-border-hover"
                }`}
              >
                <p className={`text-[11px] font-mono font-bold ${amortType === opt.value ? "text-cyan-400" : "text-muted-foreground"}`}>
                  {opt.label}
                </p>
                <p className="mt-0.5 text-[9px] font-mono text-muted-foreground/60">{opt.desc}</p>
              </motion.button>
            ))}
          </div>
        </motion.div>
      </div>

      {evaluation ? (
        <div>
          <SectionHeader label="Avaliacao de Credito" color={evaluation.approved ? "emerald" : "red"} />
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="space-y-2"
          >
            {eligibilityChecks.map((check, i) => (
              <EligibilityItem key={i} index={i} label={check.label} met={check.met} detail={check.detail} />
            ))}

            {evaluation.reasons.length > 0 ? (
              <div className="mt-2 space-y-1">
                {evaluation.reasons.map((reason, i) => (
                  <div key={i} className="flex items-center gap-2 rounded bg-game-surface/50 px-3 py-1.5">
                    <AlertTriangle className="h-3 w-3 shrink-0 text-amber-400/60" />
                    <span className="text-[10px] font-mono text-muted-foreground">{reason}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </motion.div>
        </div>
      ) : null}

      {evaluation?.approved ? (
        <div>
          <SectionHeader label="Simulacao do Financiamento" color="emerald" />
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-1.5">
              <div className="rounded-lg border border-emerald-500/10 bg-emerald-500/5 p-3">
                <div className="mb-1 flex items-center gap-1.5">
                  <DollarSign className="h-3 w-3 text-emerald-500/60" />
                  <span className="text-[8px] font-mono uppercase tracking-wider text-emerald-500/60">Parcela Mensal</span>
                </div>
                <p className="text-[18px] font-mono font-black text-emerald-400 tabular-nums">
                  {formatMoney(evaluation.monthly_payment)}
                </p>
                <p className="text-[9px] font-mono text-emerald-400/60">
                  {((evaluation.monthly_payment / Math.max(financialValue, 1)) * 100).toFixed(1)}% do {financialLabel}
                </p>
              </div>
              <div className="rounded-lg border border-blue-500/10 bg-blue-500/5 p-3">
                <div className="mb-1 flex items-center gap-1.5">
                  <Percent className="h-3 w-3 text-blue-500/60" />
                  <span className="text-[8px] font-mono uppercase tracking-wider text-blue-500/60">Taxa Aprovada</span>
                </div>
                <p className="text-[18px] font-mono font-black text-blue-400 tabular-nums">
                  {evaluation.rate.toFixed(2)}%
                </p>
                <p className="text-[9px] font-mono text-blue-400/60">ao ano</p>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-game-border">
              <div className="grid grid-cols-3 gap-px bg-game-border/30">
                <DataCell label="Valor Financiado" value={formatMoney(evaluation.loan_amount)} icon={Building2} color="#0ea5e9" />
                <DataCell label="Entrada Min." value={`${evaluation.down_payment_pct.toFixed(0)}%`} icon={TrendingDown} color="#f59e0b" />
                <DataCell label="Taxa Avaliacao" value={formatMoney(evaluation.appraisal_fee)} icon={BarChart3} color="#8b5cf6" />
              </div>
            </div>

            {amortType === "SAC" ? (
              <div className="rounded-lg border border-cyan-500/10 bg-cyan-500/5 px-3 py-2">
                <p className="text-[10px] font-mono text-cyan-400/80">
                  <Shield className="mr-1 inline h-3 w-3" />
                  SAC: primeira parcela de {formatMoney(evaluation.monthly_payment)}, diminuindo progressivamente.
                  Custo total menor que tabela Price.
                </p>
              </div>
            ) : null}
          </motion.div>
        </div>
      ) : null}

      {evaluation && !evaluation.approved ? (
        <div>
          <SectionHeader label="Comitê de Crédito" color="amber" />
          <div className="space-y-3">
            <div className="rounded-lg border border-amber-500/10 bg-amber-500/5 p-4">
              <p className="text-[11px] font-mono leading-relaxed text-muted-foreground">
                A política do produto reprovou este financiamento, mas o caso ainda pode seguir para o comitê
                considerando renda, score, entrada, histórico e apetite de risco do banco.
              </p>
              <p className="mt-2 text-[10px] font-mono text-amber-400/80">Custo de análise: R$ 150,00 somente se o caso entrar em fila.</p>
            </div>
            <ActionButton
              onClick={handleRequestDefense}
              label="Encaminhar ao Comitê"
              icon={AlertTriangle}
              variant="warning"
              loading={committeeLoading}
            />
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/15 bg-red-500/5 px-3 py-2">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-400" />
          <span className="text-[10px] font-mono font-bold text-red-400">{error}</span>
        </div>
      ) : null}

      {committeeResult ? (
        <div className={`rounded-lg border px-3 py-2 ${
          committeeResult.status === "approved_immediate"
            ? "border-emerald-500/15 bg-emerald-500/5"
            : "border-amber-500/15 bg-amber-500/5"
        }`}>
          <p className={`text-[10px] font-mono font-bold uppercase tracking-[0.12em] ${
            committeeResult.status === "approved_immediate" ? "text-emerald-400" : "text-amber-400"
          }`}>
            {committeeResult.status === "approved_immediate" ? "Comitê aprovou na triagem" : "Comitê registrou pendência"}
          </p>
          <p className="mt-1 text-[10px] font-mono text-muted-foreground">
            Caso #{committeeResult.case_id} {committeeResult.status === "pending_analysis" ? "encaminhado para decisão no fim do dia" : "executado imediatamente"}.
          </p>
        </div>
      ) : null}

      <div className="space-y-2 pt-2">
        {!committeeResult && evaluation?.approved ? (
          <ActionButton
            onClick={handleApprove}
            label={`Aprovar Financiamento - ${formatMoney(loanAmount)}`}
            icon={CheckCircle2}
            variant="primary"
            loading={loading}
          />
        ) : null}
        {!committeeResult ? (
          <ActionButton
            onClick={handleDeny}
            label="Negar Financiamento"
            icon={XCircle}
            variant="danger"
            loading={loading}
          />
        ) : null}
        <ActionButton
          onClick={onClose}
          label={committeeResult ? "Fechar apos encaminhamento" : "Cancelar"}
          variant="ghost"
          icon={XCircle}
        />
      </div>
    </motion.div>
  )
}
