import { useMemo } from "react"
import type { DaySummary, Transaction, TransactionCategory } from "./types"

export function formatMoney(v: number): string {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(0)}`
}

export const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  atendimento: "Atendimento",
  abertura_conta: "Abertura de Conta",
  emprestimo: "Emprestimo",
  cartao: "Cartao",
  seguro: "Seguro",
  deposito: "Deposito",
  saque: "Saque",
  reclamacao: "Reclamacao",
  treinamento: "Treinamento",
  salarios: "Salarios",
  cobranca: "Cobranca",
  pagamento_emprestimo: "Pgto Emprestimo",
  inadimplencia: "Inadimplencia",
  cdb: "CDB",
  poupanca: "Poupanca",
  juros_mora: "Juros Mora",
  anuidade_cartao: "Anuidade Cartao",
  juros_cartao: "Juros Cartao",
  custo_cobranca: "Custo Cobranca",
  inadimplencia_cartao: "Inadimpl. Cartao",
  desembolso_emprestimo: "Desembolso Emprest.",
  contratacao: "Contratacao",
  financiamento: "Financ. Imobiliario",
  capital_giro: "Capital de Giro",
  previdencia: "Previdencia",
  dividendos: "Dividendos",
  acionistas: "Acionistas",
}

export const CATEGORY_COLORS: Record<string, string> = {
  atendimento: "#10b981",
  abertura_conta: "#22d3ee",
  emprestimo: "#0ea5e9",
  cartao: "#8b5cf6",
  seguro: "#a78bfa",
  deposito: "#6ee7b7",
  saque: "#fbbf24",
  reclamacao: "#f97316",
  treinamento: "#f59e0b",
  salarios: "#ef4444",
  cobranca: "#34d399",
  pagamento_emprestimo: "#38bdf8",
  inadimplencia: "#ef4444",
  cdb: "#06b6d4",
  poupanca: "#14b8a6",
  juros_mora: "#f472b6",
  anuidade_cartao: "#c084fc",
  juros_cartao: "#e879f9",
  custo_cobranca: "#fb923c",
  inadimplencia_cartao: "#dc2626",
  desembolso_emprestimo: "#f87171",
  contratacao: "#fb7185",
  financiamento: "#3b82f6",
  capital_giro: "#f97316",
  previdencia: "#8b5cf6",
  dividendos: "#f59e0b",
  acionistas: "#64748b",
}

export interface TransactionStats {
  totalRevenue: number
  totalExpense: number
  net: number
  margin: number
  categoryBreakdown: Array<{ name: string; value: number; fill: string }>
  expenseCategoryBreakdown: Array<{ name: string; value: number; fill: string }>
  dailyData: Array<{ name: string; Receita: number; Despesa: number }>
  transactionCount: number
  revenueCount: number
  expenseCount: number
}

export function computeTransactionStats(transactions: Transaction[]): TransactionStats {
  let totalRevenue = 0
  let totalExpense = 0
  let revenueCount = 0
  let expenseCount = 0
  const byCategory = new Map<string, number>()
  const byExpenseCategory = new Map<string, number>()
  const byDay = new Map<number, { revenue: number; expense: number }>()

  for (const t of transactions) {
    if (t.type === "revenue") {
      totalRevenue += t.amount
      revenueCount++
      if (t.amount > 0) {
        byCategory.set(t.category, (byCategory.get(t.category) || 0) + t.amount)
      }
    } else {
      totalExpense += t.amount
      expenseCount++
      if (t.amount > 0) {
        byExpenseCategory.set(t.category, (byExpenseCategory.get(t.category) || 0) + t.amount)
      }
    }
    const entry = byDay.get(t.day) || { revenue: 0, expense: 0 }
    if (t.type === "revenue") entry.revenue += t.amount
    else entry.expense += t.amount
    byDay.set(t.day, entry)
  }

  const net = totalRevenue - totalExpense
  const margin = totalRevenue > 0 ? (net / totalRevenue) * 100 : 0

  const categoryBreakdown = Array.from(byCategory.entries())
    .map(([cat, val]) => ({
      name: CATEGORY_LABELS[cat as TransactionCategory] || cat,
      value: val,
      fill: CATEGORY_COLORS[cat] || "#666",
    }))
    .sort((a, b) => b.value - a.value)

  const dailyData = Array.from(byDay.entries())
    .sort(([a], [b]) => a - b)
    .map(([day, data]) => ({
      name: `${day}`,
      Receita: data.revenue,
      Despesa: data.expense,
    }))

  const expenseCategoryBreakdown = Array.from(byExpenseCategory.entries())
    .map(([cat, val]) => ({
      name: CATEGORY_LABELS[cat as TransactionCategory] || cat,
      value: val,
      fill: CATEGORY_COLORS[cat] || "#666",
    }))
    .sort((a, b) => b.value - a.value)

  return {
    totalRevenue,
    totalExpense,
    net,
    margin,
    categoryBreakdown,
    expenseCategoryBreakdown,
    dailyData,
    transactionCount: transactions.length,
    revenueCount,
    expenseCount,
  }
}

export function useTransactionStats(transactions: Transaction[]) {
  return useMemo(() => computeTransactionStats(transactions), [transactions])
}

export function filterTransactionsByDay(transactions: Transaction[], day: number): Transaction[] {
  return transactions.filter((t) => t.day === day)
}

export function filterTransactionsByRange(transactions: Transaction[], startDay: number, endDay: number): Transaction[] {
  return transactions.filter((t) => t.day >= startDay && t.day <= endDay)
}

export interface FinancialAlert {
  id: string
  type: "danger" | "warning" | "info"
  message: string
}

export interface DaySummaryAggregates {
  totalLoanRevenue: number
  totalCardRevenue: number
  totalLateFeeRevenue: number
  totalCardFeeRevenue: number
  totalCardLateFeeRevenue: number
  totalCollectionRecovered: number
  totalCollectionCost: number
  totalDefaultedLoanAmount: number
  totalDefaultedCardAmount: number
  totalSalaryExpense: number
  totalClientsServed: number
  totalClientsAngry: number
  totalRevenue: number
}

export function computeDaySummaryAggregates(summaries: DaySummary[]): DaySummaryAggregates {
  let totalLoanRevenue = 0
  let totalCardRevenue = 0
  let totalLateFeeRevenue = 0
  let totalCardFeeRevenue = 0
  let totalCardLateFeeRevenue = 0
  let totalCollectionRecovered = 0
  let totalCollectionCost = 0
  let totalDefaultedLoanAmount = 0
  let totalDefaultedCardAmount = 0
  let totalSalaryExpense = 0
  let totalClientsServed = 0
  let totalClientsAngry = 0
  let totalRevenue = 0

  for (const s of summaries) {
    totalLoanRevenue += s.loan_revenue || 0
    totalCardRevenue += s.card_revenue || 0
    totalLateFeeRevenue += s.late_fee_revenue || 0
    totalCardFeeRevenue += s.card_fee_revenue || 0
    totalCardLateFeeRevenue += s.card_late_fee_revenue || 0
    totalCollectionRecovered += s.collection_recovered || 0
    totalCollectionCost += s.collection_cost || 0
    totalDefaultedLoanAmount += s.defaulted_loan_amount || 0
    totalDefaultedCardAmount += s.defaulted_card_amount || 0
    totalSalaryExpense += s.salary_expense || 0
    totalClientsServed += s.clients_served || 0
    totalClientsAngry += s.clients_left_angry || 0
    totalRevenue += s.revenue || 0
  }

  return {
    totalLoanRevenue: Math.round(totalLoanRevenue * 100) / 100,
    totalCardRevenue: Math.round(totalCardRevenue * 100) / 100,
    totalLateFeeRevenue: Math.round(totalLateFeeRevenue * 100) / 100,
    totalCardFeeRevenue: Math.round(totalCardFeeRevenue * 100) / 100,
    totalCardLateFeeRevenue: Math.round(totalCardLateFeeRevenue * 100) / 100,
    totalCollectionRecovered: Math.round(totalCollectionRecovered * 100) / 100,
    totalCollectionCost: Math.round(totalCollectionCost * 100) / 100,
    totalDefaultedLoanAmount: Math.round(totalDefaultedLoanAmount * 100) / 100,
    totalDefaultedCardAmount: Math.round(totalDefaultedCardAmount * 100) / 100,
    totalSalaryExpense: Math.round(totalSalaryExpense * 100) / 100,
    totalClientsServed,
    totalClientsAngry,
    totalRevenue: Math.round(totalRevenue * 100) / 100,
  }
}

export function computeAlerts(
  stats: TransactionStats,
  daySummaries: DaySummary[],
  employeeCount: number,
): FinancialAlert[] {
  const alerts: FinancialAlert[] = []

  if (stats.net < 0 && stats.transactionCount > 0) {
    alerts.push({ id: "neg-profit", type: "danger", message: "Lucro negativo no periodo" })
  }

  const latest = daySummaries.length > 0 ? daySummaries[daySummaries.length - 1] : null

  if (latest && latest.default_risk_average > 15) {
    alerts.push({ id: "high-default", type: "danger", message: `Inadimplencia em ${latest.default_risk_average.toFixed(0)}%` })
  }

  if (latest && latest.average_satisfaction > 0 && latest.average_satisfaction < 60) {
    alerts.push({ id: "low-sat", type: "warning", message: `Satisfacao media em ${latest.average_satisfaction.toFixed(0)}%` })
  }

  const totalAngry = daySummaries.reduce((sum, s) => sum + s.clients_left_angry, 0)
  if (totalAngry > 3) {
    alerts.push({ id: "angry", type: "warning", message: `${totalAngry} clientes sairam irritados` })
  }

  if (stats.margin > 0 && stats.margin < 20 && stats.transactionCount > 5) {
    alerts.push({ id: "low-margin", type: "warning", message: `Margem baixa: ${stats.margin.toFixed(0)}%` })
  }

  if (employeeCount > 0 && stats.totalRevenue / employeeCount < 200 && stats.transactionCount > 5) {
    alerts.push({ id: "low-rev-emp", type: "info", message: "Receita/funcionario abaixo de R$200" })
  }

  if (daySummaries.length > 0) {
    const agg = computeDaySummaryAggregates(daySummaries)
    if (agg.totalSalaryExpense > 0 && agg.totalRevenue > 0 && agg.totalSalaryExpense > agg.totalRevenue * 0.5) {
      alerts.push({ id: "high-salary", type: "warning", message: `Salarios consomem ${((agg.totalSalaryExpense / agg.totalRevenue) * 100).toFixed(0)}% da receita` })
    }
    if (agg.totalCollectionCost > 0 && agg.totalCollectionCost > agg.totalCollectionRecovered) {
      alerts.push({ id: "collection-loss", type: "warning", message: "Custo de cobranca supera valor recuperado" })
    }
  }

  return alerts
}
