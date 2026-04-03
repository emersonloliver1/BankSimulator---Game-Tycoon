"use client"

import { useState, useMemo } from "react"
import { motion } from "framer-motion"
import {
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  AreaChart, Area, LineChart, Line, PieChart, Pie, Cell,
} from "recharts"
import {
  TrendingUp, TrendingDown, Award, Zap, Target,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import {
  formatMoney, CATEGORY_LABELS, CATEGORY_COLORS,
  useTransactionStats,
  computeDaySummaryAggregates,
} from "@/lib/financial-utils"
import { DRETable } from "./DRETable"
import type { Transaction, TransactionCategory, DaySummary } from "@/lib/types"

/* -- Helper: global day label from week+day -- */
const DAYS_PER_WEEK = 5

function globalDay(s: DaySummary): number {
  return ((s.week_number ?? 1) - 1) * DAYS_PER_WEEK + s.day
}

function dayLabel(week: number, day: number): string {
  return `S${week}D${day}`
}

/* -- Constants -- */
type PeriodFilter = "all" | "week" | "day"

const SCORE_LABELS: Record<string, string> = {
  goals: "Metas", satisfaction: "Satisfacao", revenue: "Receita",
  efficiency: "Eficiencia", risk: "Risco", clients: "Clientes",
}
const PIE_COLORS = ["#10b981", "#0ea5e9", "#f59e0b", "#8b5cf6", "#ec4899", "#ef4444"]

/* -- Tooltip -- */
function ChartTooltip({
  active, payload, label,
}: {
  active?: boolean
  payload?: Array<{ name: string; value: number; color: string }>
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="px-3 py-2 rounded-lg bg-card border border-border shadow-xl text-xs">
      <p className="font-bold text-secondary-foreground mb-1">{label}</p>
      {payload.map((e) => (
        <div key={e.name} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: e.color }} />
          <span className="text-muted-foreground">{e.name}:</span>
          <span className="font-bold text-secondary-foreground">{formatMoney(e.value)}</span>
        </div>
      ))}
    </div>
  )
}

/* -- Portfolio Summary Section -- */
function PortfolioSummarySection({ summaries }: { summaries: DaySummary[] }) {
  const agg = useMemo(() => computeDaySummaryAggregates(summaries), [summaries])

  if (summaries.length === 0) return null

  const rows: Array<{ label: string; value: number; color: string }> = [
    { label: "Receita Emprestimos", value: agg.totalLoanRevenue, color: "#0ea5e9" },
    { label: "Receita Cartoes", value: agg.totalCardRevenue, color: "#8b5cf6" },
    { label: "Juros Mora (Emprest.)", value: agg.totalLateFeeRevenue, color: "#f472b6" },
    { label: "Anuidades Cartoes", value: agg.totalCardFeeRevenue, color: "#c084fc" },
    { label: "Juros Mora (Cartoes)", value: agg.totalCardLateFeeRevenue, color: "#e879f9" },
    { label: "Cobranca Recuperada", value: agg.totalCollectionRecovered, color: "#34d399" },
    { label: "Custo Cobranca", value: agg.totalCollectionCost, color: "#fb923c" },
    { label: "Inadimpl. Emprestimos", value: agg.totalDefaultedLoanAmount, color: "#ef4444" },
    { label: "Inadimpl. Cartoes", value: agg.totalDefaultedCardAmount, color: "#dc2626" },
    { label: "Salarios", value: agg.totalSalaryExpense, color: "#f59e0b" },
  ]

  const hasData = rows.some((r) => r.value > 0)
  if (!hasData) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-3 rounded-xl bg-game-surface border border-game-border"
    >
      <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-2">
        Resumo do Portfolio
      </p>
      <div className="space-y-0.5">
        {rows.filter((r) => r.value > 0).map((r) => (
          <div key={r.label} className="flex items-center justify-between py-0.5">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: r.color }} />
              <span className="text-[10px] text-muted-foreground">{r.label}</span>
            </div>
            <span className="text-[10px] font-bold tabular-nums text-secondary-foreground">
              {formatMoney(r.value)}
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between pt-2 mt-2 border-t border-game-border">
        <span className="text-[10px] font-bold text-muted-foreground">
          {agg.totalClientsServed} atendidos · {agg.totalClientsAngry} irritados
        </span>
        <span className="text-[10px] font-bold tabular-nums text-emerald-400">
          Receita Total: {formatMoney(agg.totalRevenue)}
        </span>
      </div>
    </motion.div>
  )
}

/* -- Main Component -- */
export function HistoryTab() {
  const { transactions, session, daySummaries, weekReport } = useGameStore()

  const currentWeek = session?.week_number ?? 1
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("all")
  const [selectedWeek, setSelectedWeek] = useState(currentWeek)
  const [selectedGlobalDay, setSelectedGlobalDay] = useState<number | null>(null)

  // Build global day entries from daySummaries
  const allDayEntries = useMemo(() =>
    daySummaries.map((s) => ({
      summary: s,
      gDay: globalDay(s),
      label: dayLabel(s.week_number ?? 1, s.day),
    })).sort((a, b) => a.gDay - b.gDay),
    [daySummaries],
  )

  // Available weeks from summaries
  const availableWeeks = useMemo(() => {
    const weeks = new Set(daySummaries.map((s) => s.week_number ?? 1))
    weeks.add(currentWeek)
    return Array.from(weeks).sort((a, b) => a - b)
  }, [daySummaries, currentWeek])

  // Filter summaries based on period
  const filteredSummaries = useMemo(() => {
    switch (periodFilter) {
      case "all": return daySummaries
      case "week": return daySummaries.filter((s) => (s.week_number ?? 1) === selectedWeek)
      case "day": {
        if (selectedGlobalDay === null) return []
        return daySummaries.filter((s) => globalDay(s) === selectedGlobalDay)
      }
    }
  }, [daySummaries, periodFilter, selectedWeek, selectedGlobalDay])

  // Filter transactions: match by day numbers present in filtered summaries
  const filteredTx = useMemo(() => {
    if (periodFilter === "all") return transactions
    const daySet = new Set(filteredSummaries.map((s) => s.day))
    // For "week" filter, also match week-relative days from transactions
    return transactions.filter((t) => daySet.has(t.day))
  }, [transactions, periodFilter, filteredSummaries])

  const stats = useTransactionStats(filteredTx)
  const allStats = useTransactionStats(transactions)

  // Period label
  const periodLabel = useMemo(() => {
    switch (periodFilter) {
      case "all": return `Historico Completo (${daySummaries.length} dias)`
      case "week": return `Semana ${selectedWeek}`
      case "day": {
        if (selectedGlobalDay === null) return "Selecione um dia"
        const entry = allDayEntries.find((e) => e.gDay === selectedGlobalDay)
        return entry ? entry.label : `Dia ${selectedGlobalDay}`
      }
    }
  }, [periodFilter, daySummaries.length, selectedWeek, selectedGlobalDay, allDayEntries])

  // Summary-based revenue/expense trend charts (cross-week)
  const summaryChartData = useMemo(() =>
    allDayEntries.map((e) => ({
      name: e.label,
      Receita: e.summary.revenue + (e.summary.loan_revenue || 0) + (e.summary.card_revenue || 0),
      Despesa: (e.summary.collection_cost || 0) + (e.summary.defaulted_loan_amount || 0)
        + (e.summary.defaulted_card_amount || 0) + (e.summary.salary_expense || 0),
    })),
    [allDayEntries],
  )

  // Capital evolution from summaries (cumulative)
  const capitalEvolution = useMemo(() => {
    let cum = 0
    return summaryChartData.map((d) => {
      cum += d.Receita - d.Despesa
      return { name: d.name, valor: cum }
    })
  }, [summaryChartData])

  // Product ranking from transactions
  const productRanking = useMemo(() => {
    const map = new Map<string, { revenue: number; count: number }>()
    for (const t of filteredTx) {
      if (t.type === "revenue" && t.amount > 0) {
        const e = map.get(t.category) || { revenue: 0, count: 0 }
        e.revenue += t.amount
        e.count++
        map.set(t.category, e)
      }
    }
    return Array.from(map.entries())
      .map(([cat, d]) => ({
        category: CATEGORY_LABELS[cat as TransactionCategory] || cat,
        revenue: d.revenue, count: d.count,
        color: CATEGORY_COLORS[cat] || "#666",
      }))
      .sort((a, b) => b.revenue - a.revenue)
  }, [filteredTx])

  // Score components
  const scoreComponents = weekReport?.performance?.components
    ? Object.entries(weekReport.performance.components).map(([key, value], i) => ({
        name: SCORE_LABELS[key] || key,
        value,
        fill: PIE_COLORS[i % PIE_COLORS.length],
      }))
    : []

  return (
    <div className="space-y-3">
      {/* Period Selector */}
      <div className="p-3 rounded-xl bg-game-surface border border-game-border">
        <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-2">
          Periodo
        </p>
        <div className="flex gap-1.5 mb-2">
          {([
            { id: "all" as const, label: "Tudo" },
            { id: "week" as const, label: "Semana" },
            { id: "day" as const, label: "Dia" },
          ]).map((opt) => (
            <button
              key={opt.id}
              onClick={() => setPeriodFilter(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                periodFilter === opt.id
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20"
                  : "text-muted-foreground hover:text-secondary-foreground border border-transparent hover:bg-game-surface-hover"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {periodFilter === "week" && (
          <div className="flex gap-1 flex-wrap">
            {availableWeeks.map((w) => (
              <button
                key={w}
                onClick={() => setSelectedWeek(w)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                  selectedWeek === w
                    ? "bg-sky-500/15 text-sky-400 border border-sky-500/20"
                    : "text-muted-foreground hover:bg-game-surface-hover border border-transparent"
                }`}
              >
                S{w}
              </button>
            ))}
          </div>
        )}

        {periodFilter === "day" && (
          <div className="flex gap-1 flex-wrap">
            {allDayEntries.map((e) => (
              <button
                key={e.gDay}
                onClick={() => setSelectedGlobalDay(e.gDay)}
                className={`px-2 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                  selectedGlobalDay === e.gDay
                    ? "bg-sky-500/15 text-sky-400 border border-sky-500/20"
                    : "text-muted-foreground hover:bg-game-surface-hover border border-transparent"
                }`}
              >
                {e.label}
              </button>
            ))}
          </div>
        )}

        <p className="text-[10px] text-muted-foreground mt-2 font-semibold">{periodLabel}</p>
      </div>

      {/* KPIs — from daySummary aggregates */}
      {filteredSummaries.length > 0 && (() => {
        const agg = computeDaySummaryAggregates(filteredSummaries)
        const totalIncome = agg.totalRevenue + agg.totalLoanRevenue + agg.totalCardRevenue
        const totalCost = agg.totalCollectionCost + agg.totalDefaultedLoanAmount + agg.totalDefaultedCardAmount + agg.totalSalaryExpense
        const net = totalIncome - totalCost
        const margin = totalIncome > 0 ? (net / totalIncome) * 100 : 0
        return (
          <div className="grid grid-cols-3 gap-1.5">
            <motion.div
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              className="p-2.5 rounded-xl bg-game-surface border border-game-border"
            >
              <span className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold block">Receita</span>
              <p className="text-base font-black text-emerald-400 tabular-nums">{formatMoney(totalIncome)}</p>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
              className="p-2.5 rounded-xl bg-game-surface border border-game-border"
            >
              <span className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold block">Despesas</span>
              <p className="text-base font-black text-red-400 tabular-nums">{formatMoney(totalCost)}</p>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
              className="p-2.5 rounded-xl bg-game-surface border border-game-border"
            >
              <span className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold block">Lucro</span>
              <p className={`text-base font-black tabular-nums ${net >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                {formatMoney(net)}
              </p>
              <span className="text-[8px] text-muted-foreground">Margem {margin.toFixed(0)}%</span>
            </motion.div>
          </div>
        )
      })()}

      {/* DRE (from transactions) */}
      {filteredTx.length > 0 && (
        <DRETable transactions={filteredTx} periodLabel={periodLabel} />
      )}

      {/* Portfolio Summary (from daySummaries) */}
      {filteredSummaries.length > 0 && (
        <PortfolioSummarySection summaries={filteredSummaries} />
      )}

      {/* Cash Flow Evolution (cross-week) */}
      {capitalEvolution.length > 1 && (
        <div className="p-3 rounded-xl bg-game-surface border border-game-border">
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-3">
            Fluxo de Caixa Acumulado
          </p>
          <div className="h-[120px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={capitalEvolution}>
                <defs>
                  <linearGradient id="cashFlowGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--game-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => formatMoney(v)} width={45} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="valor" stroke="#10b981" fill="url(#cashFlowGrad)" strokeWidth={2} name="Fluxo" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Revenue vs Expense Trend (cross-week from summaries) */}
      {summaryChartData.length > 1 && (
        <div className="p-3 rounded-xl bg-game-surface border border-game-border">
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-3">
            Tendencia Receita vs Despesa
          </p>
          <div className="h-[120px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={summaryChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--game-border)" />
                <XAxis dataKey="name" tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}K`} width={30} />
                <Tooltip content={<ChartTooltip />} />
                <Line type="monotone" dataKey="Receita" stroke="#10b981" strokeWidth={2} dot={{ r: 3, fill: "#10b981" }} />
                <Line type="monotone" dataKey="Despesa" stroke="#ef4444" strokeWidth={2} dot={{ r: 3, fill: "#ef4444" }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-4 mt-1.5">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-[9px] text-muted-foreground">Receita</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full bg-red-500" />
              <span className="text-[9px] text-muted-foreground">Despesa</span>
            </div>
          </div>
        </div>
      )}

      {/* Product Ranking */}
      {productRanking.length > 0 && (
        <div className="p-3 rounded-xl bg-game-surface border border-game-border">
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-2">
            Ranking por Categoria
          </p>
          <div className="space-y-1.5">
            {productRanking.map((p, i) => (
              <div key={p.category} className="flex items-center gap-2">
                <span className="text-[10px] font-black text-muted-foreground/50 w-4 text-right">#{i + 1}</span>
                <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                <span className="text-[10px] text-secondary-foreground font-semibold flex-1 truncate">{p.category}</span>
                <span className="text-[9px] text-muted-foreground tabular-nums">{p.count}x</span>
                <span className="text-[10px] font-bold text-emerald-400 tabular-nums">{formatMoney(p.revenue)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Score Composition */}
      {scoreComponents.length > 0 && periodFilter !== "day" && (
        <>
          {weekReport && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 via-transparent to-emerald-500/5 border border-amber-500/15"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-400" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400/80">
                    Semana {weekReport.week_number}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20">
                  <Zap className="w-3 h-3 text-amber-400" />
                  <span className="text-xs font-black text-amber-300 tabular-nums">+{weekReport.xp_gained} XP</span>
                </div>
              </div>
              <div className="flex items-end gap-3">
                <p className="text-3xl font-black text-amber-300 tabular-nums leading-none">{weekReport.score}</p>
                <span className="text-xs text-muted-foreground font-bold mb-0.5">pontos</span>
              </div>
              <div className="flex items-center gap-4 mt-3">
                <div className="flex items-center gap-1.5">
                  <Target className="w-3 h-3 text-emerald-400" />
                  <span className="text-[10px] text-muted-foreground">
                    <span className="font-bold text-emerald-400">{weekReport.completed_goals}</span>/{weekReport.goals_total} metas
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <TrendingUp className="w-3 h-3 text-sky-400" />
                  <span className="text-[10px] text-muted-foreground">
                    Eficiencia <span className="font-bold text-sky-400">{((weekReport.performance?.efficiency ?? 0) * 100).toFixed(0)}%</span>
                  </span>
                </div>
              </div>
            </motion.div>
          )}
          <div className="p-3 rounded-xl bg-game-surface border border-game-border">
            <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-2">Composicao do Score</p>
            <div className="flex items-center gap-2">
              <div className="w-[80px] h-[80px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={scoreComponents} dataKey="value" cx="50%" cy="50%" innerRadius={22} outerRadius={36} strokeWidth={0}>
                      {scoreComponents.map((entry, i) => (
                        <Cell key={i} fill={entry.fill} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 grid grid-cols-2 gap-x-3 gap-y-1">
                {scoreComponents.map((c) => (
                  <div key={c.name} className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.fill }} />
                    <span className="text-[10px] text-muted-foreground truncate">{c.name}</span>
                    <span className="text-[10px] font-bold text-secondary-foreground ml-auto tabular-nums">{c.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Footer */}
      {session && (
        <div className="p-2 rounded-lg bg-game-surface/50 border border-game-border/50 text-center">
          <span className="text-[10px] text-muted-foreground">
            Semana {session.week_number} · Dia {session.current_day}
          </span>
        </div>
      )}
    </div>
  )
}
