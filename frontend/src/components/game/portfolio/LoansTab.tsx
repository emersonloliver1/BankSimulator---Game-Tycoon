"use client"

import { useState, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Banknote, Clock, AlertTriangle, CheckCircle2 } from "lucide-react"
import type { LoanDetailRead } from "@/lib/types"
import { LoanCard } from "./LoanCard"

/* ── helpers ─────────────────────────────────────────────────── */

function formatMoneyCompact(v: number): string {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(0)}`
}

/* ── filter config ───────────────────────────────────────────── */

const FILTERS = [
  { key: null,       label: "Todos" },
  { key: "active",   label: "Em Dia" },
  { key: "overdue",  label: "Atrasado" },
  { key: "paid_off", label: "Quitado" },
] as const

/* ── props ───────────────────────────────────────────────────── */

interface LoansTabProps {
  loans: LoanDetailRead[]
  productType: string
  collectionActive: boolean
  onCollect: (loanId: number, action: string) => void
  collecting: boolean
  actionResults: Map<number, { success: boolean; message: string }>
  emptyLabel?: string
}

/* ── component ───────────────────────────────────────────────── */

export function LoansTab({
  loans,
  productType,
  collectionActive,
  onCollect,
  collecting,
  actionResults,
  emptyLabel,
}: LoansTabProps) {
  const [statusFilter, setStatusFilter] = useState<string | null>(null)

  /* filter by product type */
  const typed = useMemo(
    () => loans.filter((l) => l.product_type === productType),
    [loans, productType],
  )

  /* stats */
  const stats = useMemo(() => {
    const total = typed.length
    const outstanding = typed.reduce((s, l) => s + (l.remaining_balance ?? 0), 0)
    const overdue = typed.filter((l) => l.status === "overdue").length
    const profit = typed.reduce(
      (s, l) => s + (l.payments_made * l.monthly_payment - l.amount),
      0,
    )
    return { total, outstanding, overdue, profit }
  }, [typed])

  /* filter by status */
  const filtered = useMemo(
    () => (statusFilter ? typed.filter((l) => l.status === statusFilter) : typed),
    [typed, statusFilter],
  )

  return (
    <div className="space-y-3">
      {/* 1. Stats rapidos */}
      <div className="grid grid-cols-4 gap-2">
        {([
          { label: "Total", value: String(stats.total), Icon: Banknote, color: "text-sky-400" },
          { label: "Saldo Pendente", value: formatMoneyCompact(stats.outstanding), Icon: Clock, color: "text-amber-400" },
          { label: "Em Atraso", value: String(stats.overdue), Icon: AlertTriangle, color: "text-red-400" },
          { label: "Lucro Total", value: formatMoneyCompact(stats.profit), Icon: CheckCircle2, color: stats.profit >= 0 ? "text-emerald-400" : "text-red-400" },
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

      {/* 2. Filtros de status */}
      <div className="flex items-center gap-1.5">
        {FILTERS.map(({ key, label }) => {
          const active = statusFilter === key
          return (
            <button
              key={label}
              onClick={() => setStatusFilter(key)}
              className={`rounded-lg px-3 py-1 text-[10px] font-bold border transition-all ${
                active
                  ? "bg-primary/20 border-primary/30 text-primary"
                  : "bg-game-surface/50 border-game-border/50 text-muted-foreground hover:bg-game-surface hover:border-game-border"
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>

      {/* 3. Lista de emprestimos */}
      <div className="space-y-2 overflow-y-auto max-h-[calc(100vh-24rem)] scroll-smooth">
        <AnimatePresence mode="popLayout">
          {filtered.length === 0 ? (
            <motion.p
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center text-[11px] text-muted-foreground/60 py-8"
            >
              {emptyLabel || "Nenhum contrato encontrado"}
            </motion.p>
          ) : (
            filtered.map((loan, i) => (
              <motion.div
                key={loan.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ delay: i * 0.03, duration: 0.25 }}
              >
                <LoanCard
                  loan={loan}
                  onCollect={
                    !collectionActive && loan.status === "overdue"
                      ? onCollect
                      : undefined
                  }
                  collecting={
                    !collectionActive && loan.status === "overdue"
                      ? collecting
                      : undefined
                  }
                  actionResult={actionResults.get(loan.id) ?? null}
                />
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
