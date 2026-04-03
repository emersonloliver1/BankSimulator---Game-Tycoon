"use client"

import { useState, useEffect, useMemo } from "react"
import { motion } from "framer-motion"
import {
  TrendingUp, AlertTriangle, CheckCircle2, XCircle,
  DollarSign, BarChart3, Clock, Percent, Wallet, Loader2,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import { api } from "@/lib/api"
import type { Client } from "@/lib/types"
import {
  SectionHeader, ActionButton, formatMoney,
} from "./ComputerScreenShell"

interface CDBInvestmentScreenProps {
  client: Client
  sessionId: number
  onClose: () => void
}

interface SelicInfo {
  selic_rate: number
  selic_daily: number
  economic_scenario: string
  suggested_terms: { days: number; label: string; estimated_return_pct: number }[]
}

const TERM_OPTIONS = [
  { days: 15, label: "15d" },
  { days: 30, label: "30d" },
  { days: 60, label: "60d" },
  { days: 90, label: "90d" },
  { days: 180, label: "180d" },
]

const SCENARIO_LABELS: Record<string, { label: string; color: string }> = {
  boom: { label: "Expansao", color: "#10b981" },
  stable: { label: "Estavel", color: "#0ea5e9" },
  recession: { label: "Recessao", color: "#f59e0b" },
  crisis: { label: "Crise", color: "#ef4444" },
}

export function CDBInvestmentScreen({ client, sessionId, onClose }: CDBInvestmentScreenProps) {
  const { serveClient } = useGameStore()
  const [loading, setLoading] = useState(false)
  const [selicInfo, setSelicInfo] = useState<SelicInfo | null>(null)
  const [loadingInfo, setLoadingInfo] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [checkingBalance, setCheckingBalance] = useState(0)

  const details = client.demand_details as Record<string, unknown> | undefined
  const requestedAmount = (details?.amount as number) || 1000
  const requestedTerm = (details?.term_days as number) || 30
  const desiredRatePct = (details?.desired_rate_pct as number) || 100

  const [selectedTerm, setSelectedTerm] = useState(requestedTerm)

  // Amount limited to client's balance
  const effectiveAmount = useMemo(() => {
    if (checkingBalance < 500) return requestedAmount
    return Math.min(requestedAmount, round2(checkingBalance * 0.95))
  }, [requestedAmount, checkingBalance])
  const wasAdjusted = effectiveAmount < requestedAmount
  const hasInsufficientFunds = checkingBalance < 500

  useEffect(() => {
    // Fetch full client data (queue doesn't include accounts)
    api.getClient(sessionId, client.id)
      .then((data) => {
        const accounts = (data as unknown as { accounts?: { account_type: string; balance: number }[] }).accounts
        const checking = accounts?.find((a) => a.account_type === "checking")
        setCheckingBalance(checking?.balance ?? 0)
      })
      .catch(() => {})
    api.getSelicInfo(sessionId)
      .then((data) => setSelicInfo(data as unknown as SelicInfo))
      .catch(() => setError("Erro ao buscar informacoes da Selic"))
      .finally(() => setLoadingInfo(false))
  }, [sessionId, client.id])

  const simulation = useMemo(() => {
    if (!selicInfo) return null
    const annualRate = selicInfo.selic_rate / 100
    const dailyRate = annualRate / 252
    const totalDays = selectedTerm
    const grossReturn = effectiveAmount * (Math.pow(1 + dailyRate, totalDays) - 1)
    const iofDays = Math.min(totalDays, 30)
    const iofRate = Math.max(0, (96 - iofDays * 3.33) / 100) * 0.0038 * iofDays
    const iofAmount = grossReturn * Math.min(iofRate, 0.01)
    const netReturn = grossReturn - iofAmount
    const totalValue = effectiveAmount + netReturn
    const monthlyEquiv = (Math.pow(1 + dailyRate, 21) - 1) * 100

    return {
      grossReturn: round2(grossReturn),
      netReturn: round2(netReturn),
      totalValue: round2(totalValue),
      dailyRate: round6(dailyRate),
      annualRate: round2(annualRate * 100),
      monthlyEquiv: round2(monthlyEquiv),
      returnPct: round2((netReturn / effectiveAmount) * 100),
    }
  }, [selicInfo, effectiveAmount, selectedTerm])

  const scenario = SCENARIO_LABELS[selicInfo?.economic_scenario || "stable"]

  async function handleApprove() {
    setLoading(true)
    try {
      await serveClient(client.id, {
        type: "invest_cdb",
        amount: effectiveAmount,
        term: selectedTerm,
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
        type: "invest_cdb",
        denied: true,
      })
      onClose()
    } finally {
      setLoading(false)
    }
  }

  if (loadingInfo) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
        <span className="ml-3 text-[12px] font-mono text-muted-foreground">Consultando taxa Selic...</span>
      </div>
    )
  }

  if (error || !selicInfo || !simulation) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
        <div className="flex items-center gap-3 p-4 rounded-lg bg-red-500/5 border border-red-500/10">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
          <p className="text-[13px] font-mono font-bold text-red-400">{error || "Erro ao carregar dados"}</p>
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
      {/* Section 1: Selic & Cenario */}
      <div>
        <SectionHeader label="Taxa Selic & Cenario" color="emerald" />

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="rounded-lg border border-emerald-500/20 overflow-hidden"
        >
          <div className="grid grid-cols-3 gap-px bg-game-border/30">
            <div className="p-3 bg-card/80">
              <div className="flex items-center gap-1.5 mb-1">
                <Percent className="w-3 h-3 text-emerald-500/60" />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-emerald-500/60">Selic Anual</span>
              </div>
              <p className="text-[16px] font-mono font-black tabular-nums text-emerald-400">
                {selicInfo.selic_rate}%
              </p>
            </div>
            <div className="p-3 bg-card/80">
              <div className="flex items-center gap-1.5 mb-1">
                <BarChart3 className="w-3 h-3 text-cyan-500/60" />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-cyan-500/60">Mensal Eq.</span>
              </div>
              <p className="text-[14px] font-mono font-bold tabular-nums text-cyan-400">
                {simulation.monthlyEquiv}%
              </p>
            </div>
            <div className="p-3 bg-card/80">
              <div className="flex items-center gap-1.5 mb-1">
                <TrendingUp className="w-3 h-3" style={{ color: `${scenario.color}99` }} />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold" style={{ color: `${scenario.color}99` }}>Cenario</span>
              </div>
              <p className="text-[13px] font-mono font-bold" style={{ color: scenario.color }}>
                {scenario.label}
              </p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Section 2: Pedido do Cliente */}
      <div>
        <SectionHeader label="Pedido do Cliente" color="cyan" />

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="rounded-lg border border-cyan-500/15 overflow-hidden"
        >
          <div className="grid grid-cols-3 gap-px bg-game-border/30">
            <div className="p-3 bg-card/80">
              <div className="flex items-center gap-1.5 mb-1">
                <DollarSign className="w-3 h-3 text-cyan-500/60" />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-cyan-500/60">Valor</span>
              </div>
              <p className="text-[14px] font-mono font-bold tabular-nums text-foreground">
                {formatMoney(requestedAmount)}
              </p>
            </div>
            <div className="p-3 bg-card/80">
              <div className="flex items-center gap-1.5 mb-1">
                <Clock className="w-3 h-3 text-cyan-500/60" />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-cyan-500/60">Prazo</span>
              </div>
              <p className="text-[14px] font-mono font-bold tabular-nums text-foreground">
                {requestedTerm} dias
              </p>
            </div>
            <div className="p-3 bg-card/80">
              <div className="flex items-center gap-1.5 mb-1">
                <Percent className="w-3 h-3 text-cyan-500/60" />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-cyan-500/60">% CDI</span>
              </div>
              <p className="text-[14px] font-mono font-bold tabular-nums text-foreground">
                {desiredRatePct}%
              </p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Section 3: Simulacao */}
      <div>
        <SectionHeader label="Simulacao de Rendimento" color="emerald" />

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="space-y-3"
        >
          {/* Term selector */}
          <div className="flex gap-1.5">
            {TERM_OPTIONS.map((opt) => (
              <motion.button
                key={opt.days}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setSelectedTerm(opt.days)}
                className={`flex-1 py-2 px-1 rounded-lg text-[10px] font-mono font-bold transition-all border ${
                  selectedTerm === opt.days
                    ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.1)]"
                    : "bg-card/60 border-game-border text-muted-foreground hover:border-game-border-hover"
                }`}
              >
                {opt.label}
              </motion.button>
            ))}
          </div>

          {/* Investment amount + balance check */}
          <div className="rounded-lg border border-game-border overflow-hidden">
            <div className="flex flex-col items-center px-4 py-3 bg-card/80">
              <p className="text-[9px] font-mono text-muted-foreground/60 uppercase tracking-wider mb-0.5">Valor Aplicado</p>
              <p className="text-[22px] font-mono font-black tabular-nums text-emerald-400">
                {formatMoney(effectiveAmount)}
              </p>
              {wasAdjusted && (
                <p className="text-[9px] font-mono text-amber-400/80 mt-0.5">
                  Ajustado de {formatMoney(requestedAmount)} (saldo insuficiente)
                </p>
              )}
              <div className="flex items-center gap-1.5 mt-1.5">
                <Wallet className="w-3 h-3 text-muted-foreground/40" />
                <span className="text-[9px] font-mono text-muted-foreground/50">
                  Saldo C/C: {formatMoney(checkingBalance)}
                </span>
              </div>
            </div>
          </div>

          {/* Insufficient funds warning */}
          {hasInsufficientFunds && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/5 border border-red-500/15"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span className="text-[10px] font-mono font-bold text-red-400">
                Saldo insuficiente (minimo R$ 500)
              </span>
            </motion.div>
          )}

          {/* Results grid */}
          <div className="grid grid-cols-2 gap-1.5">
            <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
              <div className="flex items-center gap-1.5 mb-1">
                <TrendingUp className="w-3 h-3 text-emerald-500/60" />
                <span className="text-[8px] font-mono text-emerald-500/60 uppercase tracking-wider">Rendimento</span>
              </div>
              <p className="text-[16px] font-mono font-black tabular-nums text-emerald-400">
                +{formatMoney(simulation.netReturn)}
              </p>
              <p className="text-[9px] font-mono text-emerald-400/60">+{simulation.returnPct}%</p>
            </div>
            <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/10">
              <div className="flex items-center gap-1.5 mb-1">
                <Wallet className="w-3 h-3 text-emerald-500/60" />
                <span className="text-[8px] font-mono text-emerald-500/60 uppercase tracking-wider">Resgate</span>
              </div>
              <p className="text-[16px] font-mono font-black tabular-nums text-foreground">
                {formatMoney(simulation.totalValue)}
              </p>
              <p className="text-[9px] font-mono text-muted-foreground/60">em {selectedTerm} dias</p>
            </div>
          </div>

          {/* Selic detail bar */}
          <div className="px-3 py-2 rounded-lg bg-card/60 border border-game-border flex items-center justify-between">
            <span className="text-[8px] font-mono text-muted-foreground/50 uppercase tracking-wider">Taxa diaria</span>
            <span className="text-[10px] font-mono font-bold text-muted-foreground/60 tabular-nums">
              {(simulation.dailyRate * 100).toFixed(4)}% a.d.
            </span>
          </div>
        </motion.div>
      </div>

      {/* Action Buttons */}
      <div className="space-y-2 pt-2">
        <ActionButton
          onClick={handleApprove}
          label={`Aplicar ${formatMoney(effectiveAmount)} por ${selectedTerm}d`}
          icon={CheckCircle2}
          variant="primary"
          loading={loading}
          disabled={hasInsufficientFunds}
        />
        <ActionButton
          onClick={handleDeny}
          label="Recusar Investimento"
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

function round2(n: number) { return Math.round(n * 100) / 100 }
function round6(n: number) { return Math.round(n * 1000000) / 1000000 }
