"use client"

import { useMemo } from "react"
import { motion } from "framer-motion"
import { Wallet, PiggyBank, DollarSign } from "lucide-react"
import type { AccountSummary } from "@/lib/types"

function formatMoney(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

function formatMoneyCompact(v: number): string {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(0)}`
}

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  checking: "Conta Corrente",
  savings: "Poupanca",
}

const ACCOUNT_TYPE_ICONS: Record<string, typeof Wallet> = {
  checking: Wallet,
  savings: PiggyBank,
}

interface AccountsTabProps {
  accounts: AccountSummary[]
}

export function AccountsTab({ accounts }: AccountsTabProps) {
  const stats = useMemo(() => {
    const total = accounts.length
    const totalBalance = accounts.reduce((s, a) => s + a.balance, 0)
    const checking = accounts.filter((a) => a.account_type === "checking")
    const savings = accounts.filter((a) => a.account_type === "savings")
    return {
      total,
      totalBalance,
      checkingCount: checking.length,
      savingsCount: savings.length,
      checkingBalance: checking.reduce((s, a) => s + a.balance, 0),
      savingsBalance: savings.reduce((s, a) => s + a.balance, 0),
    }
  }, [accounts])

  return (
    <div className="space-y-3">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        {([
          { label: "Total Contas", value: String(stats.total), Icon: Wallet, color: "text-sky-400" },
          { label: "Saldo Total", value: formatMoneyCompact(stats.totalBalance), Icon: DollarSign, color: "text-emerald-400" },
          { label: "Poupancas", value: String(stats.savingsCount), Icon: PiggyBank, color: "text-amber-400" },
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
              <span className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold">
                {label}
              </span>
            </div>
            <p className={`text-[13px] font-black font-mono tabular-nums ${color}`}>
              {value}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Account list */}
      <div className="space-y-2 overflow-y-auto max-h-[calc(100vh-24rem)] scroll-smooth">
        {accounts.length === 0 ? (
          <p className="text-center text-[11px] text-muted-foreground/60 py-8">
            Nenhuma conta encontrada
          </p>
        ) : (
          accounts.map((account, i) => {
            const Icon = ACCOUNT_TYPE_ICONS[account.account_type] ?? Wallet
            const typeLabel = ACCOUNT_TYPE_LABELS[account.account_type] ?? account.account_type
            return (
              <motion.div
                key={account.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03, duration: 0.25 }}
                className="p-3 rounded-xl bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors"
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-sky-500/10 border border-sky-500/15 flex items-center justify-center">
                      <Icon className="w-3 h-3 text-sky-400" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">{account.client_name}</p>
                      <p className="text-[9px] text-muted-foreground">{typeLabel}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-black tabular-nums ${account.balance > 0 ? "text-emerald-400" : "text-muted-foreground"}`}>
                      {formatMoney(account.balance)}
                    </p>
                    {account.account_number && (
                      <p className="text-[8px] text-muted-foreground/60 font-mono">{account.account_number}</p>
                    )}
                  </div>
                </div>
              </motion.div>
            )
          })
        )}
      </div>
    </div>
  )
}
