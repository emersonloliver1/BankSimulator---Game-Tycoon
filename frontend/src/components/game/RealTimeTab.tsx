"use client"

import { useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell,
} from "recharts"
import {
  TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight,
  Receipt, AlertTriangle, AlertCircle, Info,
  Landmark, CreditCard, Scale, Wallet,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import {
  formatMoney, CATEGORY_LABELS, useTransactionStats,
  filterTransactionsByDay, computeAlerts,
} from "@/lib/financial-utils"
import type { Transaction, TransactionCategory } from "@/lib/types"

/* -- KPI Card ------------------------------------------------- */

function KPICard({
  label, value, trend, trendLabel, color, delay = 0,
}: {
  label: string; value: string; trend?: number; trendLabel?: string
  color: string; delay?: number
}) {
  const trendColor = trend === undefined ? undefined : trend >= 0 ? "#10b981" : "#ef4444"
  const TrendIcon = trend === undefined ? null : trend >= 0 ? TrendingUp : TrendingDown

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="p-2.5 rounded-xl bg-game-surface border border-game-border"
    >
      <span className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold block">
        {label}
      </span>
      <p className="text-sm font-black tabular-nums mt-0.5 leading-tight" style={{ color }}>
        {value}
      </p>
      {trend !== undefined && TrendIcon && (
        <div className="flex items-center gap-1 mt-0.5">
          <TrendIcon className="w-2.5 h-2.5" style={{ color: trendColor }} />
          <span className="text-[8px] font-bold tabular-nums" style={{ color: trendColor }}>
            {trend > 0 ? "+" : ""}{trend.toFixed(0)}%
          </span>
          {trendLabel && (
            <span className="text-[7px] text-muted-foreground">{trendLabel}</span>
          )}
        </div>
      )}
    </motion.div>
  )
}

/* -- Transaction Row ------------------------------------------ */

function TransactionRow({ tx, index }: { tx: Transaction; index: number }) {
  const isRevenue = tx.type === "revenue"
  return (
    <motion.div
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03 }}
      className="flex items-center gap-2 py-1.5 border-b border-game-border/50 last:border-0"
    >
      <div
        className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
        style={{
          backgroundColor: isRevenue ? "#10b98115" : "#ef444415",
          border: `1px solid ${isRevenue ? "#10b98125" : "#ef444425"}`,
        }}
      >
        {isRevenue
          ? <ArrowUpRight className="w-3 h-3 text-emerald-400" />
          : <ArrowDownRight className="w-3 h-3 text-red-400" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-semibold text-secondary-foreground truncate">
          {tx.description}
        </p>
        <p className="text-[9px] text-muted-foreground">
          {CATEGORY_LABELS[tx.category]} · Dia {tx.day}
        </p>
      </div>
      <span
        className={`text-[11px] font-black tabular-nums shrink-0 ${
          isRevenue ? "text-emerald-400" : "text-red-400"
        }`}
      >
        {isRevenue ? "+" : "-"}{formatMoney(tx.amount)}
      </span>
    </motion.div>
  )
}

/* -- Custom Tooltip ------------------------------------------- */

function CustomTooltip({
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
      {payload.map((entry) => (
        <div key={entry.name} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-muted-foreground">{entry.name}:</span>
          <span className="font-bold text-secondary-foreground">
            {formatMoney(entry.value)}
          </span>
        </div>
      ))}
    </div>
  )
}

/* -- Alert Colors --------------------------------------------- */

const ALERT_ICONS = { danger: AlertTriangle, warning: AlertCircle, info: Info }
const ALERT_COLORS = {
  danger: { bg: "bg-red-500/10", border: "border-red-500/20", text: "text-red-400" },
  warning: { bg: "bg-amber-500/10", border: "border-amber-500/20", text: "text-amber-400" },
  info: { bg: "bg-sky-500/10", border: "border-sky-500/20", text: "text-sky-400" },
}

/* -- Portfolio Metric Row ------------------------------------- */

function PortfolioMetric({ icon: Icon, label, value, color }: {
  icon: React.ElementType; label: string; value: string; color: string
}) {
  return (
    <div className="flex items-center gap-2 py-1">
      <Icon className="w-3 h-3 shrink-0" style={{ color }} />
      <span className="text-[10px] text-muted-foreground flex-1">{label}</span>
      <span className="text-[10px] font-bold tabular-nums" style={{ color }}>{value}</span>
    </div>
  )
}

/* -- Main Component ------------------------------------------- */

export function RealTimeTab() {
  const { transactions, session, daySummaries, employees } = useGameStore()

  const currentDay = session?.current_day ?? 1
  const todayTx = useMemo(
    () => filterTransactionsByDay(transactions, currentDay),
    [transactions, currentDay],
  )
  const yesterdayTx = useMemo(
    () => filterTransactionsByDay(transactions, currentDay - 1),
    [transactions, currentDay],
  )

  const todayStats = useTransactionStats(todayTx)
  const yesterdayStats = useTransactionStats(yesterdayTx)

  const alerts = useMemo(
    () => computeAlerts(todayStats, daySummaries, employees.length),
    [todayStats, daySummaries, employees.length],
  )

  // Trends vs yesterday
  const revenueTrend = yesterdayStats.totalRevenue > 0
    ? ((todayStats.totalRevenue - yesterdayStats.totalRevenue) / yesterdayStats.totalRevenue) * 100
    : undefined
  const expenseTrend = yesterdayStats.totalExpense > 0
    ? ((todayStats.totalExpense - yesterdayStats.totalExpense) / yesterdayStats.totalExpense) * 100
    : undefined

  // Satisfaction & default from latest completed day summary
  const latestSummary = daySummaries.length > 0 ? daySummaries[daySummaries.length - 1] : null
  const prevSummary = daySummaries.length > 1 ? daySummaries[daySummaries.length - 2] : null
  const satisfaction = latestSummary?.average_satisfaction ?? 0
  const satisfactionTrend = prevSummary && prevSummary.average_satisfaction > 0
    ? ((satisfaction - prevSummary.average_satisfaction) / prevSummary.average_satisfaction) * 100
    : undefined
  const defaultRate = latestSummary?.default_risk_average ?? 0
  const clientsServed = latestSummary?.clients_served ?? todayStats.revenueCount
  const salaryExpense = latestSummary?.salary_expense ?? 0

  // Revenue vs expense by period (morning / afternoon)
  const periodData = useMemo(() => {
    return ["Manha", "Tarde"].map((p) => {
      const periodKey = p === "Manha" ? "morning" : "afternoon"
      const periodTx = todayTx.filter((t) => t.period === periodKey)
      return {
        name: p,
        Receita: periodTx.filter((t) => t.type === "revenue").reduce((s, t) => s + t.amount, 0),
        Despesa: periodTx.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0),
      }
    })
  }, [todayTx])

  const recentTransactions = useMemo(() => [...todayTx].reverse().slice(0, 20), [todayTx])

  return (
    <div className="space-y-3">
      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-1.5">
          {alerts.map((alert) => {
            const AlertIcon = ALERT_ICONS[alert.type]
            const colors = ALERT_COLORS[alert.type]
            return (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg ${colors.bg} border ${colors.border}`}
              >
                <AlertIcon className={`w-3.5 h-3.5 shrink-0 ${colors.text}`} />
                <span className={`text-[11px] font-semibold ${colors.text}`}>
                  {alert.message}
                </span>
              </motion.div>
            )
          })}
        </div>
      )}

      {/* KPI Cards - 4x2 */}
      <div className="grid grid-cols-4 gap-1.5">
        <KPICard
          label="Receita" value={formatMoney(todayStats.totalRevenue)}
          trend={revenueTrend} trendLabel="vs ontem" color="#10b981" delay={0}
        />
        <KPICard
          label="Despesas" value={formatMoney(todayStats.totalExpense)}
          trend={expenseTrend} trendLabel="vs ontem" color="#ef4444" delay={0.03}
        />
        <KPICard
          label="Lucro" value={formatMoney(todayStats.net)}
          color={todayStats.net >= 0 ? "#10b981" : "#ef4444"} delay={0.06}
        />
        <KPICard
          label="Margem" value={`${todayStats.margin.toFixed(0)}%`}
          color={todayStats.margin >= 30 ? "#10b981" : todayStats.margin >= 15 ? "#f59e0b" : "#ef4444"}
          delay={0.09}
        />
        <KPICard label="Clientes" value={`${clientsServed}`} color="#0ea5e9" delay={0.12} />
        <KPICard
          label="Satisfacao" value={satisfaction > 0 ? `${satisfaction.toFixed(0)}%` : "--"}
          trend={satisfactionTrend}
          color={satisfaction >= 70 ? "#10b981" : satisfaction >= 50 ? "#f59e0b" : "#ef4444"}
          delay={0.15}
        />
        <KPICard
          label="Inadimpl." value={defaultRate > 0 ? `${defaultRate.toFixed(0)}%` : "--"}
          color={defaultRate <= 10 ? "#10b981" : defaultRate <= 20 ? "#f59e0b" : "#ef4444"}
          delay={0.18}
        />
        <KPICard
          label="Salarios" value={salaryExpense > 0 ? formatMoney(salaryExpense) : "--"}
          color="#f59e0b" delay={0.21}
        />
      </div>

      {/* Portfolio Financeiro */}
      {latestSummary && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="p-3 rounded-xl bg-game-surface border border-game-border"
        >
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-2">
            Portfolio Financeiro - Dia {latestSummary.day}
          </p>
          <div className="grid grid-cols-2 gap-x-4">
            <div className="space-y-0.5">
              <PortfolioMetric
                icon={Landmark} label="Emprest. Ativos"
                value={`${latestSummary.active_loans}`} color="#0ea5e9"
              />
              <PortfolioMetric
                icon={Landmark} label="Receita Juros"
                value={formatMoney(latestSummary.loan_revenue)} color="#10b981"
              />
              <PortfolioMetric
                icon={CreditCard} label="Receita Cartoes"
                value={formatMoney(latestSummary.card_revenue)} color="#8b5cf6"
              />
              <PortfolioMetric
                icon={CreditCard} label="Cartoes Inadimpl."
                value={`${latestSummary.defaulted_cards}`} color="#ef4444"
              />
            </div>
            <div className="space-y-0.5">
              <PortfolioMetric
                icon={Scale} label="Cobranca Recup."
                value={formatMoney(latestSummary.collection_recovered)} color="#34d399"
              />
              <PortfolioMetric
                icon={Scale} label="Custo Cobranca"
                value={formatMoney(latestSummary.collection_cost)} color="#fb923c"
              />
              <PortfolioMetric
                icon={Wallet} label="Salarios Dia"
                value={formatMoney(latestSummary.salary_expense || 0)} color="#f59e0b"
              />
              <PortfolioMetric
                icon={Landmark} label="Emprest. Inadimpl."
                value={`${latestSummary.defaulted_loans}`} color="#ef4444"
              />
            </div>
          </div>
        </motion.div>
      )}

      {/* Revenue vs Expense by Period */}
      {periodData.some((p) => p.Receita > 0 || p.Despesa > 0) && (
        <div className="p-3 rounded-xl bg-game-surface border border-game-border">
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-3">
            Receita vs Despesa por Periodo
          </p>
          <div className="h-[100px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={periodData} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--game-border)" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
                  axisLine={false} tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
                  axisLine={false} tickLine={false}
                  tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}K`}
                  width={30}
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="Receita" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="Despesa" fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-4 mt-1.5">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-sm bg-emerald-500" />
              <span className="text-[9px] text-muted-foreground">Receita</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-sm bg-red-500" />
              <span className="text-[9px] text-muted-foreground">Despesa</span>
            </div>
          </div>
        </div>
      )}

      {/* Revenue by Category - donut */}
      {todayStats.categoryBreakdown.length > 0 && (
        <div className="p-3 rounded-xl bg-game-surface border border-game-border">
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-2">
            Receita por Categoria
          </p>
          <div className="flex items-center gap-3">
            <div className="w-[72px] h-[72px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={todayStats.categoryBreakdown}
                    dataKey="value" cx="50%" cy="50%"
                    innerRadius={20} outerRadius={33} strokeWidth={0}
                  >
                    {todayStats.categoryBreakdown.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-1">
              {todayStats.categoryBreakdown.slice(0, 5).map((c) => (
                <div key={c.name} className="flex items-center gap-1.5">
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: c.fill }}
                  />
                  <span className="text-[10px] text-muted-foreground truncate flex-1">
                    {c.name}
                  </span>
                  <span className="text-[10px] font-bold text-secondary-foreground tabular-nums">
                    {formatMoney(c.value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Expense by Category - donut */}
      {todayStats.expenseCategoryBreakdown.length > 0 && (
        <div className="p-3 rounded-xl bg-game-surface border border-game-border">
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-2">
            Despesas por Categoria
          </p>
          <div className="flex items-center gap-3">
            <div className="w-[72px] h-[72px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={todayStats.expenseCategoryBreakdown}
                    dataKey="value" cx="50%" cy="50%"
                    innerRadius={20} outerRadius={33} strokeWidth={0}
                  >
                    {todayStats.expenseCategoryBreakdown.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-1">
              {todayStats.expenseCategoryBreakdown.slice(0, 5).map((c) => (
                <div key={c.name} className="flex items-center gap-1.5">
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: c.fill }}
                  />
                  <span className="text-[10px] text-muted-foreground truncate flex-1">
                    {c.name}
                  </span>
                  <span className="text-[10px] font-bold text-secondary-foreground tabular-nums">
                    {formatMoney(c.value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live transaction feed */}
      <div className="p-3 rounded-xl bg-game-surface border border-game-border">
        <div className="flex items-center gap-2 mb-2">
          <Receipt className="w-3 h-3 text-muted-foreground" />
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold">
            Extrato do Dia {currentDay}
          </p>
          <div className="ml-auto flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[8px] text-emerald-400/70 font-bold uppercase">Ao vivo</span>
          </div>
        </div>

        <AnimatePresence mode="popLayout">
          {recentTransactions.length > 0 ? (
            <div className="max-h-[180px] overflow-y-auto scrollbar-thin">
              {recentTransactions.map((tx, i) => (
                <TransactionRow key={tx.id} tx={tx} index={i} />
              ))}
            </div>
          ) : (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-[10px] text-muted-foreground/50 text-center py-4"
            >
              Nenhuma transacao hoje
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Day footer */}
      {session && (
        <div className="p-2 rounded-lg bg-game-surface/50 border border-game-border/50 text-center">
          <span className="text-[10px] text-muted-foreground">
            Semana {session.week_number} · Dia {session.current_day} · {session.current_period === "morning" ? "Manha" : session.current_period === "afternoon" ? "Tarde" : "Fim do Dia"}
          </span>
        </div>
      )}
    </div>
  )
}
