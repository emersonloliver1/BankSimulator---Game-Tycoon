"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronDown, Check, X, Phone, Handshake, Trash2, Loader2 } from "lucide-react"
import type { LoanDetailRead, LoanPaymentRead } from "@/lib/types"

/* ── helpers ─────────────────────────────────────────────────── */

function formatMoney(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}
function formatMoneyCompact(v: number): string {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(0)}`
}
function formatDay(dateStr: string): string {
  try { const d = new Date(dateStr); return `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}` } catch { return dateStr }
}

/* ── configs ─────────────────────────────────────────────────── */

type LoanStatusKey = "active" | "overdue" | "defaulted" | "paid_off"
const STATUS_CFG: Record<LoanStatusKey, { label: string; bg: string; text: string; border: string }> = {
  active:    { label: "Em Dia",       bg: "bg-emerald-500/15",        text: "text-emerald-400",        border: "border-emerald-500/20" },
  overdue:   { label: "Atrasado",     bg: "bg-amber-500/15",          text: "text-amber-400",          border: "border-amber-500/20" },
  defaulted: { label: "Inadimplente", bg: "bg-red-500/15",            text: "text-red-400",            border: "border-red-500/20" },
  paid_off:  { label: "Quitado",      bg: "bg-muted-foreground/15",   text: "text-muted-foreground",   border: "border-muted-foreground/20" },
}
const getSC = (s: string) => STATUS_CFG[s as LoanStatusKey] ?? STATUS_CFG.active

const PAY_CFG: Record<string, { bg: string; border: string; text: string }> = {
  paid:      { bg: "bg-emerald-500/20", border: "border-emerald-500/30",            text: "text-emerald-400" },
  missed:    { bg: "bg-red-500/20",     border: "border-red-500/30",                text: "text-red-400" },
  late_paid: { bg: "bg-cyan-500/20",    border: "border-cyan-500/30",               text: "text-cyan-400" },
  pending:   { bg: "bg-zinc-500/10",    border: "border-zinc-500/20 border-dashed", text: "text-zinc-500" },
}
const getPC = (s: string) => PAY_CFG[s] ?? PAY_CFG.pending

const GRAD: Record<string, string> = {
  active:    "linear-gradient(90deg,#10b981,#34d399)", overdue:   "linear-gradient(90deg,#f59e0b,#fbbf24)",
  defaulted: "linear-gradient(90deg,#ef4444,#f87171)", paid_off:  "linear-gradient(90deg,#71717a,#a1a1aa)",
}

const ACTION_STYLES: Record<string, string> = {
  amber: "bg-amber-500/15 border-amber-500/20 text-amber-400 hover:bg-amber-500/25",
  cyan:  "bg-cyan-500/15 border-cyan-500/20 text-cyan-400 hover:bg-cyan-500/25",
  red:   "bg-red-500/15 border-red-500/20 text-red-400 hover:bg-red-500/25",
}

/* ── props ───────────────────────────────────────────────────── */

interface LoanCardProps {
  loan: LoanDetailRead
  onCollect?: (loanId: number, action: string) => void
  collecting?: boolean
  actionResult?: { success: boolean; message: string } | null
}

/* ── component ───────────────────────────────────────────────── */

export function LoanCard({ loan, onCollect, collecting, actionResult }: LoanCardProps) {
  const [expanded, setExpanded] = useState(false)
  const sc = getSC(loan.status)
  const pct = loan.term_months > 0 ? Math.min(100, (loan.payments_made / loan.term_months) * 100) : 0
  const realProfit = (loan.payments_made * loan.monthly_payment) - (loan.amount - (loan.remaining_balance ?? 0))
  const lateInterest = (loan.payments ?? []).reduce(
    (sum: number, p: LoanPaymentRead) => sum + (p.late_interest_accrued ?? 0), 0,
  )

  return (
    <motion.div layout className="p-3 rounded-xl bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors cursor-pointer" onClick={() => setExpanded(v => !v)}>
      {/* Row 1 — name + badge + chevron */}
      <div className="flex items-center justify-between mb-1.5">
        <p className="text-xs font-bold text-foreground truncate flex-1 mr-2">{loan.client_name}</p>
        <span className={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded-full ${sc.bg} ${sc.text} border ${sc.border} mr-1.5`}>{sc.label}</span>
        <motion.div animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
        </motion.div>
      </div>
      {/* Row 2 — product + amount */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] text-muted-foreground">{loan.product_name}</span>
        <span className="text-[11px] font-bold text-secondary-foreground tabular-nums">{formatMoneyCompact(loan.amount)}</span>
      </div>
      {/* Row 3 — progress bar */}
      <div className="flex items-center gap-2 mb-1.5">
        <div className="flex-1 h-1.5 rounded-full bg-game-track overflow-hidden">
          <motion.div className="h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease: "easeOut" }} style={{ background: GRAD[loan.status] ?? GRAD.active }} />
        </div>
        <span className="text-[9px] font-mono font-bold tabular-nums text-muted-foreground min-w-[3rem] text-right">{loan.payments_made}/{loan.term_months}</span>
      </div>
      {/* Row 4 — monthly + remaining */}
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-muted-foreground">Parcela: <span className="font-semibold">{formatMoney(loan.monthly_payment)}</span></span>
        {loan.remaining_balance != null && (
          <span className="text-[10px] text-muted-foreground">Saldo: <span className="font-semibold">{formatMoneyCompact(loan.remaining_balance)}</span></span>
        )}
      </div>

      {/* ── expanded ─────────────────────────────────────────── */}
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25, ease: "easeInOut" }} className="overflow-hidden">
            <div className="pt-3 mt-3 border-t border-game-border/50 space-y-3">
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                <Dt label="Taxa de juros" value={`${(loan.interest_rate / 12).toFixed(2)}% a.m.`} />
                <Dt label="Valor total" value={formatMoney(loan.amount)} />
                <Dt label="Parcela mensal" value={formatMoney(loan.monthly_payment)} />
                <Dt label="Saldo restante" value={formatMoney(loan.remaining_balance ?? 0)} />
                <Dt label="Parcelas pagas" value={`${loan.payments_made}/${loan.term_months}`} />
                <Dt label="Parcelas perdidas" value={String(loan.missed_payments)} cls={loan.missed_payments > 0 ? "text-red-400" : undefined} />
                <Dt label="Data aprovacao" value={formatDay(loan.approved_at)} />
                <Dt label="Lucro real" value={formatMoney(realProfit)} cls={realProfit >= 0 ? "text-emerald-400" : "text-red-400"} />
                {lateInterest > 0 && <Dt label="Juros mora acumulados" value={formatMoney(lateInterest)} cls="text-amber-400" />}
              </div>

              {loan.payments && loan.payments.length > 0 && <Timeline payments={loan.payments} />}

              {loan.status === "overdue" && onCollect && (
                <div className="pt-2" onClick={e => e.stopPropagation()}>
                  {collecting ? (
                    <div className="flex items-center gap-2 justify-center py-1">
                      <Loader2 className="w-3 h-3 text-muted-foreground animate-spin" />
                      <span className="text-[9px] text-muted-foreground">Processando...</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <ABtn icon={Phone} label="Cobrar" color="amber" onClick={() => onCollect(loan.id, "charge")} />
                      <ABtn icon={Handshake} label="Renegociar" color="cyan" onClick={() => onCollect(loan.id, "renegotiate")} />
                      <ABtn icon={Trash2} label="Baixa" color="red" onClick={() => onCollect(loan.id, "writeoff")} />
                    </div>
                  )}
                </div>
              )}

              <AnimatePresence>
                {actionResult && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <div className={`px-2 py-1.5 rounded-lg text-[10px] font-semibold ${actionResult.success ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/15" : "bg-red-500/10 text-red-400 border border-red-500/15"}`}>
                      {actionResult.message}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

/* ── sub-components ──────────────────────────────────────────── */

function Dt({ label, value, cls }: { label: string; value: string; cls?: string }) {
  return (
    <div>
      <span className="text-[9px] text-muted-foreground/70">{label}</span>
      <p className={`text-[11px] font-bold tabular-nums ${cls ?? "text-foreground"}`}>{value}</p>
    </div>
  )
}

function ABtn({ icon: Icon, label, color, onClick }: { icon: typeof Phone; label: string; color: string; onClick: () => void }) {
  return (
    <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={onClick}
      className={`flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border transition-all ${ACTION_STYLES[color]}`}>
      <Icon className="w-3 h-3" /><span className="text-[9px] font-bold">{label}</span>
    </motion.button>
  )
}

function Timeline({ payments }: { payments: LoanPaymentRead[] }) {
  return (
    <div>
      <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">Parcelas</p>
      <div className="max-h-[200px] overflow-y-auto pr-1">
        <div className="grid grid-cols-6 gap-1">
          {payments.map(p => {
            const c = getPC(p.status)
            return (
              <div key={p.id} title={`#${p.installment_number} - ${formatMoney(p.amount)} - ${p.status}${p.due_day ? ` (dia ${p.due_day})` : ""}${p.paid_day ? ` pago dia ${p.paid_day}` : ""}`}
                className={`flex flex-col items-center justify-center h-8 rounded-md border text-[8px] font-bold ${c.bg} ${c.border} ${c.text}`}>
                {p.status === "paid" && <Check className="w-2.5 h-2.5" />}
                {p.status === "missed" && <X className="w-2.5 h-2.5" />}
                {p.status === "late_paid" && <Check className="w-2.5 h-2.5" />}
                {p.status === "pending" && <span className="text-[9px]">{p.installment_number}</span>}
                <span className="text-[6px] opacity-60 leading-none">{p.installment_number}</span>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
