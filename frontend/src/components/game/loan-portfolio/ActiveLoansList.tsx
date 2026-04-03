'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, TrendingUp } from 'lucide-react'

import type { LoanDetailRead } from '@/lib/types'

import { formatDay, formatMoney, formatMoneyCompact, getLoanStatusConfig } from './formatters'
import { PaymentTimeline } from './PaymentTimeline'

export function ActiveLoansList({
  loans,
  expandedLoanId,
  onToggleExpand,
}: {
  loans: LoanDetailRead[]
  expandedLoanId: number | null
  onToggleExpand: (id: number) => void
}) {
  if (loans.length === 0) return null

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 px-1">
        <TrendingUp className="h-3 w-3 text-muted-foreground" />
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
          Emprestimos Ativos ({loans.length})
        </span>
      </div>

      {loans.map((loan, index) => {
        const status = getLoanStatusConfig(loan.status)
        const progressPct = loan.term_months > 0 ? Math.min(100, (loan.payments_made / loan.term_months) * 100) : 0
        const expanded = expandedLoanId === loan.id

        return (
          <motion.div
            key={loan.id}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.03 }}
            className="cursor-pointer rounded-xl border border-game-border bg-game-surface p-3 transition-colors hover:bg-game-surface-hover"
            onClick={() => onToggleExpand(loan.id)}
          >
            <div className="mb-1.5 flex items-center justify-between">
              <p className="mr-2 flex-1 truncate text-xs font-bold text-foreground">{loan.client_name}</p>
              <span className={`mr-1.5 rounded-full border px-1.5 py-0.5 text-[8px] font-bold uppercase ${status.bg} ${status.text} ${status.border}`}>
                {status.label}
              </span>
              <motion.div animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </motion.div>
            </div>

            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground">{loan.product_name}</span>
              <span className="text-[11px] font-bold tabular-nums text-secondary-foreground">
                {formatMoneyCompact(loan.amount)}
              </span>
            </div>

            <div className="mb-1.5 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-game-track">
                <motion.div
                  className="h-full rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                  style={{
                    background:
                      loan.status === 'active'
                        ? 'linear-gradient(90deg, #10b981, #34d399)'
                        : loan.status === 'overdue'
                          ? 'linear-gradient(90deg, #f59e0b, #fbbf24)'
                          : loan.status === 'defaulted'
                            ? 'linear-gradient(90deg, #ef4444, #f87171)'
                            : 'linear-gradient(90deg, #71717a, #a1a1aa)',
                  }}
                />
              </div>
              <span className="min-w-[3rem] text-right text-[9px] font-mono font-bold tabular-nums text-muted-foreground">
                {loan.payments_made}/{loan.term_months}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground">
                Parcela: <span className="font-semibold text-muted-foreground">{formatMoney(loan.monthly_payment)}</span>
              </span>
              {loan.remaining_balance != null && (
                <span className="text-[10px] text-muted-foreground">
                  Saldo: <span className="font-semibold text-muted-foreground">{formatMoneyCompact(loan.remaining_balance)}</span>
                </span>
              )}
            </div>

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
                      <Metric label="Taxa de juros" value={`${(loan.interest_rate / 12).toFixed(2)}% a.m.`} />
                      <Metric label="Valor total" value={formatMoney(loan.amount)} />
                      <Metric label="Parcela mensal" value={formatMoney(loan.monthly_payment)} />
                      <Metric label="Saldo restante" value={formatMoney(loan.remaining_balance ?? 0)} />
                      <Metric label="Parcelas pagas" value={`${loan.payments_made}/${loan.term_months}`} />
                      <Metric label="Parcelas perdidas" value={String(loan.missed_payments)} tone={loan.missed_payments > 0 ? 'text-red-400' : undefined} />
                      <Metric label="Aprovacao" value={formatDay(loan.approved_at)} />
                      <Metric
                        label="Ultima renegociacao"
                        value={loan.last_renegotiation ? `Dia ${loan.last_renegotiation.created_day}` : 'Nenhuma'}
                        tone={loan.last_renegotiation ? 'text-cyan-300' : undefined}
                      />
                    </div>

                    {loan.payments.length > 0 && <PaymentTimeline payments={loan.payments} />}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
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
