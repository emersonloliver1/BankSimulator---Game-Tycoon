"use client"

import { useEffect, useState } from "react"
import { Layers, AlertTriangle, RefreshCw } from "lucide-react"
import { motion } from "framer-motion"
import { useGameStore } from "@/lib/store"
import { api } from "@/lib/api"
import type { PortfolioProvisionResponse, RiskRating } from "@/lib/types"

const RATINGS: RiskRating[] = ["A", "B", "C", "D", "E", "F", "G", "H"]

const RATING_COLORS: Record<RiskRating, string> = {
  A: "text-emerald-400",
  B: "text-green-400",
  C: "text-lime-400",
  D: "text-yellow-400",
  E: "text-amber-400",
  F: "text-orange-400",
  G: "text-red-400",
  H: "text-rose-400",
}

const RATING_BG: Record<RiskRating, string> = {
  A: "bg-emerald-500",
  B: "bg-green-500",
  C: "bg-lime-500",
  D: "bg-yellow-500",
  E: "bg-amber-500",
  F: "bg-orange-500",
  G: "bg-red-500",
  H: "bg-rose-500",
}

const PROVISION_PCT: Record<RiskRating, string> = {
  A: "0.5%",
  B: "1%",
  C: "3%",
  D: "10%",
  E: "30%",
  F: "50%",
  G: "70%",
  H: "100%",
}

function fmt(v: number): string {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(0)}`
}

function pct(v: number): string {
  return `${(v * 100).toFixed(1)}%`
}

export function ProvisionPanel() {
  const { session } = useGameStore()
  const [data, setData] = useState<PortfolioProvisionResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchData = async () => {
    if (!session) return
    setLoading(true)
    setError(null)
    try {
      const result = await api.getProvisionSummary(session.id)
      setData(result)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao carregar dados")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [session?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-5 h-5 text-muted-foreground animate-spin" />
        <span className="ml-2 text-sm text-muted-foreground">Carregando provisao...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-3">
        <AlertTriangle className="w-6 h-6 text-amber-400" />
        <p className="text-sm text-muted-foreground">{error}</p>
        <button
          onClick={fetchData}
          className="text-xs text-emerald-400 hover:text-emerald-300 underline transition-colors"
        >
          Tentar novamente
        </button>
      </div>
    )
  }

  if (!data || data.total_balance === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-2">
        <Layers className="w-6 h-6 text-muted-foreground/40" />
        <p className="text-sm text-muted-foreground/60">Sem dados de provisao</p>
        <p className="text-[10px] text-muted-foreground/40">
          Provisao sera calculada quando houver operacoes de credito ativas
        </p>
      </div>
    )
  }

  const maxBalance = Math.max(
    ...RATINGS.map((r) => data.by_rating[r]?.balance ?? 0),
    1,
  )

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-3">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0 }}
          className="p-4 rounded-xl bg-game-surface border border-game-border"
        >
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-1">
            Saldo Total
          </p>
          <p className="text-lg font-black text-sky-400 tabular-nums">
            {fmt(data.total_balance)}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="p-4 rounded-xl bg-game-surface border border-game-border"
        >
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-1">
            Provisao (PCLD)
          </p>
          <p className="text-lg font-black text-rose-400 tabular-nums">
            {fmt(data.total_provision)}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="p-4 rounded-xl bg-game-surface border border-game-border"
        >
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-1">
            % Provisao
          </p>
          <p
            className={`text-lg font-black tabular-nums ${
              data.provision_ratio > 0.1 ? "text-red-400" : data.provision_ratio > 0.05 ? "text-amber-400" : "text-emerald-400"
            }`}
          >
            {pct(data.provision_ratio)}
          </p>
        </motion.div>
      </div>

      {/* Rating Distribution Visual */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="p-4 rounded-xl bg-game-surface border border-game-border"
      >
        <div className="flex items-center gap-2 mb-3">
          <Layers className="w-3.5 h-3.5 text-muted-foreground" />
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold">
            Distribuicao por Rating — Resolucao 2682
          </p>
        </div>

        {/* Stacked bar showing balance distribution */}
        <div className="flex h-4 rounded-full overflow-hidden bg-game-track mb-4">
          {RATINGS.map((rating) => {
            const breakdown = data.by_rating[rating]
            if (!breakdown || breakdown.balance === 0) return null
            const widthPct = (breakdown.balance / data.total_balance) * 100
            return (
              <div
                key={rating}
                className={`${RATING_BG[rating]} transition-all duration-500 relative group`}
                style={{ width: `${Math.max(widthPct, 1)}%` }}
                title={`${rating}: ${fmt(breakdown.balance)} (${widthPct.toFixed(1)}%)`}
              >
                {widthPct > 6 && (
                  <span className="absolute inset-0 flex items-center justify-center text-[8px] font-black text-black/70">
                    {rating}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </motion.div>

      {/* Detailed Table */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="rounded-xl bg-game-surface border border-game-border overflow-hidden"
      >
        {/* Table Header */}
        <div className="grid grid-cols-[60px_1fr_1fr_1fr_80px_80px] gap-2 px-4 py-2.5 bg-game-overlay/30 border-b border-game-border text-[9px] uppercase tracking-wider text-muted-foreground font-bold">
          <span>Rating</span>
          <span className="text-right">Qtd</span>
          <span className="text-right">Saldo</span>
          <span className="text-right">Provisao</span>
          <span className="text-right">% Bacen</span>
          <span className="text-right">Barra</span>
        </div>

        {/* Table Rows */}
        {RATINGS.map((rating, idx) => {
          const breakdown = data.by_rating[rating]
          const count = breakdown?.count ?? 0
          const balance = breakdown?.balance ?? 0
          const provision = breakdown?.provision ?? 0
          const barWidth = maxBalance > 0 ? (balance / maxBalance) * 100 : 0

          return (
            <motion.div
              key={rating}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.05 * idx }}
              className={`grid grid-cols-[60px_1fr_1fr_1fr_80px_80px] gap-2 px-4 py-2 items-center transition-colors hover:bg-game-surface-hover ${
                idx < RATINGS.length - 1 ? "border-b border-game-border/50" : ""
              }`}
            >
              {/* Rating Badge */}
              <div className="flex items-center gap-2">
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black ${RATING_BG[rating]}/20 ${RATING_COLORS[rating]}`}
                  style={{
                    backgroundColor: `color-mix(in srgb, currentColor 12%, transparent)`,
                  }}
                >
                  {rating}
                </div>
              </div>

              {/* Count */}
              <span className="text-right text-[11px] tabular-nums text-secondary-foreground font-semibold">
                {count}
              </span>

              {/* Balance */}
              <span
                className={`text-right text-[11px] tabular-nums font-bold ${
                  balance > 0 ? RATING_COLORS[rating] : "text-muted-foreground/40"
                }`}
              >
                {balance > 0 ? fmt(balance) : "—"}
              </span>

              {/* Provision */}
              <span
                className={`text-right text-[11px] tabular-nums font-bold ${
                  provision > 0 ? "text-rose-400" : "text-muted-foreground/40"
                }`}
              >
                {provision > 0 ? fmt(provision) : "—"}
              </span>

              {/* Bacen % */}
              <span className="text-right text-[10px] tabular-nums text-muted-foreground">
                {PROVISION_PCT[rating]}
              </span>

              {/* Bar */}
              <div className="flex items-center justify-end">
                <div className="w-full h-2 rounded-full bg-game-track overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full ${RATING_BG[rating]}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${barWidth}%` }}
                    transition={{ duration: 0.6, delay: 0.05 * idx, ease: "easeOut" }}
                    style={{ opacity: 0.7 }}
                  />
                </div>
              </div>
            </motion.div>
          )
        })}

        {/* Footer Totals */}
        <div className="grid grid-cols-[60px_1fr_1fr_1fr_80px_80px] gap-2 px-4 py-3 bg-game-overlay/30 border-t-2 border-game-border text-[11px]">
          <span className="font-black text-secondary-foreground uppercase text-[9px] tracking-wider flex items-center">
            Total
          </span>
          <span className="text-right font-black text-secondary-foreground tabular-nums">
            {RATINGS.reduce((sum, r) => sum + (data.by_rating[r]?.count ?? 0), 0)}
          </span>
          <span className="text-right font-black text-sky-400 tabular-nums">
            {fmt(data.total_balance)}
          </span>
          <span className="text-right font-black text-rose-400 tabular-nums">
            {fmt(data.total_provision)}
          </span>
          <span className="text-right font-bold text-muted-foreground tabular-nums">
            {pct(data.provision_ratio)}
          </span>
          <span />
        </div>
      </motion.div>

      {/* Refresh button */}
      <div className="flex justify-end">
        <button
          onClick={fetchData}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider text-muted-foreground hover:text-secondary-foreground hover:bg-game-surface-hover border border-game-border transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
          Atualizar
        </button>
      </div>
    </div>
  )
}
