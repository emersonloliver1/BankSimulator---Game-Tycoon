'use client'

import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, CreditCard, Handshake, Phone, ShieldAlert, Trash2 } from 'lucide-react'

import type { ActionResult } from './OverdueLoansSection'
import type { CreditCardSummary } from '@/lib/types'

import { formatMoney, formatMoneyCompact, getBillConfig } from './formatters'

export function CreditCardsSection({
  cards,
  expandedCardId,
  actionLoading,
  actionResults,
  onToggleExpand,
  onCharge,
  onWriteoff,
  onOpenRenegotiation,
}: {
  cards: CreditCardSummary[]
  expandedCardId: number | null
  actionLoading: number | null
  actionResults: ActionResult[]
  onToggleExpand: (id: number) => void
  onCharge: (cardId: number) => void
  onWriteoff: (cardId: number) => void
  onOpenRenegotiation: (card: CreditCardSummary) => void
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 px-1">
        <CreditCard className="h-3 w-3 text-muted-foreground" />
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Cartoes ({cards.length})</span>
      </div>

      {cards.map((card, index) => {
        const usagePct = card.credit_limit > 0 ? Math.min(100, (card.used_amount / card.credit_limit) * 100) : 0
        const bill = getBillConfig(card.bill_status)
        const expanded = expandedCardId === card.id
        const available = card.credit_limit - card.used_amount
        const result = actionResults.find((entry) => entry.itemId === card.id && entry.targetType === 'card')

        return (
          <motion.div
            key={card.id}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.03 }}
            className="cursor-pointer rounded-xl border border-game-border bg-game-surface p-3 transition-colors hover:bg-game-surface-hover"
            onClick={() => onToggleExpand(card.id)}
          >
            <div className="mb-1 flex items-center justify-between">
              <p className="mr-2 flex-1 truncate text-xs font-bold text-foreground">{card.client_name}</p>
              <span className={`mr-1.5 text-[9px] font-bold ${bill.color}`}>{bill.label}</span>
              <motion.div animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </motion.div>
            </div>

            <p className="mb-2 text-[10px] text-muted-foreground">{card.card_product}</p>

            <div className="flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-game-track">
                <motion.div
                  className="h-full rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${usagePct}%` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                  style={{
                    background:
                      usagePct > 80
                        ? 'linear-gradient(90deg, #ef4444, #f87171)'
                        : usagePct > 50
                          ? 'linear-gradient(90deg, #f59e0b, #fbbf24)'
                          : 'linear-gradient(90deg, #0ea5e9, #38bdf8)',
                  }}
                />
              </div>
              <span className="min-w-[5.5rem] text-right text-[9px] font-mono font-bold tabular-nums text-muted-foreground">
                {formatMoneyCompact(card.used_amount)}/{formatMoneyCompact(card.credit_limit)}
              </span>
            </div>

            {card.overdue_amount > 0 && (
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-[9px] text-red-400/70">Valor em atraso</span>
                <span className="text-[10px] font-bold tabular-nums text-red-400">{formatMoney(card.overdue_amount)}</span>
              </div>
            )}

            <AnimatePresence>
              {expanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25, ease: 'easeInOut' }}
                  className="overflow-hidden"
                >
                  <div className="mt-3 space-y-3 border-t border-game-border/50 pt-3">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                      <Metric label="Limite total" value={formatMoney(card.credit_limit)} />
                      <Metric label="Limite usado" value={formatMoney(card.used_amount)} />
                      <Metric label="Disponivel" value={formatMoney(available)} tone="text-emerald-400" />
                      <Metric label="Utilizacao" value={`${usagePct.toFixed(1)}%`} tone={usagePct > 80 ? 'text-red-400' : usagePct > 50 ? 'text-amber-400' : 'text-emerald-400'} />
                      <Metric label="Taxa" value={`${card.interest_rate.toFixed(1)}% a.m.`} />
                      <Metric label="Renegociacao" value={card.last_renegotiation ? `Dia ${card.last_renegotiation.created_day}` : 'Elegivel'} tone={card.last_renegotiation ? 'text-cyan-300' : 'text-amber-300'} />
                    </div>

                    {(card.renegotiation_eligible || card.overdue_amount > 0) && (
                      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                        <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-300">
                          <ShieldAlert className="h-3.5 w-3.5 text-cyan-300" />
                          Mesa de recuperacao
                        </div>
                        <div className="flex gap-2">
                          <ActionButton color="amber" icon={<Phone className="h-3 w-3" />} label="Cobrar" onClick={() => onCharge(card.id)} />
                          <ActionButton color="cyan" icon={<Handshake className="h-3 w-3" />} label="Renegociar" onClick={() => onOpenRenegotiation(card)} />
                          <ActionButton color="red" icon={<Trash2 className="h-3 w-3" />} label="Baixa" onClick={() => onWriteoff(card.id)} />
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {actionLoading === card.id ? (
              <div className="mt-2 text-[10px] text-muted-foreground">Processando...</div>
            ) : result ? (
              <div
                className={`mt-2 rounded-lg border px-2 py-1.5 text-[10px] font-semibold ${
                  result.success
                    ? 'border-emerald-500/15 bg-emerald-500/10 text-emerald-400'
                    : 'border-red-500/15 bg-red-500/10 text-red-400'
                }`}
              >
                {result.message}
              </div>
            ) : null}
          </motion.div>
        )
      })}
    </div>
  )
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div>
      <span className="text-[9px] text-muted-foreground/70">{label}</span>
      <p className={`text-[11px] font-bold ${tone ?? 'text-foreground'}`}>{value}</p>
    </div>
  )
}

function ActionButton({
  color,
  icon,
  label,
  onClick,
}: {
  color: 'amber' | 'cyan' | 'red'
  icon: ReactNode
  label: string
  onClick: () => void
}) {
  const palette = {
    amber: 'bg-amber-500/15 border-amber-500/20 text-amber-400 hover:bg-amber-500/25',
    cyan: 'bg-cyan-500/15 border-cyan-500/20 text-cyan-400 hover:bg-cyan-500/25',
    red: 'bg-red-500/15 border-red-500/20 text-red-400 hover:bg-red-500/25',
  } satisfies Record<'amber' | 'cyan' | 'red', string>

  return (
    <button
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
      className={`flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[9px] font-bold transition-all ${palette[color]}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}
