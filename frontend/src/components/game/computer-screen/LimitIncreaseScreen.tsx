"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import {
  CreditCard, TrendingUp, AlertTriangle, CheckCircle2, XCircle,
  ShieldAlert, ShieldCheck, Shield, DollarSign, BarChart3, FileText,
  ArrowUpCircle, Minus, Plus, Loader2, Activity,
} from "lucide-react"
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine,
  ResponsiveContainer, Cell,
} from "recharts"
import { useGameStore } from "@/lib/store"
import { api } from "@/lib/api"
import type { Client } from "@/lib/types"
import {
  SectionHeader, ActionButton, formatMoney,
} from "./ComputerScreenShell"

interface LimitIncreaseScreenProps {
  client: Client
  sessionId: number
  onClose: () => void
}

interface InvoiceHistoryItem {
  cycle_day: number
  amount: number
  status: string
  usage_pct: number
}

interface LimitRecommendation {
  recommended_limit: number
  max_safe_limit: number
  risk_level: string
  reasons: string[]
  current_usage_pct: number
  payment_history: string
  current_limit: number
  invoices_total: number
  invoices_paid: number
  invoices_overdue: number
  invoices_defaulted: number
  invoice_history: InvoiceHistoryItem[]
}

const RISK_CONFIG: Record<string, { color: string; bg: string; border: string; label: string; Icon: typeof Shield }> = {
  low: { color: "#10b981", bg: "bg-emerald-500/10", border: "border-emerald-500/20", label: "BAIXO", Icon: ShieldCheck },
  medium: { color: "#f59e0b", bg: "bg-amber-500/10", border: "border-amber-500/20", label: "MEDIO", Icon: Shield },
  high: { color: "#f97316", bg: "bg-orange-500/10", border: "border-orange-500/20", label: "ALTO", Icon: ShieldAlert },
  critical: { color: "#ef4444", bg: "bg-red-500/10", border: "border-red-500/20", label: "CRITICO", Icon: AlertTriangle },
}

const INVOICE_STATUS_COLORS: Record<string, string> = {
  paid: "#10b981",
  late_paid: "#22d3ee",
  pending: "#6b7280",
  overdue: "#f59e0b",
  defaulted: "#ef4444",
}

const INVOICE_STATUS_LABELS: Record<string, string> = {
  paid: "Paga",
  late_paid: "Paga c/ Atraso",
  pending: "Pendente",
  overdue: "Atrasada",
  defaulted: "Inadimplida",
}

const HISTORY_LABELS: Record<string, { label: string; color: string }> = {
  excelente: { label: "Excelente", color: "#10b981" },
  bom: { label: "Bom", color: "#22d3ee" },
  regular: { label: "Regular", color: "#f59e0b" },
  ruim: { label: "Ruim", color: "#ef4444" },
  sem_historico: { label: "Sem Historico", color: "#6b7280" },
}

export function LimitIncreaseScreen({ client, sessionId, onClose }: LimitIncreaseScreenProps) {
  const { serveClient } = useGameStore()
  const [loading, setLoading] = useState(false)
  const [recommendation, setRecommendation] = useState<LimitRecommendation | null>(null)
  const [loadingRec, setLoadingRec] = useState(true)
  const [newLimit, setNewLimit] = useState<number>(0)
  const [error, setError] = useState<string | null>(null)

  const details = client.demand_details as Record<string, unknown> | undefined
  const cardId = details?.card_id as number | undefined
  const currentLimit = (details?.current_limit as number) || 0
  const desiredLimit = (details?.desired_limit as number) || 0
  const desiredPct = (details?.desired_increase_pct as number) || 0

  useEffect(() => {
    if (!cardId) {
      setLoadingRec(false)
      setError("Cartao nao encontrado")
      return
    }
    api.getCardLimitRecommendation(sessionId, cardId)
      .then((data) => {
        const rec = data as unknown as LimitRecommendation
        setRecommendation(rec)
        setNewLimit(rec.recommended_limit)
      })
      .catch(() => setError("Erro ao buscar recomendacao"))
      .finally(() => setLoadingRec(false))
  }, [sessionId, cardId])

  const riskConfig = RISK_CONFIG[recommendation?.risk_level || "medium"]
  const historyConfig = HISTORY_LABELS[recommendation?.payment_history || "sem_historico"]
  const RiskIcon = riskConfig.Icon

  const isAboveRecommended = recommendation ? newLimit > recommendation.recommended_limit : false
  const isAboveMax = recommendation ? newLimit > recommendation.max_safe_limit : false
  const limitDiff = newLimit - currentLimit
  const limitDiffPct = currentLimit > 0 ? ((limitDiff / currentLimit) * 100) : 0

  function adjustLimit(delta: number) {
    const step = Math.max(100, Math.round(currentLimit * 0.05 / 100) * 100)
    setNewLimit((prev) => Math.max(currentLimit, Math.round((prev + delta * step) / 100) * 100))
  }

  async function handleApprove() {
    if (!cardId) return
    setLoading(true)
    try {
      await serveClient(client.id, {
        type: "increase_limit",
        card_id: cardId,
        new_limit: newLimit,
      })
      onClose()
    } finally {
      setLoading(false)
    }
  }

  async function handleDeny() {
    setLoading(true)
    try {
      await serveClient(client.id, {
        type: "increase_limit",
        card_id: cardId,
        denied: true,
      })
      onClose()
    } finally {
      setLoading(false)
    }
  }

  if (loadingRec) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
        <span className="ml-3 text-[12px] font-mono text-muted-foreground">Analisando perfil do cliente...</span>
      </div>
    )
  }

  if (error || !recommendation) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
        <div className="flex items-center gap-3 p-4 rounded-lg bg-red-500/5 border border-red-500/10">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
          <p className="text-[13px] font-mono font-bold text-red-400">{error || "Erro ao carregar recomendacao"}</p>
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
      {/* Section 1: Current Card & Client Request */}
      <div>
        <SectionHeader label="Cartao Atual" color="amber" />

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="rounded-lg border border-amber-500/20 overflow-hidden"
        >
          <div className="grid grid-cols-3 gap-px bg-game-border/30">
            <div className="p-3 bg-card/80">
              <div className="flex items-center gap-1.5 mb-1">
                <CreditCard className="w-3 h-3 text-amber-500/60" />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-amber-500/60">Limite Atual</span>
              </div>
              <p className="text-[14px] font-mono font-bold tabular-nums text-foreground">{formatMoney(currentLimit)}</p>
            </div>
            <div className="p-3 bg-card/80">
              <div className="flex items-center gap-1.5 mb-1">
                <BarChart3 className="w-3 h-3 text-cyan-500/60" />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-cyan-500/60">Uso</span>
              </div>
              <p className="text-[14px] font-mono font-bold tabular-nums" style={{ color: recommendation.current_usage_pct > 80 ? "#ef4444" : recommendation.current_usage_pct > 50 ? "#f59e0b" : "#10b981" }}>
                {recommendation.current_usage_pct}%
              </p>
            </div>
            <div className="p-3 bg-card/80">
              <div className="flex items-center gap-1.5 mb-1">
                <TrendingUp className="w-3 h-3 text-rose-500/60" />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-rose-500/60">Desejado</span>
              </div>
              <p className="text-[14px] font-mono font-bold tabular-nums text-rose-400">
                {formatMoney(desiredLimit)}
              </p>
              <p className="text-[9px] font-mono text-muted-foreground/60">+{Math.round(desiredPct * 100)}%</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Section 2: Consumption History Chart */}
      {recommendation.invoice_history && recommendation.invoice_history.length > 0 && (() => {
        const hist = recommendation.invoice_history
        const maxInvoice = Math.max(...hist.map((i) => i.amount))
        const avgAmount = hist.reduce((s, i) => s + i.amount, 0) / hist.length
        const avgUsage = hist.reduce((s, i) => s + i.usage_pct, 0) / hist.length
        // Only show limit line if it doesn't distort the chart (within 3x of max invoice)
        const showLimitLine = currentLimit <= maxInvoice * 3
        const yMax = showLimitLine
          ? Math.ceil((currentLimit * 1.15) / 1000) * 1000
          : Math.ceil((maxInvoice * 1.3) / 100) * 100

        return (
          <div>
            <SectionHeader label="Historico de Consumo" color="cyan" />

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="rounded-lg border border-cyan-500/15 overflow-hidden bg-card/60"
            >
              {/* Limit context banner when limit line is off-chart */}
              {!showLimitLine && (
                <div className="flex items-center justify-between px-3 py-1.5 bg-amber-500/5 border-b border-amber-500/10">
                  <span className="text-[9px] font-mono text-muted-foreground/70">
                    Limite do cartao: <span className="font-bold text-amber-400">{formatMoney(currentLimit)}</span>
                  </span>
                  <span className="text-[9px] font-mono text-muted-foreground/50">
                    Pico de uso: <span className="font-bold text-foreground">{formatMoney(maxInvoice)}</span>
                    {" "}({currentLimit > 0 ? ((maxInvoice / currentLimit) * 100).toFixed(0) : 0}%)
                  </span>
                </div>
              )}

              {/* Chart */}
              <div className="px-2 pt-3 pb-1">
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart
                    data={hist}
                    margin={{ top: 4, right: 8, left: -8, bottom: 0 }}
                    barCategoryGap="25%"
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(148,163,184,0.12)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="cycle_day"
                      tick={{ fontSize: 10, fontFamily: "monospace", fill: "rgba(148,163,184,0.7)" }}
                      tickLine={false}
                      axisLine={{ stroke: "rgba(148,163,184,0.15)" }}
                      tickFormatter={(v: number) => `D${v}`}
                    />
                    <YAxis
                      domain={[0, yMax]}
                      tick={{ fontSize: 9, fontFamily: "monospace", fill: "rgba(148,163,184,0.6)" }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(v: number) =>
                        v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : String(v)
                      }
                    />
                    <Tooltip
                      contentStyle={{
                        background: "rgba(15,23,42,0.95)",
                        border: "1px solid rgba(34,211,238,0.25)",
                        borderRadius: "8px",
                        fontFamily: "monospace",
                        fontSize: "11px",
                        padding: "8px 12px",
                      }}
                      labelStyle={{ color: "rgba(148,163,184,0.8)", fontSize: "10px", marginBottom: "4px" }}
                      labelFormatter={(v) => `Dia ${v}`}
                      formatter={(value, _name, props) => {
                        const entry = props.payload as unknown as InvoiceHistoryItem
                        const status = INVOICE_STATUS_LABELS[entry.status] || entry.status
                        return [
                          `${formatMoney(Number(value))}  (${entry.usage_pct}%)  —  ${status}`,
                          "Fatura",
                        ]
                      }}
                      cursor={{ fill: "rgba(34,211,238,0.06)" }}
                    />
                    {showLimitLine && (
                      <ReferenceLine
                        y={currentLimit}
                        stroke="rgba(251,191,36,0.5)"
                        strokeDasharray="5 3"
                        strokeWidth={1.5}
                        label={{
                          value: `LIMITE ${formatMoney(currentLimit)}`,
                          position: "insideTopRight",
                          style: {
                            fontSize: "8px",
                            fontFamily: "monospace",
                            fill: "rgba(251,191,36,0.7)",
                            fontWeight: 700,
                          },
                        }}
                      />
                    )}
                    <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={40}>
                      {hist.map((entry, idx) => (
                        <Cell
                          key={idx}
                          fill={INVOICE_STATUS_COLORS[entry.status] || "#6b7280"}
                          fillOpacity={0.85}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Legend */}
              <div className="flex items-center gap-3 px-3 py-2 border-t border-game-border/15 bg-card/30">
                <Activity className="w-3 h-3 text-cyan-500/50 shrink-0" />
                <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                  {Object.entries(INVOICE_STATUS_COLORS)
                    .filter(([status]) => hist.some((inv) => inv.status === status))
                    .map(([status, color]) => (
                      <div key={status} className="flex items-center gap-1.5">
                        <div
                          className="w-2 h-2 rounded-sm"
                          style={{ backgroundColor: color }}
                        />
                        <span className="text-[9px] font-mono text-muted-foreground/70 uppercase tracking-wider">
                          {INVOICE_STATUS_LABELS[status]}
                        </span>
                      </div>
                    ))}
                  {showLimitLine && (
                    <div className="flex items-center gap-1.5">
                      <div className="w-4 h-0 border-t-[1.5px] border-dashed border-amber-400/60" />
                      <span className="text-[9px] font-mono text-muted-foreground/70 uppercase tracking-wider">
                        Limite
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Summary stats */}
              <div className="grid grid-cols-3 gap-px border-t border-game-border/15 bg-game-border/20">
                {[
                  { label: "Media", value: formatMoney(avgAmount), color: "#22d3ee" },
                  { label: "Pico", value: formatMoney(maxInvoice), color: maxInvoice > currentLimit ? "#ef4444" : "#f59e0b" },
                  { label: "Uso Medio", value: `${avgUsage.toFixed(1)}%`, color: avgUsage > 80 ? "#ef4444" : avgUsage > 50 ? "#f59e0b" : "#10b981" },
                ].map((stat) => (
                  <div key={stat.label} className="p-2.5 bg-card/50 text-center">
                    <p className="text-[8px] font-mono text-muted-foreground/60 uppercase tracking-wider">{stat.label}</p>
                    <p className="text-[12px] font-mono font-bold tabular-nums" style={{ color: stat.color }}>{stat.value}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )
      })()}

      {/* Section 3: Risk Assessment */}
      <div>
        <SectionHeader label="Analise de Risco" color="amber" />

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-2.5"
        >
          {/* Risk Level Badge */}
          <div className={`flex items-center justify-between p-3 rounded-lg ${riskConfig.bg} border ${riskConfig.border}`}>
            <div className="flex items-center gap-2.5">
              <RiskIcon className="w-5 h-5" style={{ color: riskConfig.color }} />
              <div>
                <p className="text-[9px] font-mono text-muted-foreground/60 uppercase tracking-wider">Nivel de Risco</p>
                <p className="text-[14px] font-mono font-black uppercase tracking-wider" style={{ color: riskConfig.color }}>
                  {riskConfig.label}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[9px] font-mono text-muted-foreground/60 uppercase tracking-wider">Historico</p>
              <p className="text-[12px] font-mono font-bold" style={{ color: historyConfig.color }}>
                {historyConfig.label}
              </p>
            </div>
          </div>

          {/* Invoice Stats */}
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { label: "Total", value: recommendation.invoices_total, color: "#94a3b8" },
              { label: "Pagas", value: recommendation.invoices_paid, color: "#10b981" },
              { label: "Atraso", value: recommendation.invoices_overdue, color: "#f59e0b" },
              { label: "Inadimp.", value: recommendation.invoices_defaulted, color: "#ef4444" },
            ].map((stat) => (
              <div key={stat.label} className="p-2 rounded-lg bg-card/80 border border-game-border text-center">
                <p className="text-[8px] font-mono text-muted-foreground/60 uppercase tracking-wider">{stat.label}</p>
                <p className="text-[16px] font-mono font-black tabular-nums" style={{ color: stat.color }}>{stat.value}</p>
              </div>
            ))}
          </div>

          {/* Reasons */}
          <div className="space-y-1">
            {recommendation.reasons.map((reason, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.08 }}
                className="flex items-center gap-2 px-3 py-1.5 rounded bg-card/60 border border-game-border"
              >
                <FileText className="w-3 h-3 text-muted-foreground/40 shrink-0" />
                <span className="text-[10px] font-mono text-muted-foreground">{reason}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Section 3: Limit Decision */}
      <div>
        <SectionHeader label="Definir Novo Limite" color="emerald" />

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="space-y-3"
        >
          {/* Recommendation */}
          <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/15">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span className="text-[10px] font-mono text-muted-foreground">Recomendado</span>
            </div>
            <span className="text-[13px] font-mono font-bold text-emerald-400">{formatMoney(recommendation.recommended_limit)}</span>
          </div>

          {/* Manual Limit Adjuster */}
          <div className="rounded-lg border border-game-border overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 bg-card/80">
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => adjustLimit(-1)}
                className="w-8 h-8 rounded-lg bg-game-surface border border-game-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-game-border-hover transition-all"
              >
                <Minus className="w-4 h-4" />
              </motion.button>

              <div className="text-center flex-1">
                <p className="text-[9px] font-mono text-muted-foreground/60 uppercase tracking-wider mb-0.5">Novo Limite</p>
                <p className={`text-[22px] font-mono font-black tabular-nums ${isAboveMax ? "text-red-400" : isAboveRecommended ? "text-amber-400" : "text-emerald-400"}`}>
                  {formatMoney(newLimit)}
                </p>
                <p className={`text-[10px] font-mono tabular-nums ${limitDiff > 0 ? "text-emerald-400/70" : limitDiff < 0 ? "text-red-400/70" : "text-muted-foreground/50"}`}>
                  {limitDiff > 0 ? "+" : ""}{formatMoney(limitDiff)} ({limitDiffPct > 0 ? "+" : ""}{limitDiffPct.toFixed(0)}%)
                </p>
              </div>

              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => adjustLimit(1)}
                className="w-8 h-8 rounded-lg bg-game-surface border border-game-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-game-border-hover transition-all"
              >
                <Plus className="w-4 h-4" />
              </motion.button>
            </div>

            {/* Warning if above recommended */}
            {isAboveRecommended && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                className="px-3 py-2 border-t border-game-border/30 bg-amber-500/5 flex items-center gap-2"
              >
                <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="text-[9px] font-mono text-amber-400/80">
                  {isAboveMax ? "Acima do limite maximo seguro!" : "Acima do recomendado — risco elevado"}
                </span>
              </motion.div>
            )}

            {/* Max safe limit reference */}
            <div className="px-3 py-1.5 border-t border-game-border/20 bg-card/40 flex items-center justify-between">
              <span className="text-[8px] font-mono text-muted-foreground/50 uppercase tracking-wider">Limite max seguro</span>
              <span className="text-[10px] font-mono font-bold text-muted-foreground/60 tabular-nums">{formatMoney(recommendation.max_safe_limit)}</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Action Buttons */}
      <div className="space-y-2 pt-2">
        <ActionButton
          onClick={handleApprove}
          label={`Aprovar ${formatMoney(newLimit)}`}
          icon={ArrowUpCircle}
          variant="primary"
          loading={loading}
          disabled={newLimit <= currentLimit}
        />
        <ActionButton
          onClick={handleDeny}
          label="Negar Aumento"
          icon={XCircle}
          variant="danger"
          loading={loading}
        />
        <ActionButton
          onClick={onClose}
          label="Cancelar"
          variant="ghost"
          icon={XCircle}
        />
      </div>
    </motion.div>
  )
}
