"use client"

import { useMemo } from "react"
import { motion } from "framer-motion"
import { FileText } from "lucide-react"
import { formatMoney } from "@/lib/financial-utils"
import type { Transaction, TransactionCategory } from "@/lib/types"

interface DRETableProps {
  transactions: Transaction[]
  periodLabel: string
  provisionExpense?: number
  collateralRecovery?: number
}

/* Categories grouped for DRE structure */
const OPERATIONAL_REVENUE: TransactionCategory[] = [
  "atendimento", "abertura_conta", "deposito", "seguro", "cdb", "poupanca", "previdencia",
]
const FINANCIAL_REVENUE: TransactionCategory[] = [
  "emprestimo", "pagamento_emprestimo", "juros_mora", "financiamento", "capital_giro",
  "anuidade_cartao", "juros_cartao", "cartao", "cobranca",
]
const PERSONNEL_EXPENSES: TransactionCategory[] = [
  "salarios", "contratacao", "treinamento",
]
const OPERATIONAL_EXPENSES: TransactionCategory[] = [
  "custo_cobranca", "desembolso_emprestimo", "saque",
]
const DEFAULT_LOANS: TransactionCategory[] = ["inadimplencia"]
const DEFAULT_CARDS: TransactionCategory[] = ["inadimplencia_cartao"]

const CATEGORY_DISPLAY: Record<string, string> = {
  atendimento: "Atendimento",
  abertura_conta: "Abertura de Conta",
  emprestimo: "Emprestimo",
  cartao: "Faturas Cartao",
  seguro: "Seguro",
  deposito: "Deposito",
  saque: "Saque",
  reclamacao: "Reclamacao",
  treinamento: "Treinamento",
  salarios: "Salarios",
  cobranca: "Cobranca Recuperada",
  pagamento_emprestimo: "Juros Emprestimo",
  inadimplencia: "Emprestimos",
  cdb: "CDB",
  poupanca: "Poupanca",
  juros_mora: "Juros Mora",
  anuidade_cartao: "Anuidade Cartao",
  juros_cartao: "Juros Cartao",
  custo_cobranca: "Custo Cobranca",
  inadimplencia_cartao: "Cartoes",
  desembolso_emprestimo: "Desembolso Emprest.",
  contratacao: "Contratacao",
  financiamento: "Financiamento",
  capital_giro: "Capital de Giro",
  previdencia: "Previdencia",
}

function groupByCategory(transactions: Transaction[], categories: TransactionCategory[]) {
  const map = new Map<string, number>()
  for (const t of transactions) {
    if (categories.includes(t.category)) {
      const label = CATEGORY_DISPLAY[t.category] || t.category
      map.set(label, (map.get(label) || 0) + t.amount)
    }
  }
  return Array.from(map.entries())
    .sort(([, a], [, b]) => b - a)
    .map(([name, value]) => ({ name, value }))
}

export function DRETable({ transactions, periodLabel, provisionExpense = 0, collateralRecovery = 0 }: DRETableProps) {
  const data = useMemo(() => {
    const revenues = transactions.filter((t) => t.type === "revenue")
    const expenses = transactions.filter((t) => t.type === "expense")

    // Revenue groups
    const opRevItems = groupByCategory(revenues, OPERATIONAL_REVENUE)
    const finRevItems = groupByCategory(revenues, FINANCIAL_REVENUE)
    // Catch any revenue that doesn't fit known categories
    const knownRevCats = new Set([...OPERATIONAL_REVENUE, ...FINANCIAL_REVENUE])
    const otherRevItems = groupByCategory(
      revenues.filter((t) => !knownRevCats.has(t.category)),
      revenues.filter((t) => !knownRevCats.has(t.category)).map((t) => t.category),
    )
    const totalOpRev = opRevItems.reduce((s, i) => s + i.value, 0)
    const totalFinRev = finRevItems.reduce((s, i) => s + i.value, 0)
    const totalOtherRev = otherRevItems.reduce((s, i) => s + i.value, 0)
    const totalRevenue = totalOpRev + totalFinRev + totalOtherRev

    // Expense groups
    const personnelItems = groupByCategory(expenses, PERSONNEL_EXPENSES)
    const opExpItems = groupByCategory(expenses, OPERATIONAL_EXPENSES)
    const defaultLoanItems = groupByCategory(expenses, DEFAULT_LOANS)
    const defaultCardItems = groupByCategory(expenses, DEFAULT_CARDS)
    // Catch any expense that doesn't fit
    const knownExpCats = new Set([...PERSONNEL_EXPENSES, ...OPERATIONAL_EXPENSES, ...DEFAULT_LOANS, ...DEFAULT_CARDS])
    const otherExpItems = groupByCategory(
      expenses.filter((t) => !knownExpCats.has(t.category)),
      expenses.filter((t) => !knownExpCats.has(t.category)).map((t) => t.category),
    )
    const totalPersonnel = personnelItems.reduce((s, i) => s + i.value, 0)
    const totalOpExp = opExpItems.reduce((s, i) => s + i.value, 0)
    const totalDefaultLoans = defaultLoanItems.reduce((s, i) => s + i.value, 0)
    const totalDefaultCards = defaultCardItems.reduce((s, i) => s + i.value, 0)
    const totalOtherExp = otherExpItems.reduce((s, i) => s + i.value, 0)

    // Intermediation expenses (provision + defaults)
    const totalDefaults = totalDefaultLoans + totalDefaultCards
    const totalIntermediationExp = totalDefaults + provisionExpense

    // Gross result (Resultado Bruto de Intermediacao)
    const grossResult = totalRevenue - totalIntermediationExp + collateralRecovery

    // Operating expenses
    const operatingExpenses = totalPersonnel + totalOpExp + totalOtherExp

    // Net profit
    const netProfit = grossResult - operatingExpenses
    const grossMargin = totalRevenue > 0 ? (grossResult / totalRevenue) * 100 : 0
    const netMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0

    return {
      // Revenue
      opRevItems, finRevItems, otherRevItems,
      totalOpRev, totalFinRev, totalOtherRev, totalRevenue,
      // Intermediation Expenses
      defaultLoanItems, defaultCardItems,
      totalDefaultLoans, totalDefaultCards, totalDefaults,
      provisionExpense, collateralRecovery, totalIntermediationExp,
      // Gross result
      grossResult, grossMargin,
      // Operating Expenses
      personnelItems, opExpItems, otherExpItems,
      totalPersonnel, totalOpExp, totalOtherExp,
      operatingExpenses,
      // Net profit
      netProfit, netMargin,
    }
  }, [transactions, provisionExpense, collateralRecovery])

  if (transactions.length === 0) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-3 rounded-xl bg-game-surface border border-game-border"
    >
      <div className="flex items-center gap-2 mb-3">
        <FileText className="w-3.5 h-3.5 text-muted-foreground" />
        <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold">
          DRE - {periodLabel}
        </p>
      </div>

      <div className="space-y-0.5 text-[11px]">
        {/* ===== RECEITA DE INTERMEDIACAO ===== */}
        <div className="flex items-center justify-between py-1 border-b-2 border-game-border">
          <span className="font-bold text-emerald-400 uppercase text-[9px] tracking-wider">
            Receita de Intermediacao
          </span>
          <span className="font-black text-emerald-400 tabular-nums">
            {formatMoney(data.totalRevenue)}
          </span>
        </div>

        {/* Operational Revenue */}
        {data.totalOpRev > 0 && (
          <>
            <div className="flex items-center justify-between py-0.5 pl-1 mt-1">
              <span className="text-[9px] font-bold text-emerald-400/70 uppercase tracking-wide">
                Receita Operacional
              </span>
              <span className="text-[10px] font-bold text-emerald-400/70 tabular-nums">
                {formatMoney(data.totalOpRev)}
              </span>
            </div>
            {data.opRevItems.map((item) => (
              <div key={item.name} className="flex items-center justify-between py-0.5 pl-3">
                <span className="text-muted-foreground">{item.name}</span>
                <span className="text-secondary-foreground tabular-nums font-semibold">
                  {formatMoney(item.value)}
                </span>
              </div>
            ))}
          </>
        )}

        {/* Financial Revenue */}
        {data.totalFinRev > 0 && (
          <>
            <div className="flex items-center justify-between py-0.5 pl-1 mt-1">
              <span className="text-[9px] font-bold text-sky-400/70 uppercase tracking-wide">
                Receita Financeira
              </span>
              <span className="text-[10px] font-bold text-sky-400/70 tabular-nums">
                {formatMoney(data.totalFinRev)}
              </span>
            </div>
            {data.finRevItems.map((item) => (
              <div key={item.name} className="flex items-center justify-between py-0.5 pl-3">
                <span className="text-muted-foreground">{item.name}</span>
                <span className="text-secondary-foreground tabular-nums font-semibold">
                  {formatMoney(item.value)}
                </span>
              </div>
            ))}
          </>
        )}

        {/* Other Revenue */}
        {data.totalOtherRev > 0 && data.otherRevItems.map((item) => (
          <div key={item.name} className="flex items-center justify-between py-0.5 pl-3">
            <span className="text-muted-foreground">{item.name}</span>
            <span className="text-secondary-foreground tabular-nums font-semibold">
              {formatMoney(item.value)}
            </span>
          </div>
        ))}

        {/* ===== DESPESAS DE INTERMEDIACAO ===== */}
        <div className="flex items-center justify-between py-1 border-b border-game-border mt-3">
          <span className="font-bold text-red-400 uppercase text-[9px] tracking-wider">
            (-) Despesas de Intermediacao
          </span>
          <span className="font-black text-red-400 tabular-nums">
            {formatMoney(data.totalIntermediationExp)}
          </span>
        </div>

        {/* Defaults */}
        {data.totalDefaults > 0 && (
          <>
            <div className="flex items-center justify-between py-0.5 pl-1 mt-1">
              <span className="text-[9px] font-bold text-red-400/70 uppercase tracking-wide">
                Perdas com Inadimplencia
              </span>
              <span className="text-[10px] font-bold text-red-400/70 tabular-nums">
                {formatMoney(data.totalDefaults)}
              </span>
            </div>
            {data.defaultLoanItems.map((item) => (
              <div key={item.name} className="flex items-center justify-between py-0.5 pl-3">
                <span className="text-muted-foreground">{item.name}</span>
                <span className="text-secondary-foreground tabular-nums font-semibold">
                  {formatMoney(item.value)}
                </span>
              </div>
            ))}
            {data.defaultCardItems.map((item) => (
              <div key={item.name} className="flex items-center justify-between py-0.5 pl-3">
                <span className="text-muted-foreground">{item.name}</span>
                <span className="text-secondary-foreground tabular-nums font-semibold">
                  {formatMoney(item.value)}
                </span>
              </div>
            ))}
          </>
        )}

        {/* Provision Expense (PCLD) */}
        {data.provisionExpense > 0 && (
          <div className="flex items-center justify-between py-0.5 pl-1 mt-1">
            <span className="text-[9px] font-bold text-rose-400/70 uppercase tracking-wide">
              Despesa de Provisao (PCLD)
            </span>
            <span className="text-[10px] font-bold text-rose-400/70 tabular-nums">
              {formatMoney(data.provisionExpense)}
            </span>
          </div>
        )}

        {/* Collateral Recovery */}
        {data.collateralRecovery > 0 && (
          <div className="flex items-center justify-between py-0.5 pl-1 mt-1">
            <span className="text-[9px] font-bold text-emerald-400/70 uppercase tracking-wide">
              (+) Recuperacao de Colateral
            </span>
            <span className="text-[10px] font-bold text-emerald-400/70 tabular-nums">
              {formatMoney(data.collateralRecovery)}
            </span>
          </div>
        )}

        {/* ===== RESULTADO BRUTO ===== */}
        <div className="flex items-center justify-between py-1.5 mt-3 border-t-2 border-game-border">
          <span className="font-bold text-secondary-foreground text-[10px]">
            = Resultado Bruto Intermediacao
          </span>
          <div className="text-right">
            <span
              className={`font-black tabular-nums ${
                data.grossResult >= 0 ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {formatMoney(data.grossResult)}
            </span>
            <span className="text-[9px] text-muted-foreground ml-1.5">
              ({data.grossMargin.toFixed(1)}%)
            </span>
          </div>
        </div>

        {/* ===== DESPESAS OPERACIONAIS ===== */}
        {data.operatingExpenses > 0 && (
          <>
            <div className="flex items-center justify-between py-1 border-b border-game-border mt-3">
              <span className="font-bold text-red-400 uppercase text-[9px] tracking-wider">
                (-) Despesas Operacionais
              </span>
              <span className="font-black text-red-400 tabular-nums">
                {formatMoney(data.operatingExpenses)}
              </span>
            </div>

            {/* Personnel */}
            {data.totalPersonnel > 0 && (
              <>
                <div className="flex items-center justify-between py-0.5 pl-1 mt-1">
                  <span className="text-[9px] font-bold text-red-400/70 uppercase tracking-wide">
                    Pessoal
                  </span>
                  <span className="text-[10px] font-bold text-red-400/70 tabular-nums">
                    {formatMoney(data.totalPersonnel)}
                  </span>
                </div>
                {data.personnelItems.map((item) => (
                  <div key={item.name} className="flex items-center justify-between py-0.5 pl-3">
                    <span className="text-muted-foreground">{item.name}</span>
                    <span className="text-secondary-foreground tabular-nums font-semibold">
                      {formatMoney(item.value)}
                    </span>
                  </div>
                ))}
              </>
            )}

            {/* Operational */}
            {data.totalOpExp > 0 && (
              <>
                <div className="flex items-center justify-between py-0.5 pl-1 mt-1">
                  <span className="text-[9px] font-bold text-red-400/70 uppercase tracking-wide">
                    Operacional
                  </span>
                  <span className="text-[10px] font-bold text-red-400/70 tabular-nums">
                    {formatMoney(data.totalOpExp)}
                  </span>
                </div>
                {data.opExpItems.map((item) => (
                  <div key={item.name} className="flex items-center justify-between py-0.5 pl-3">
                    <span className="text-muted-foreground">{item.name}</span>
                    <span className="text-secondary-foreground tabular-nums font-semibold">
                      {formatMoney(item.value)}
                    </span>
                  </div>
                ))}
              </>
            )}

            {/* Other Expenses */}
            {data.totalOtherExp > 0 && data.otherExpItems.map((item) => (
              <div key={item.name} className="flex items-center justify-between py-0.5 pl-3">
                <span className="text-muted-foreground">{item.name}</span>
                <span className="text-secondary-foreground tabular-nums font-semibold">
                  {formatMoney(item.value)}
                </span>
              </div>
            ))}
          </>
        )}

        {/* ===== RESULTADO LIQUIDO ===== */}
        <div className="flex items-center justify-between py-1.5 mt-3 border-t-2 border-game-border">
          <span className="font-bold text-secondary-foreground text-[10px]">
            = Resultado Liquido
          </span>
          <div className="text-right">
            <span
              className={`font-black tabular-nums ${
                data.netProfit >= 0 ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {formatMoney(data.netProfit)}
            </span>
            <span className="text-[9px] text-muted-foreground ml-1.5">
              ({data.netMargin.toFixed(1)}%)
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
