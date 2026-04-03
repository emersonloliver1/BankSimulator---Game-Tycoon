"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { CheckCircle2, XCircle, BookOpen } from "lucide-react"
import { useGameStore } from "@/lib/store"
import { api } from "@/lib/api"
import type { DailyBalanceSheet } from "@/lib/types"

function formatMoney(v: number): string {
  if (v == null) return "R$ 0"
  const prefix = v < 0 ? "-" : ""
  const abs = Math.abs(v)
  if (abs >= 1_000_000) return `${prefix}R$ ${(abs / 1_000_000).toFixed(2)}M`
  if (abs >= 1_000) return `${prefix}R$ ${(abs / 1_000).toFixed(1)}K`
  return `${prefix}R$ ${abs.toFixed(0)}`
}

interface BalanceRow {
  label: string
  value: number
  isNegative?: boolean
  isTotal?: boolean
  indent?: boolean
}

function BalanceSection({
  title,
  color,
  rows,
  delay = 0,
}: {
  title: string
  color: string
  rows: BalanceRow[]
  delay?: number
}) {
  const colorMap: Record<string, { text: string; bg: string; border: string; accent: string }> = {
    emerald: { text: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20", accent: "text-emerald-300" },
    rose:    { text: "text-rose-400",    bg: "bg-rose-500/10",    border: "border-rose-500/20",    accent: "text-rose-300" },
    sky:     { text: "text-sky-400",     bg: "bg-sky-500/10",     border: "border-sky-500/20",     accent: "text-sky-300" },
  }
  const c = colorMap[color] || colorMap.emerald

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.3 }}
      className={`rounded-xl border ${c.border} overflow-hidden`}
    >
      {/* Section header */}
      <div className={`px-4 py-2.5 ${c.bg} border-b ${c.border}`}>
        <h3 className={`text-[11px] font-black uppercase tracking-[0.15em] ${c.text}`}>
          {title}
        </h3>
      </div>

      {/* Rows */}
      <div className="divide-y divide-game-border/30">
        {rows.map((row, idx) => (
          <div
            key={idx}
            className={`flex items-center justify-between px-4 py-2 ${
              row.isTotal ? "bg-game-surface/60 border-t border-game-border" : ""
            }`}
          >
            <span className={`text-[11px] ${
              row.isTotal
                ? `font-black uppercase tracking-wider ${c.text}`
                : row.indent
                  ? "text-muted-foreground pl-3"
                  : "text-secondary-foreground"
            }`}>
              {row.isNegative && !row.isTotal ? "(-) " : ""}
              {row.label}
            </span>
            <span className={`text-[12px] font-bold tabular-nums ${
              row.isTotal
                ? `font-black text-sm ${c.accent}`
                : row.isNegative
                  ? "text-red-400"
                  : "text-secondary-foreground"
            }`}>
              {row.isNegative && !row.isTotal
                ? formatMoney(-Math.abs(row.value))
                : formatMoney(row.value)}
            </span>
          </div>
        ))}
      </div>
    </motion.div>
  )
}

export function BalanceSheetPanel() {
  const { session } = useGameStore()
  const [data, setData] = useState<DailyBalanceSheet | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session) return
    let cancelled = false
    const load = async () => {
      try {
        const result = await api.getBalanceSheet(session.id)
        if (!cancelled) setData(result)
      } catch { /* silent */ }
      finally { if (!cancelled) setLoading(false) }
    }
    load()
    return () => { cancelled = true }
  }, [session])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-5 h-5 border-2 border-emerald-500/30 border-t-emerald-400 rounded-full animate-spin" />
      </div>
    )
  }

  if (!data) {
    return <p className="text-xs text-muted-foreground/60 text-center py-8">Dados indisponíveis</p>
  }

  const ativoRows: BalanceRow[] = [
    { label: "Caixa e Equivalentes", value: data.cash_and_equivalents },
    { label: "Compulsório", value: data.compulsory_reserve },
    { label: "Títulos Públicos", value: data.government_bonds },
    { label: "Operações de Crédito", value: data.credit_operations },
    { label: "PCLD", value: data.provision_pcld, isNegative: true },
    { label: "Interbancário", value: data.interbank_assets },
    { label: "Imobilizado", value: data.fixed_assets },
    { label: "Total Ativo", value: data.total_assets, isTotal: true },
  ]

  const passivoRows: BalanceRow[] = [
    { label: "Depósitos à Vista", value: data.demand_deposits },
    { label: "CDB / Depósitos a Prazo", value: data.time_deposits_cdb },
    { label: "Interbancário", value: data.interbank_liabilities },
    { label: "Obrigações Trabalhistas", value: data.labor_obligations },
    { label: "Total Passivo", value: data.total_liabilities, isTotal: true },
  ]

  const plRows: BalanceRow[] = [
    { label: "Capital Social", value: data.equity_capital },
    { label: "Lucros Acumulados", value: data.retained_earnings },
    { label: "Total PL", value: data.total_equity, isTotal: true },
  ]

  // Verify: Total Ativo === Total Passivo + Total PL
  const isBalanced = Math.abs(data.total_assets - (data.total_liabilities + data.total_equity)) < 0.01

  return (
    <div className="space-y-3">
      {/* Header with day and balance check */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-muted-foreground" />
          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
            Dia {data.day}
          </span>
        </div>
        <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
          isBalanced
            ? "bg-emerald-500/10 border-emerald-500/20"
            : "bg-red-500/10 border-red-500/20"
        }`}>
          {isBalanced
            ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            : <XCircle className="w-3.5 h-3.5 text-red-400" />
          }
          <span className={`text-[10px] font-bold ${isBalanced ? "text-emerald-400" : "text-red-400"}`}>
            {isBalanced ? "Balancete OK" : "Desbalanceado"}
          </span>
        </div>
      </div>

      {/* Sections */}
      <BalanceSection title="Ativo" color="emerald" rows={ativoRows} delay={0} />
      <BalanceSection title="Passivo" color="rose" rows={passivoRows} delay={0.1} />
      <BalanceSection title="Patrimônio Líquido" color="sky" rows={plRows} delay={0.2} />

      {/* Equation verification footer */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="p-3 rounded-xl bg-game-surface border border-game-border"
      >
        <div className="flex items-center justify-center gap-3 text-[10px] font-mono">
          <span className="text-emerald-400 font-bold">{formatMoney(data.total_assets)}</span>
          <span className="text-muted-foreground">=</span>
          <span className="text-rose-400 font-bold">{formatMoney(data.total_liabilities)}</span>
          <span className="text-muted-foreground">+</span>
          <span className="text-sky-400 font-bold">{formatMoney(data.total_equity)}</span>
        </div>
        <p className="text-center text-[8px] text-muted-foreground/50 mt-1 uppercase tracking-widest">
          Ativo = Passivo + PL
        </p>
      </motion.div>
    </div>
  )
}

export default BalanceSheetPanel
