"use client"

import { useState, useEffect, useMemo } from "react"
import { motion } from "framer-motion"
import { TrendingUp, Clock, DollarSign, CheckCircle2, Loader2, Wallet } from "lucide-react"
import { api } from "@/lib/api"

function formatMoney(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

function formatMoneyCompact(v: number): string {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(0)}`
}

interface CDBInvestment {
  id: number
  client_id: number
  client_name: string
  amount: number
  annual_rate: number
  annual_rate_pct: number
  started_day: number
  maturity_day: number
  days_remaining: number
  status: string
  accrued_interest: number
  total_value: number
}

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  active: { label: "Ativo", color: "text-emerald-400" },
  matured: { label: "Resgatado", color: "text-cyan-400" },
  withdrawn: { label: "Retirado", color: "text-amber-400" },
}

interface CDBTabProps {
  sessionId: number
}

export function CDBTab({ sessionId }: CDBTabProps) {
  const [investments, setInvestments] = useState<CDBInvestment[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getCDBInvestments(sessionId)
      .then((data) => setInvestments(data as unknown as CDBInvestment[]))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [sessionId])

  const stats = useMemo(() => {
    const active = investments.filter((c) => c.status === "active")
    const totalInvested = active.reduce((s, c) => s + c.amount, 0)
    const totalInterest = active.reduce((s, c) => s + c.accrued_interest, 0)
    const totalValue = active.reduce((s, c) => s + c.total_value, 0)
    return {
      total: investments.length,
      active: active.length,
      matured: investments.filter((c) => c.status === "matured").length,
      totalInvested,
      totalInterest,
      totalValue,
    }
  }, [investments])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
        <span className="ml-2 text-xs text-muted-foreground font-mono">Carregando investimentos...</span>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-2">
        {([
          { label: "Ativos", value: String(stats.active), Icon: TrendingUp, color: "text-emerald-400" },
          { label: "Aplicado", value: formatMoneyCompact(stats.totalInvested), Icon: DollarSign, color: "text-cyan-400" },
          { label: "Juros Acum.", value: formatMoneyCompact(stats.totalInterest), Icon: Wallet, color: "text-emerald-400" },
          { label: "Resgatados", value: String(stats.matured), Icon: CheckCircle2, color: "text-sky-400" },
        ] as const).map(({ label, value, Icon, color }, i) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
            className="p-2.5 rounded-xl bg-game-surface border border-game-border"
          >
            <div className="flex items-center gap-1 mb-0.5">
              <Icon className={`w-3 h-3 ${color}`} />
              <span className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold">{label}</span>
            </div>
            <p className={`text-[12px] font-black font-mono tabular-nums ${color}`}>{value}</p>
          </motion.div>
        ))}
      </div>

      {/* List */}
      <div className="space-y-2 overflow-y-auto max-h-[calc(100vh-24rem)]">
        {investments.length === 0 ? (
          <p className="text-center text-[11px] text-muted-foreground/60 py-8">Nenhum investimento encontrado</p>
        ) : (
          investments.map((cdb, i) => {
            const config = STATUS_CONFIG[cdb.status] || STATUS_CONFIG.active
            const isActive = cdb.status === "active"
            return (
              <motion.div
                key={cdb.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03, duration: 0.25 }}
                className="p-3 rounded-xl bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-emerald-500/10 border border-emerald-500/15 flex items-center justify-center">
                      <TrendingUp className="w-3 h-3 text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">{cdb.client_name}</p>
                      <p className="text-[9px] text-muted-foreground">
                        {cdb.annual_rate_pct}% a.a. · {cdb.maturity_day - cdb.started_day}d
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black tabular-nums text-foreground">
                      {formatMoney(cdb.amount)}
                    </p>
                    <p className={`text-[8px] font-bold ${config.color}`}>{config.label}</p>
                  </div>
                </div>

                {/* Progress & interest */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      <TrendingUp className="w-2.5 h-2.5 text-emerald-400/60" />
                      <span className="text-[9px] font-mono text-emerald-400 tabular-nums">
                        +{formatMoney(cdb.accrued_interest)}
                      </span>
                    </div>
                    {isActive && (
                      <div className="flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5 text-muted-foreground/40" />
                        <span className="text-[9px] font-mono text-muted-foreground tabular-nums">
                          {cdb.days_remaining}d restantes
                        </span>
                      </div>
                    )}
                  </div>
                  <span className="text-[9px] font-mono font-bold text-emerald-400/80 tabular-nums">
                    {formatMoney(cdb.total_value)}
                  </span>
                </div>

                {/* Maturity bar */}
                {isActive && (
                  <div className="mt-2 h-1 rounded-full bg-game-track overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500/60 to-emerald-400"
                      initial={{ width: 0 }}
                      animate={{
                        width: `${Math.min(100, ((cdb.maturity_day - cdb.started_day - cdb.days_remaining) / (cdb.maturity_day - cdb.started_day)) * 100)}%`,
                      }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                    />
                  </div>
                )}
              </motion.div>
            )
          })
        )}
      </div>
    </div>
  )
}
