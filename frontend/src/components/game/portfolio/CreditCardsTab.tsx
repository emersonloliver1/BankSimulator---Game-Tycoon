"use client"

import { useState, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { CreditCard, Wallet, Percent, ShieldAlert } from "lucide-react"
import type { CreditCardSummary } from "@/lib/types"
import { CreditCardCard } from "./CreditCardCard"

/* ── helpers ─────────────────────────────────────────────────── */

function formatMoneyCompact(v: number): string {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(0)}`
}

/* ── filter config ───────────────────────────────────────────── */

const FILTERS = [
  { key: null,       label: "Todos" },
  { key: "current",  label: "Em Dia" },
  { key: "overdue",  label: "Atrasado" },
  { key: "blocked",  label: "Bloqueado" },
] as const

/* ── props ───────────────────────────────────────────────────── */

interface CreditCardsTabProps {
  cards: CreditCardSummary[]
}

/* ── component ───────────────────────────────────────────────── */

export function CreditCardsTab({ cards }: CreditCardsTabProps) {
  const [statusFilter, setStatusFilter] = useState<string | null>(null)

  /* stats */
  const stats = useMemo(() => {
    const total = cards.length
    const totalLimit = cards.reduce((s, c) => s + c.credit_limit, 0)
    const totalUsed = cards.reduce((s, c) => s + c.used_amount, 0)
    const avgUsage = totalLimit > 0 ? (totalUsed / totalLimit) * 100 : 0
    const blocked = cards.filter((c) => c.card_status === "blocked").length
    return { total, totalLimit, avgUsage, blocked }
  }, [cards])

  /* filter by status */
  const filtered = useMemo(() => {
    if (!statusFilter) return cards
    if (statusFilter === "overdue") return cards.filter((c) => c.card_status === "overdue" || c.card_status === "defaulted")
    if (statusFilter === "blocked") return cards.filter((c) => c.card_status === "blocked")
    return cards.filter((c) => c.card_status === "active")
  }, [cards, statusFilter])

  return (
    <div className="space-y-3">
      {/* 1. Stats rapidos */}
      <div className="grid grid-cols-4 gap-2">
        {([
          { label: "Total Cartoes", value: String(stats.total), Icon: CreditCard, color: "text-sky-400" },
          { label: "Limite Total", value: formatMoneyCompact(stats.totalLimit), Icon: Wallet, color: "text-emerald-400" },
          { label: "Uso Medio", value: `${stats.avgUsage.toFixed(1)}%`, Icon: Percent, color: stats.avgUsage > 80 ? "text-red-400" : stats.avgUsage > 50 ? "text-amber-400" : "text-emerald-400" },
          { label: "Bloqueados", value: String(stats.blocked), Icon: ShieldAlert, color: stats.blocked > 0 ? "text-orange-400" : "text-muted-foreground" },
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

      {/* 2. Filtros */}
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

      {/* 3. Lista de cartoes */}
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
              Nenhum cartao encontrado
            </motion.p>
          ) : (
            filtered.map((card, i) => (
              <motion.div
                key={card.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ delay: i * 0.03, duration: 0.25 }}
              >
                <CreditCardCard card={card} />
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
