"use client"

import { useMemo } from "react"
import type { LoanDetailRead, PensionFundInfo, PortfolioLoansSummary, ProfitSnapshot } from "@/lib/types"
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, Line,
} from "recharts"
import { motion } from "framer-motion"
import {
  TrendingUp, TrendingDown, Banknote, CreditCard,
  AlertTriangle, DollarSign, Percent,
} from "lucide-react"

/* ── helpers ─────────────────────────────────────────────────── */

function formatMoney(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

function formatMoneyCompact(v: number): string {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(0)}`
}

function pctOf(part: number, total: number): string {
  if (total === 0) return "0%"
  return `${Math.round((part / total) * 100)}%`
}

/* ── props ───────────────────────────────────────────────────── */

interface OverviewTabProps {
  summary: PortfolioLoansSummary
  profitHistory: ProfitSnapshot[]
  loans: LoanDetailRead[]
  pensions: PensionFundInfo[]
  loading?: boolean
}

/* ── Custom Tooltip ──────────────────────────────────────────── */

function ChartTooltip({
  active, payload, label,
}: {
  active?: boolean
  payload?: Array<{ name: string; value: number; color: string }>
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="px-3 py-2 rounded-lg bg-[#1a1a2e] border border-white/10 shadow-xl">
      <p className="font-mono text-[10px] font-bold text-white/80 mb-1">Dia {label}</p>
      {payload.map((e) => (
        <div key={e.name} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: e.color }} />
          <span className="text-[9px] text-white/50 font-mono">{e.name}:</span>
          <span className="text-[10px] font-bold text-white font-mono tabular-nums">
            {formatMoney(e.value)}
          </span>
        </div>
      ))}
    </div>
  )
}

/* ── Skeleton ────────────────────────────────────────────────── */

function LoadingSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-20 rounded-xl bg-game-surface border border-game-border" />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-14 rounded-xl bg-game-surface border border-game-border" />
        ))}
      </div>
      <div className="h-[220px] rounded-xl bg-game-surface border border-game-border" />
    </div>
  )
}

/* ── Main Component ──────────────────────────────────────────── */

export function OverviewTab({ summary, profitHistory, loans, pensions, loading }: OverviewTabProps) {
  if (loading) return <LoadingSkeleton />

  const s = summary
  const profitPositive = s.total_profit >= 0
  const marginPositive = s.profit_margin >= 0
  const hasOverdue = s.overdue_percentage > 0

  const chartData = useMemo(
    () => profitHistory.map((snap) => ({
      ...snap,
      late_total: snap.late_fee_revenue + snap.card_late_fee_revenue,
      pension_total: snap.pension_admin_revenue || 0,
    })),
    [profitHistory],
  )

  const portfolioBreakdown = useMemo(() => {
    const loanProfitByType = (productType: string) => loans
      .filter((loan) => loan.product_type === productType)
      .reduce((sum, loan) => sum + ((loan.payments_made * loan.monthly_payment) - (loan.amount - (loan.remaining_balance || 0))), 0)

    return [
      { label: "Emprestimos", value: loanProfitByType("personal_loan"), Icon: Banknote, delay: 0.12 },
      { label: "Consignado", value: loanProfitByType("payroll_loan"), Icon: Banknote, delay: 0.16 },
      { label: "Financiamento", value: loanProfitByType("mortgage"), Icon: Banknote, delay: 0.20 },
      { label: "Capital Giro", value: loanProfitByType("working_capital"), Icon: Banknote, delay: 0.24 },
      { label: "Cartoes", value: s.card_profit, Icon: CreditCard, delay: 0.28 },
      { label: "Previdencia", value: s.pension_profit, Icon: DollarSign, delay: 0.32 },
    ] as const
  }, [loans, s.card_profit, s.pension_profit])

  /* stat card config */
  const bigStats = [
    {
      label: "Lucro Total",
      value: formatMoney(s.total_profit),
      positive: profitPositive,
      Icon: profitPositive ? TrendingUp : TrendingDown,
      color: profitPositive ? "emerald" : "red",
    },
    {
      label: "Margem",
      value: `${s.profit_margin.toFixed(1)}%`,
      positive: marginPositive,
      Icon: Percent,
      color: marginPositive ? "emerald" : "red",
    },
    {
      label: "Inadimplencia",
      value: `${s.overdue_percentage.toFixed(1)}%`,
      positive: !hasOverdue,
      Icon: AlertTriangle,
      color: hasOverdue ? "amber" : "emerald",
    },
  ] as const

  const colorMap = {
    emerald: { bg: "bg-emerald-500/[0.06]", border: "border-emerald-500/15", text: "text-emerald-400" },
    red:     { bg: "bg-red-500/[0.06]",     border: "border-red-500/15",     text: "text-red-400" },
    amber:   { bg: "bg-amber-500/[0.06]",   border: "border-amber-500/15",   text: "text-amber-400" },
  } as const

  return (
    <div className="space-y-3">
      {/* 1. Stat cards grandes */}
      <div className="grid grid-cols-3 gap-2">
        {bigStats.map((stat, i) => {
          const c = colorMap[stat.color]
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className={`p-3 rounded-xl border ${c.bg} ${c.border}`}
            >
              <div className="flex items-center gap-1.5 mb-1">
                <stat.Icon className={`w-3.5 h-3.5 ${c.text}`} />
                <span className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold">
                  {stat.label}
                </span>
              </div>
              <p className={`text-[13px] font-black font-mono tabular-nums ${c.text}`}>
                {stat.value}
              </p>
            </motion.div>
          )
        })}
      </div>

      {/* 2. Lucro por Produto — mini-cards */}
      <div className="grid grid-cols-3 gap-2">
        {portfolioBreakdown.map(({ label, value, Icon, delay }) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay }}
            className="p-2.5 rounded-xl bg-game-surface border border-game-border"
          >
            <div className="flex items-center gap-1.5 mb-1">
              <Icon className="w-3 h-3 text-muted-foreground" />
              <span className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold">
                {label}
              </span>
            </div>
            <p className={`text-[11px] font-black font-mono tabular-nums ${value >= 0 ? "text-emerald-400" : "text-red-400"}`}>
              {formatMoneyCompact(value)}
            </p>
            <p className="text-[8px] text-muted-foreground/60 font-mono">
              {pctOf(Math.abs(value), Math.abs(s.total_profit))} do lucro
            </p>
          </motion.div>
        ))}
      </div>

      {/* 3. Area Chart */}
      {chartData.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.24 }}
          className="p-3 rounded-xl bg-game-surface border border-game-border"
        >
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-3">
            Evolucao de Receitas e Custos
          </p>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradEmerald" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradAmber" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--game-border)" strokeOpacity={0.4} />
                <XAxis
                  dataKey="day" axisLine={false} tickLine={false}
                  tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
                />
                <YAxis
                  axisLine={false} tickLine={false} width={48}
                  tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
                  tickFormatter={(v: number) => formatMoneyCompact(v)}
                />
                <Tooltip content={<ChartTooltip />} />
                <Legend iconType="circle" iconSize={6} wrapperStyle={{ fontSize: 9, paddingTop: 4 }} />
                <Area
                  type="monotone" dataKey="loan_interest_revenue" name="Juros Emprestimos"
                  stroke="#10b981" fill="url(#gradEmerald)" strokeWidth={1.5} stackId="revenue"
                />
                <Area
                  type="monotone" dataKey="late_total" name="Juros Mora"
                  stroke="#f59e0b" fill="url(#gradAmber)" strokeWidth={1.5} stackId="revenue"
                />
                <Line
                  type="monotone" dataKey="pension_total" name="Prev. Admin"
                  stroke="#8b5cf6" strokeWidth={1.5} dot={false}
                />
                <Line
                  type="monotone" dataKey="collection_cost" name="Custos Cobranca"
                  stroke="#ef4444" strokeWidth={1.5} strokeDasharray="6 3" dot={false}
                />
                <Line
                  type="monotone" dataKey="net_profit" name="Lucro Liquido"
                  stroke="#ffffff50" strokeWidth={1.5} strokeDasharray="4 4" dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      )}

      {/* 4. Resumo numerico — grid 2x2 */}
      <div className="grid grid-cols-2 gap-2">
        {([
          { label: "Receita Dia", value: formatMoney(s.daily_revenue), delay: 0.28 },
          { label: "Emprestimos Ativos", value: String(s.total_active_loans), delay: 0.32 },
          { label: "Quitados", value: String(s.total_paid_off), delay: 0.36 },
          { label: "Inadimplentes", value: String(s.total_defaulted), delay: 0.40 },
        ] as const).map(({ label, value, delay }) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay }}
            className="p-2.5 rounded-xl bg-game-surface border border-game-border"
          >
            <span className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold block">
              {label}
            </span>
            <p className="text-[13px] font-black font-mono tabular-nums text-secondary-foreground mt-0.5">
              {value}
            </p>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
