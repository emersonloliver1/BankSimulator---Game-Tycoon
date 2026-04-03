"use client"

import { useEffect, useMemo, useState } from "react"
import { motion } from "framer-motion"
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  CheckCircle2,
  Clock,
  DollarSign,
  Loader2,
  Percent,
  Target,
  TrendingUp,
  Wallet,
  XCircle,
} from "lucide-react"
import { api } from "@/lib/api"
import { useGameStore } from "@/lib/store"
import type { Client, WorkingCapitalEvaluation } from "@/lib/types"
import type { CreditCommitteeSubmitResponse } from "@/lib/types"
import { ActionButton, DataCell, SectionHeader, formatMoney } from "./ComputerScreenShell"
import { getClientFinancialValue } from "@/lib/utils"

interface WorkingCapitalScreenProps {
  client: Client
  sessionId: number
  onClose: () => void
}

const PURPOSE_CONFIG: Record<string, { label: string; icon: typeof Briefcase; color: string }> = {
  estoque: { label: "Reposicao de Estoque", icon: Briefcase, color: "#f59e0b" },
  equipamento: { label: "Aquisicao de Equipamento", icon: Target, color: "#0ea5e9" },
  expansao: { label: "Expansao do Negocio", icon: TrendingUp, color: "#10b981" },
  fluxo_caixa: { label: "Fluxo de Caixa", icon: Wallet, color: "#8b5cf6" },
}

const TERM_OPTIONS = [
  { months: 6, label: "6 meses" },
  { months: 12, label: "12 meses" },
  { months: 18, label: "18 meses" },
  { months: 24, label: "24 meses" },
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

export function WorkingCapitalScreen({ client, sessionId, onClose }: WorkingCapitalScreenProps) {
  const { serveClient, products, addNotification } = useGameStore()
  const [loading, setLoading] = useState(false)
  const [evaluation, setEvaluation] = useState<WorkingCapitalEvaluation | null>(null)
  const [evaluating, setEvaluating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedTerm, setSelectedTerm] = useState<number | null>(null)
  const [committeeLoading, setCommitteeLoading] = useState(false)
  const [committeeResult, setCommitteeResult] = useState<CreditCommitteeSubmitResponse | null>(null)

  const details = client.demand_details as Record<string, unknown> | undefined
  const requestedAmount = Number(details?.amount) || 50_000
  const requestedTerm = Number(details?.term_months) || 12
  const purpose = String(details?.purpose || "fluxo_caixa")
  const effectiveTerm = selectedTerm ?? requestedTerm
  const financialValue = getClientFinancialValue(client)
  const financialLabel = client.person_type === "pj" ? "faturamento" : "renda"

  const wcProduct = products.find((p) => p.product_type === "working_capital" && p.is_active)
  const purposeConfig = PURPOSE_CONFIG[purpose] || PURPOSE_CONFIG.fluxo_caixa
  const PurposeIcon = purposeConfig.icon

  useEffect(() => {
    if (!wcProduct) return
    setEvaluating(true)
    setError(null)
    api.evaluateWorkingCapital(sessionId, {
      client_id: client.id,
      product_id: wcProduct.id,
      amount: requestedAmount,
      term_months: effectiveTerm,
    })
      .then((result) => setEvaluation(result))
      .catch((err) => setError(err.message || "Erro ao avaliar"))
      .finally(() => setEvaluating(false))
  }, [client.id, effectiveTerm, requestedAmount, sessionId, wcProduct])

  const incomeCommitment = useMemo(() => {
    if (!evaluation || evaluation.monthly_payment <= 0) return 0
    return (evaluation.monthly_payment / Math.max(financialValue, 1)) * 100
  }, [evaluation, financialValue])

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
        label: `Comprometimento de ${financialLabel}`,
        met: incomeCommitment <= 35,
        detail: `${incomeCommitment.toFixed(1)}%`,
      },
      {
        label: "Valor dentro do limite",
        met: !evaluation.reasons.some((r) => r.toLowerCase().includes("valor") || r.toLowerCase().includes("amount")),
        detail: formatMoney(requestedAmount),
      },
    ]
  }, [client.credit_score, client.person_type, evaluation, financialLabel, financialValue, incomeCommitment, requestedAmount])

  const totalCost = useMemo(() => {
    if (!evaluation) return 0
    return evaluation.monthly_payment * evaluation.term_months
  }, [evaluation])

  async function handleApprove() {
    if (!wcProduct || !evaluation) return
    setLoading(true)
    try {
      const result = await api.submitCreditCommittee(sessionId, client.id, {
        demand_type: client.demand_type,
        product_id: wcProduct.id,
        amount: requestedAmount,
        term_months: effectiveTerm,
      })
      if (result.status === "approved_immediate") {
        addNotification("success", `Comitê aprovou imediatamente o capital de giro de ${client.name}`, {
          id: `committee-approved-${result.case_id}`,
          persistent: true,
          meta: { caseId: result.case_id, committeeStatus: result.status, clientId: client.id },
        })
        setCommitteeResult(result)
        return
      }
      if (result.status === "pending_analysis") {
        addNotification("warning", `Comitê analisará o capital de giro de ${client.name} até o fim do dia`, {
          id: `committee-pending-${result.case_id}`,
          persistent: true,
          meta: { caseId: result.case_id, committeeStatus: result.status, clientId: client.id },
        })
        setCommitteeResult(result)
        return
      }
      setError(result.reasons.join(" | ") || "Capital de giro reprovado pelo comitê")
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

  if (!wcProduct) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
        <div className="flex items-center gap-3 rounded-lg border border-amber-500/10 bg-amber-500/5 p-4">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <p className="text-[13px] font-mono font-bold text-amber-400">Produto indisponivel</p>
            <p className="mt-1 text-[11px] font-mono text-muted-foreground">
              Nenhum produto de capital de giro ativo. Crie um na aba de Produtos.
            </p>
          </div>
        </div>
        <ActionButton onClick={handleDeny} label="Dispensar Cliente" variant="danger" icon={XCircle} loading={loading} />
        <ActionButton onClick={onClose} label="Cancelar" variant="ghost" icon={XCircle} />
      </motion.div>
    )
  }

  if (client.person_type !== "pj") {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
        <div className="flex items-center gap-3 rounded-lg border border-red-500/10 bg-red-500/5 p-4">
          <AlertTriangle className="h-5 w-5 shrink-0 text-red-400" />
          <div>
            <p className="text-[13px] font-mono font-bold text-red-400">Operacao indisponivel</p>
            <p className="mt-1 text-[11px] font-mono text-muted-foreground">
              Capital de giro esta disponivel apenas para clientes pessoa juridica.
            </p>
          </div>
        </div>
        <ActionButton onClick={handleDeny} label="Dispensar Cliente" variant="danger" icon={XCircle} loading={loading} />
        <ActionButton onClick={onClose} label="Cancelar" variant="ghost" icon={XCircle} />
      </motion.div>
    )
  }

  if (evaluating && !evaluation) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-orange-400" />
        <span className="ml-3 text-[12px] font-mono text-muted-foreground">Avaliando capital de giro...</span>
      </div>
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
        <SectionHeader label="Solicitacao do Cliente" color="amber" />
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="space-y-3"
        >
          <div
            className="flex items-center gap-3 rounded-lg border px-4 py-3"
            style={{ backgroundColor: `${purposeConfig.color}08`, borderColor: `${purposeConfig.color}20` }}
          >
            <div
              className="flex h-10 w-10 items-center justify-center rounded-lg"
              style={{ backgroundColor: `${purposeConfig.color}15` }}
            >
              <PurposeIcon className="h-5 w-5" style={{ color: purposeConfig.color }} />
            </div>
            <div>
              <p className="text-[12px] font-mono font-bold" style={{ color: purposeConfig.color }}>
                {purposeConfig.label}
              </p>
              <p className="text-[9px] font-mono uppercase tracking-wider text-muted-foreground/60">
                Finalidade do credito
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-orange-500/15">
            <div className="grid grid-cols-3 gap-px bg-game-border/30">
              <DataCell label="Valor Solicitado" value={formatMoney(requestedAmount)} icon={DollarSign} color="#f97316" />
              <DataCell label="Prazo Solicitado" value={`${requestedTerm} meses`} icon={Clock} color="#f97316" />
              <DataCell label="Taxa do Produto" value={`${wcProduct.interest_rate}% a.m.`} icon={Percent} color="#f97316" />
            </div>
          </div>
        </motion.div>
      </div>

      <div>
        <SectionHeader label="Ajuste de Prazo" color="cyan" />
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <div className="flex gap-1.5">
            {TERM_OPTIONS.map((opt) => (
              <motion.button
                key={opt.months}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setSelectedTerm(opt.months)}
                className={`flex-1 rounded-lg border px-1 py-2 text-[10px] font-mono font-bold transition-all ${
                  effectiveTerm === opt.months
                    ? "border-orange-500/30 bg-orange-500/15 text-orange-400 shadow-[0_0_10px_rgba(249,115,22,0.1)]"
                    : "border-game-border bg-card/60 text-muted-foreground hover:border-game-border-hover"
                }`}
              >
                {opt.label}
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
          <SectionHeader label="Simulacao da Operacao" color="emerald" />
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
                <p className="text-[9px] font-mono text-emerald-400/60">{incomeCommitment.toFixed(1)}% do {financialLabel}</p>
              </div>
              <div className="rounded-lg border border-orange-500/10 bg-orange-500/5 p-3">
                <div className="mb-1 flex items-center gap-1.5">
                  <Percent className="h-3 w-3 text-orange-500/60" />
                  <span className="text-[8px] font-mono uppercase tracking-wider text-orange-500/60">Taxa Aprovada</span>
                </div>
                <p className="text-[18px] font-mono font-black text-orange-400 tabular-nums">
                  {evaluation.rate.toFixed(2)}%
                </p>
                <p className="text-[9px] font-mono text-orange-400/60">ao mes</p>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-game-border">
              <div className="grid grid-cols-3 gap-px bg-game-border/30">
                <DataCell label="Valor Aprovado" value={formatMoney(evaluation.amount)} icon={DollarSign} color="#10b981" />
                <DataCell label="Custo Total" value={formatMoney(totalCost)} icon={BarChart3} color="#f59e0b" />
                <DataCell label="Taxa Abertura" value={formatMoney(evaluation.opening_fee)} icon={Wallet} color="#8b5cf6" />
              </div>
            </div>
          </motion.div>
        </div>
      ) : null}

      {evaluation && !evaluation.approved ? (
        <div>
          <SectionHeader label="Comitê de Crédito" color="amber" />
          <div className="space-y-3">
            <div className="rounded-lg border border-amber-500/10 bg-amber-500/5 p-4">
              <p className="text-[11px] font-mono leading-relaxed text-muted-foreground">
                A política do produto reprovou este pedido, mas você pode encaminhar o caso ao comitê para
                decisão imediata ou resposta automática no fim do dia.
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

      {/* Committee Result */}
      {committeeResult && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border p-4 space-y-2"
          style={{
            borderColor: committeeResult.status === "approved_immediate" ? "#10b98130" : committeeResult.status === "pending_analysis" ? "#f59e0b30" : "#ef444430",
            background: committeeResult.status === "approved_immediate" ? "#10b98108" : committeeResult.status === "pending_analysis" ? "#f59e0b08" : "#ef444408",
          }}
        >
          <div className="flex items-center gap-2">
            {committeeResult.status === "approved_immediate" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            ) : committeeResult.status === "pending_analysis" ? (
              <Clock className="w-5 h-5 text-amber-400" />
            ) : (
              <XCircle className="w-5 h-5 text-red-400" />
            )}
            <p className="text-sm font-mono font-bold" style={{
              color: committeeResult.status === "approved_immediate" ? "#10b981" : committeeResult.status === "pending_analysis" ? "#f59e0b" : "#ef4444",
            }}>
              {committeeResult.status === "approved_immediate"
                ? "Capital de Giro Aprovado e Contratado!"
                : committeeResult.status === "pending_analysis"
                  ? "Em analise pelo comite — resultado no fim do dia"
                  : "Capital de Giro Reprovado"}
            </p>
          </div>
          {committeeResult.status === "approved_immediate" && committeeResult.execution_result && (
            <div className="grid grid-cols-2 gap-2 mt-2">
              <div className="rounded-lg bg-emerald-500/10 p-2">
                <span className="text-[8px] font-mono uppercase text-emerald-500/60">Valor Aprovado</span>
                <p className="text-sm font-mono font-bold text-emerald-400">{formatMoney(Number(committeeResult.execution_result.amount) || requestedAmount)}</p>
              </div>
              <div className="rounded-lg bg-emerald-500/10 p-2">
                <span className="text-[8px] font-mono uppercase text-emerald-500/60">Receita Gerada</span>
                <p className="text-sm font-mono font-bold text-emerald-400">{formatMoney(Number(committeeResult.execution_result.revenue) || 0)}</p>
              </div>
            </div>
          )}
        </motion.div>
      )}

      <div className="space-y-2 pt-2">
        {!committeeResult && evaluation?.approved ? (
          <ActionButton
            onClick={handleApprove}
            label={`Aprovar Capital de Giro - ${formatMoney(requestedAmount)}`}
            icon={CheckCircle2}
            variant="primary"
            loading={loading}
          />
        ) : null}
        {!committeeResult ? (
          <ActionButton
            onClick={handleDeny}
            label="Negar Capital de Giro"
            icon={XCircle}
            variant="danger"
            loading={loading}
          />
        ) : null}
        <ActionButton
          onClick={onClose}
          label={committeeResult ? "Concluir" : "Cancelar"}
          variant={committeeResult ? "primary" : "ghost"}
          icon={committeeResult ? CheckCircle2 : XCircle}
        />
      </div>
    </motion.div>
  )
}
