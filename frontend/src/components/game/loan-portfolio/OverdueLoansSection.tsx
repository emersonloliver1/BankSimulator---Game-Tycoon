'use client'

import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, ChevronDown, Handshake, Loader2, Phone, ShieldCheck, Trash2 } from 'lucide-react'

import type { LoanDetailRead } from '@/lib/types'

import { formatMoney } from './formatters'
import { PaymentTimeline } from './PaymentTimeline'

export interface ActionResult {
  itemId: number
  targetType: 'loan' | 'card'
  success: boolean
  message: string
}

export function OverdueLoansSection({
  loans,
  collectionActive,
  actionLoading,
  actionResults,
  expandedLoanId,
  onToggleExpand,
  onCharge,
  onWriteoff,
  onOpenRenegotiation,
}: {
  loans: LoanDetailRead[]
  collectionActive: boolean
  actionLoading: number | null
  actionResults: ActionResult[]
  expandedLoanId: number | null
  onToggleExpand: (id: number) => void
  onCharge: (loanId: number) => void
  onWriteoff: (loanId: number) => void
  onOpenRenegotiation: (loan: LoanDetailRead) => void
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2 px-1">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500" />
        </span>
        <AlertTriangle className="h-3 w-3 text-red-400" />
        <span className="text-[9px] font-bold uppercase tracking-wider text-red-400">
          Inadimplentes ({loans.length})
        </span>
      </div>

      {loans.map((loan, index) => {
        const result = actionResults.find((entry) => entry.itemId === loan.id && entry.targetType === 'loan')
        const isLoading = actionLoading === loan.id
        const expanded = expandedLoanId === loan.id
        const overdueAmount = loan.monthly_payment * loan.missed_payments

        return (
          <motion.div
            key={loan.id}
            initial={{ opacity: 0, x: -5 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.04 }}
            className="cursor-pointer rounded-xl border border-red-500/10 bg-red-500/[0.04] p-3 transition-colors hover:bg-red-500/[0.07]"
            onClick={() => onToggleExpand(loan.id)}
          >
            <div className="mb-1 flex items-center justify-between">
              <p className="mr-2 flex-1 truncate text-xs font-bold text-foreground">{loan.client_name}</p>
              <span className="mr-1.5 text-[9px] font-bold tabular-nums text-red-400">
                {loan.missed_payments} parcela{loan.missed_payments !== 1 ? 's' : ''}
              </span>
              <motion.div animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
                <ChevronDown className="h-3.5 w-3.5 text-red-400/60" />
              </motion.div>
            </div>

            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] text-muted-foreground">{loan.product_name}</span>
              <span className="text-[11px] font-bold tabular-nums text-red-300">{formatMoney(overdueAmount)}</span>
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
                  <div className="mt-1 space-y-3 border-t border-red-500/10 pt-3">
                    <div className="flex items-center justify-between rounded-lg border border-red-500/15 bg-red-500/10 px-2 py-1.5">
                      <span className="text-[9px] font-bold text-red-400/80">Total em atraso</span>
                      <span className="text-[11px] font-black tabular-nums text-red-400">{formatMoney(overdueAmount)}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                      <Metric label="Taxa de juros" value={`${(loan.interest_rate / 12).toFixed(2)}% a.m.`} />
                      <Metric label="Valor total" value={formatMoney(loan.amount)} />
                      <Metric label="Parcela mensal" value={formatMoney(loan.monthly_payment)} />
                      <Metric label="Saldo restante" value={formatMoney(loan.remaining_balance ?? 0)} />
                      <Metric label="Parcelas pagas" value={`${loan.payments_made}/${loan.term_months}`} />
                      <Metric label="Parcelas perdidas" value={String(loan.missed_payments)} tone="text-red-400" />
                      <Metric
                        label="Renegociacao"
                        value={loan.last_renegotiation ? `Dia ${loan.last_renegotiation.created_day}` : 'Elegivel'}
                        tone={loan.last_renegotiation ? 'text-cyan-300' : 'text-amber-300'}
                      />
                    </div>

                    {loan.payments.length > 0 && <PaymentTimeline payments={loan.payments} highlightMissed />}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div onClick={(event) => event.stopPropagation()}>
              {collectionActive ? (
                <div className="mt-1 flex items-center gap-1.5">
                  <ShieldCheck className="h-3 w-3 text-cyan-400" />
                  <span className="text-[9px] font-bold text-cyan-400/80">Cobranca automatica</span>
                </div>
              ) : (
                <div className="mt-1 flex items-center gap-1.5">
                  {isLoading ? (
                    <div className="flex w-full items-center justify-center gap-2 py-1">
                      <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                      <span className="text-[9px] text-muted-foreground">Processando...</span>
                    </div>
                  ) : (
                    <>
                      <ActionButton color="amber" icon={<Phone className="h-3 w-3" />} label="Cobrar" onClick={() => onCharge(loan.id)} />
                      <ActionButton
                        color="cyan"
                        icon={<Handshake className="h-3 w-3" />}
                        label="Renegociar"
                        onClick={() => onOpenRenegotiation(loan)}
                      />
                      <ActionButton color="red" icon={<Trash2 className="h-3 w-3" />} label="Baixa" onClick={() => onWriteoff(loan.id)} />
                    </>
                  )}
                </div>
              )}
            </div>

            <AnimatePresence>
              {result && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <div
                    className={`mt-2 rounded-lg border px-2 py-1.5 text-[10px] font-semibold ${
                      result.success
                        ? 'border-emerald-500/15 bg-emerald-500/10 text-emerald-400'
                        : 'border-red-500/15 bg-red-500/10 text-red-400'
                    }`}
                  >
                    {result.message}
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
    <motion.button
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[9px] font-bold transition-all ${palette[color]}`}
    >
      {icon}
      <span>{label}</span>
    </motion.button>
  )
}
