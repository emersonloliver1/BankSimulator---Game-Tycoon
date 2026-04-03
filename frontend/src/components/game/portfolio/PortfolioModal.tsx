"use client"

import { useEffect, useState, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  BarChart3, Banknote, CreditCard, Landmark, Settings, X, Loader2, Wallet, RefreshCw,
  Shield, TrendingUp,
} from "lucide-react"
import { api } from "@/lib/api"
import { useGameStore } from "@/lib/store"
import type {
  LoanDetailRead,
  PortfolioLoansSummary,
  CreditCardSummary,
  AccountSummary,
  ProfitSnapshot,
  BankPolicy,
  PensionFundInfo,
} from "@/lib/types"
import { OverviewTab } from "./OverviewTab"
import { LoansTab } from "./LoansTab"
import { CreditCardsTab } from "./CreditCardsTab"
import { AccountsTab } from "./AccountsTab"
import { InsuranceTab } from "./InsuranceTab"
import { CDBTab } from "./CDBTab"
import { PensionTab } from "./PensionTab"
import { LateFeesConfig } from "./LateFeesConfig"

/* ── types ───────────────────────────────────────────────── */

interface PortfolioModalProps {
  sessionId: number
}

type TabKey = "overview" | "accounts" | "personal" | "payroll" | "mortgage" | "working_capital" | "cards" | "insurance" | "cdb" | "pension"

const TABS: { key: TabKey; label: string; icon: typeof BarChart3 }[] = [
  { key: "overview", label: "Visao Geral",  icon: BarChart3 },
  { key: "accounts", label: "Contas",       icon: Wallet },
  { key: "personal", label: "Emprestimos",  icon: Banknote },
  { key: "payroll",  label: "Consignado",   icon: Landmark },
  { key: "mortgage", label: "Financiamento", icon: Landmark },
  { key: "working_capital", label: "Capital de Giro", icon: Banknote },
  { key: "cards",    label: "Cartoes",       icon: CreditCard },
  { key: "insurance", label: "Seguros",     icon: Shield },
  { key: "cdb",      label: "CDB",          icon: TrendingUp },
  { key: "pension",  label: "Previdencia",  icon: TrendingUp },
]

/* ── component ───────────────────────────────────────────── */

export function PortfolioModal({ sessionId }: PortfolioModalProps) {
  const portfolioVersion = useGameStore((s) => s.portfolioVersion)
  const [activeTab, setActiveTab] = useState<TabKey>("overview")
  const [showFeeConfig, setShowFeeConfig] = useState(false)

  // Data
  const [summary, setSummary] = useState<PortfolioLoansSummary | null>(null)
  const [loans, setLoans] = useState<LoanDetailRead[]>([])
  const [cards, setCards] = useState<CreditCardSummary[]>([])
  const [accounts, setAccounts] = useState<AccountSummary[]>([])
  const [pensions, setPensions] = useState<PensionFundInfo[]>([])
  const [profitHistory, setProfitHistory] = useState<ProfitSnapshot[]>([])
  const [policy, setPolicy] = useState<BankPolicy | null>(null)
  const [loading, setLoading] = useState(true)

  // Collection state
  const [collecting, setCollecting] = useState(false)
  const [actionResults, setActionResults] = useState<Map<number, { success: boolean; message: string }>>(new Map())

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const [summaryRes, loansRes, cardsRes, accountsRes, pensionsRes, historyRes, policyRes] = await Promise.all([
        api.getLoanPortfolio(sessionId),
        api.getLoanPortfolioLoans(sessionId),
        api.getLoanPortfolioCards(sessionId),
        api.getPortfolioAccounts(sessionId),
        api.getPensions(sessionId),
        api.getProfitHistory(sessionId, 30),
        api.getPolicy(sessionId),
      ])
      setSummary(summaryRes)
      setLoans(loansRes.loans)
      setCards(cardsRes.cards)
      setAccounts(accountsRes.accounts)
      setPensions(pensionsRes.pensions)
      setProfitHistory(historyRes.snapshots)
      setPolicy(policyRes)
    } catch {
      /* silent */
    } finally {
      setLoading(false)
    }
  }, [sessionId])

  // Refresh when portfolioVersion changes (triggered by refreshPortfolio in store)
  useEffect(() => { loadData() }, [loadData, portfolioVersion])

  // Also poll every 10s as fallback to catch any missed updates
  useEffect(() => {
    const interval = setInterval(() => { loadData() }, 10_000)
    return () => clearInterval(interval)
  }, [loadData])

  const handleCollect = useCallback(async (loanId: number, action: string) => {
    setCollecting(true)
    try {
      const result = await api.collectLoan(sessionId, loanId, action)
      setActionResults((prev) => {
        const next = new Map(prev)
        next.set(loanId, { success: result.success, message: result.message })
        return next
      })
      // Refresh data after collection
      setTimeout(() => loadData(), 800)
    } catch {
      setActionResults((prev) => {
        const next = new Map(prev)
        next.set(loanId, { success: false, message: "Erro ao processar acao" })
        return next
      })
    } finally {
      setCollecting(false)
    }
  }, [sessionId, loadData])

  if (loading && !summary) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
        <span className="ml-2 text-xs text-muted-foreground font-mono">Carregando carteira...</span>
      </div>
    )
  }

  if (!summary) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="text-xs text-muted-foreground font-mono">Erro ao carregar carteira</span>
      </div>
    )
  }

  return (
    <div className="space-y-3 relative">
      {/* ── Header with tabs ─────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1 bg-game-surface rounded-lg p-0.5 border border-game-border">
          {TABS.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.key
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`
                  relative flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[10px] font-bold
                  transition-all duration-200
                  ${isActive
                    ? "text-emerald-400"
                    : "text-muted-foreground hover:text-foreground"
                  }
                `}
              >
                {isActive && (
                  <motion.div
                    layoutId="portfolio-tab-bg"
                    className="absolute inset-0 bg-emerald-500/10 border border-emerald-500/20 rounded-md"
                    transition={{ type: "spring", bounce: 0.15, duration: 0.4 }}
                  />
                )}
                <Icon className="w-3 h-3 relative z-10" />
                <span className="relative z-10 hidden sm:inline">{tab.label}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => loadData()}
            disabled={loading}
            className="flex items-center gap-1 px-2 py-1.5 rounded-md text-[9px] font-bold text-muted-foreground hover:text-foreground bg-game-surface border border-game-border hover:border-emerald-500/30 transition-all disabled:opacity-40"
            title="Atualizar dados"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowFeeConfig(true)}
            className="flex items-center gap-1 px-2 py-1.5 rounded-md text-[9px] font-bold text-muted-foreground hover:text-foreground bg-game-surface border border-game-border hover:border-emerald-500/30 transition-all"
          >
            <Settings className="w-3 h-3" />
            <span className="hidden sm:inline">Juros Mora</span>
          </button>
        </div>
      </div>

      {/* ── Tab content ──────────────────────────────── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
        >
          {activeTab === "overview" && (
            <OverviewTab
              summary={summary}
              profitHistory={profitHistory}
              loans={loans}
              pensions={pensions}
              loading={loading}
            />
          )}

          {activeTab === "accounts" && (
            <AccountsTab accounts={accounts} />
          )}

          {activeTab === "personal" && (
            <LoansTab
              loans={loans}
              productType="personal_loan"
              collectionActive={summary.collection_dept_active}
              onCollect={handleCollect}
              collecting={collecting}
              actionResults={actionResults}
              emptyLabel="Nenhum emprestimo pessoal encontrado"
            />
          )}

          {activeTab === "payroll" && (
            <LoansTab
              loans={loans}
              productType="payroll_loan"
              collectionActive={summary.collection_dept_active}
              onCollect={handleCollect}
              collecting={collecting}
              actionResults={actionResults}
              emptyLabel="Nenhum consignado encontrado"
            />
          )}

          {activeTab === "mortgage" && (
            <LoansTab
              loans={loans}
              productType="mortgage"
              collectionActive={summary.collection_dept_active}
              onCollect={handleCollect}
              collecting={collecting}
              actionResults={actionResults}
              emptyLabel="Nenhum financiamento encontrado"
            />
          )}

          {activeTab === "working_capital" && (
            <LoansTab
              loans={loans}
              productType="working_capital"
              collectionActive={summary.collection_dept_active}
              onCollect={handleCollect}
              collecting={collecting}
              actionResults={actionResults}
              emptyLabel="Nenhum capital de giro encontrado"
            />
          )}

          {activeTab === "cards" && (
            <CreditCardsTab cards={cards} />
          )}

          {activeTab === "insurance" && (
            <InsuranceTab sessionId={sessionId} />
          )}

          {activeTab === "cdb" && (
            <CDBTab sessionId={sessionId} />
          )}

          {activeTab === "pension" && (
            <PensionTab pensions={pensions} />
          )}
        </motion.div>
      </AnimatePresence>

      {/* ── Late Fees Config overlay ─────────────────── */}
      <AnimatePresence>
        {showFeeConfig && policy && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-start justify-center pt-8 bg-black/40 backdrop-blur-sm rounded-xl"
          >
            <LateFeesConfig
              sessionId={sessionId}
              initialPolicy={{
                late_fee_rate: policy.late_fee_rate,
                late_penalty_pct: policy.late_penalty_pct,
                card_late_fee_rate: policy.card_late_fee_rate,
              }}
              onSaved={() => {
                setShowFeeConfig(false)
                loadData()
              }}
              onClose={() => setShowFeeConfig(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
