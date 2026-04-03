"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronDown, CreditCard, CalendarClock, Receipt, TrendingUp, History, Check, X, ShieldAlert, PhoneCall, Handshake, Ban } from "lucide-react"
import type { CreditCardSummary } from "@/lib/types"
import { api } from "@/lib/api"
import { useGameStore } from "@/lib/store"

/* -- helpers --------------------------------------------------------- */

function formatMoney(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

function formatMoneyCompact(v: number): string {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(0)}`
}

/* -- status configs -------------------------------------------------- */

type CardStatusKey = "active" | "overdue" | "blocked" | "defaulted"
const CARD_STATUS_CFG: Record<CardStatusKey, { label: string; bg: string; text: string; border: string }> = {
  active:    { label: "Ativo",        bg: "bg-emerald-500/15", text: "text-emerald-400", border: "border-emerald-500/20" },
  overdue:   { label: "Atrasado",     bg: "bg-amber-500/15",   text: "text-amber-400",   border: "border-amber-500/20" },
  blocked:   { label: "Bloqueado",    bg: "bg-orange-500/15",  text: "text-orange-400",  border: "border-orange-500/20" },
  defaulted: { label: "Inadimplente", bg: "bg-red-500/15",     text: "text-red-400",     border: "border-red-500/20" },
}
const getCardSC = (s: string) => CARD_STATUS_CFG[s as CardStatusKey] ?? CARD_STATUS_CFG.active

const BILL_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  pending:   { label: "Pendente",      color: "text-sky-400" },
  paid:      { label: "Paga",          color: "text-emerald-400" },
  late_paid: { label: "Paga c/ Juros", color: "text-amber-400" },
  open:      { label: "Aberta",        color: "text-sky-400" },
  overdue:   { label: "Atrasada",      color: "text-red-400" },
  defaulted: { label: "Inadimplente",  color: "text-red-500" },
}
function getBillConfig(status: string) {
  return BILL_STATUS_CONFIG[status] ?? { label: status, color: "text-muted-foreground" }
}

/* -- usage gradient -------------------------------------------------- */

function usageGradient(pct: number): string {
  if (pct > 80) return "linear-gradient(90deg, #ef4444, #f87171)"
  if (pct > 50) return "linear-gradient(90deg, #f59e0b, #fbbf24)"
  return "linear-gradient(90deg, #0ea5e9, #38bdf8)"
}

function usageTextColor(pct: number): string {
  if (pct > 80) return "text-red-400"
  if (pct > 50) return "text-amber-400"
  return "text-emerald-400"
}

/* -- props ----------------------------------------------------------- */

interface CreditCardCardProps {
  card: CreditCardSummary
  onCollectionAction?: () => void
}

/* -- component ------------------------------------------------------- */

export function CreditCardCard({ card, onCollectionAction }: CreditCardCardProps) {
  const [expanded, setExpanded] = useState(false)
  const [collecting, setCollecting] = useState(false)
  const session = useGameStore((s) => s.session)
  const addNotification = useGameStore((s) => s.addNotification)
  const refreshPortfolio = useGameStore((s) => s.refreshPortfolio)

  const canCollect = card.card_status === "overdue" || card.card_status === "blocked"

  async function handleCollect(action: "charge" | "renegotiate" | "writeoff") {
    if (!session || collecting) return
    setCollecting(true)
    try {
      const res = await api.collectCard(session.id, card.id, action)
      addNotification(res.success ? "success" : "info", res.message)
      refreshPortfolio()
      onCollectionAction?.()
    } catch {
      addNotification("error", "Erro ao executar cobranca")
    } finally {
      setCollecting(false)
    }
  }

  const safeLimit = Math.max(0, card.credit_limit)
  const safeUsed = Math.max(0, card.used_amount)
  const usagePct = safeLimit > 0
    ? Math.min(100, (safeUsed / safeLimit) * 100)
    : 0
  const bill = getBillConfig(card.bill_status)
  const cardSC = getCardSC(card.card_status)
  const available = Math.max(0, safeLimit - safeUsed)
  const inv = card.latest_invoice

  return (
    <motion.div
      layout
      className="p-3 rounded-xl bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors cursor-pointer"
      onClick={() => setExpanded((v) => !v)}
    >
      {/* Row 1 -- name + card status badge + chevron */}
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs font-bold text-foreground truncate flex-1 mr-2">{card.client_name}</p>
        <span className={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded-full ${cardSC.bg} ${cardSC.text} border ${cardSC.border} mr-1.5`}>
          {cardSC.label}
        </span>
        <motion.div animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
        </motion.div>
      </div>

      {/* Row 2 -- product name + bill status */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] text-muted-foreground">{card.card_product}</span>
        <span className={`text-[9px] font-bold ${bill.color}`}>Fatura: {bill.label}</span>
      </div>

      {/* Row 3 -- usage bar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1.5 rounded-full bg-game-track overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${usagePct}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            style={{ background: usageGradient(usagePct) }}
          />
        </div>
        <span className="text-[9px] font-mono font-bold tabular-nums text-muted-foreground min-w-[5.5rem] text-right">
          {formatMoneyCompact(card.used_amount)}/{formatMoneyCompact(card.credit_limit)}
        </span>
      </div>

      {/* -- expanded ------------------------------------------------- */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="pt-3 mt-3 border-t border-game-border/50 space-y-3">

              {/* Section: Limite */}
              <Section icon={CreditCard} title="Limite">
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                  <Dt label="Limite total" value={formatMoney(card.credit_limit)} />
                  <Dt label="Valor usado" value={formatMoney(card.used_amount)} />
                  <Dt label="Disponivel" value={formatMoney(available)} cls="text-emerald-400" />
                  <Dt label="Utilizacao" value={`${usagePct.toFixed(1)}%`} cls={usageTextColor(usagePct)} />
                </div>
                <div className="mt-2 relative h-3 rounded-full bg-game-track overflow-hidden">
                  <motion.div
                    className="absolute left-0 top-0 h-full rounded-l-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${usagePct}%` }}
                    transition={{ duration: 0.6, ease: "easeOut" }}
                    style={{ background: usageGradient(usagePct) }}
                  />
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-[8px] text-muted-foreground/60">Usado: {formatMoneyCompact(card.used_amount)}</span>
                  <span className="text-[8px] text-muted-foreground/60">Livre: {formatMoneyCompact(available)}</span>
                </div>
              </Section>

              {/* Section: Fatura Atual */}
              <Section icon={Receipt} title="Fatura Atual">
                {inv ? (
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                    <Dt label="Valor da fatura" value={formatMoney(inv.amount)} />
                    <Dt
                      label="Valor pago"
                      value={formatMoney(inv.paid_amount)}
                      cls={inv.paid_amount >= inv.amount ? "text-emerald-400" : inv.paid_amount > 0 ? "text-amber-400" : undefined}
                    />
                    <Dt label="Vencimento" value={`Dia ${inv.due_day}`} />
                    <Dt
                      label="Dia do pagamento"
                      value={inv.paid_day ? `Dia ${inv.paid_day}` : "Aguardando"}
                      cls={inv.paid_day ? "text-emerald-400" : "text-muted-foreground"}
                    />
                    {inv.late_interest_accrued > 0 && (
                      <Dt label="Juros acumulados" value={formatMoney(inv.late_interest_accrued)} cls="text-red-400" />
                    )}
                    {inv.missed_cycles > 0 && (
                      <Dt label="Ciclos perdidos" value={String(inv.missed_cycles)} cls="text-red-400" />
                    )}
                    <Dt
                      label="Status"
                      value={getBillConfig(inv.status).label}
                      cls={getBillConfig(inv.status).color}
                    />
                  </div>
                ) : (
                  <p className="text-[10px] text-muted-foreground/60">Nenhuma fatura registrada</p>
                )}
              </Section>

              {/* Section: Produto */}
              <Section icon={TrendingUp} title="Produto">
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                  <Dt label="Tipo" value={card.card_product} />
                  <Dt label="Taxa de juros" value={`${card.interest_rate.toFixed(1)}% a.m.`} />
                  <Dt label="Anuidade" value={card.annual_fee > 0 ? formatMoney(card.annual_fee) : "Isento"} cls={card.annual_fee === 0 ? "text-emerald-400" : undefined} />
                  <Dt label="Vencimento" value={`Dia ${card.bill_due_day}`} />
                </div>
              </Section>

              {/* Section: Historico de Faturas */}
              <Section icon={History} title="Historico de Faturas">
                {card.invoices && card.invoices.length > 0 ? (
                  <div className="grid grid-cols-6 gap-1.5">
                    {card.invoices.map((inv) => {
                      const isPaid = inv.status === "paid"
                      const isLatePaid = inv.status === "late_paid"
                      const isOverdue = inv.status === "overdue"
                      const isDefaulted = inv.status === "defaulted"
                      const isPending = inv.status === "pending"

                      let cellClass = ""
                      let icon = null

                      if (isPaid) {
                        cellClass = "bg-emerald-500/20 border-emerald-500/30 text-emerald-400 border-solid"
                        icon = <Check className="w-3 h-3" />
                      } else if (isLatePaid) {
                        cellClass = "bg-cyan-500/20 border-cyan-500/30 text-cyan-400 border-solid"
                        icon = <Check className="w-3 h-3" />
                      } else if (isOverdue || isDefaulted) {
                        cellClass = "bg-red-500/20 border-red-500/30 text-red-400 border-solid"
                        icon = <X className="w-3 h-3" />
                      } else if (isPending) {
                        cellClass = "bg-zinc-500/10 border-zinc-500/20 border-dashed text-zinc-500"
                      } else {
                        cellClass = "bg-zinc-500/10 border-zinc-500/20 border-dashed text-zinc-500"
                      }

                      const statusLabels: Record<string, string> = {
                        paid: "Paga",
                        late_paid: "Paga c/ Juros",
                        overdue: "Atrasada",
                        defaulted: "Inadimplente",
                        pending: "Pendente",
                      }
                      const statusLabel = statusLabels[inv.status] ?? inv.status
                      const tooltip = `Fatura Dia ${inv.due_day} - ${formatMoney(inv.amount)} - ${statusLabel}${inv.paid_day ? ` pago dia ${inv.paid_day}` : ""}`

                      return (
                        <div
                          key={inv.id}
                          title={tooltip}
                          className={`h-8 rounded-md border flex flex-col items-center justify-center ${cellClass}`}
                        >
                          {icon ?? <span className="text-[9px] font-bold">{inv.cycle_day}</span>}
                          <span className="text-[6px] leading-none mt-0.5">{inv.cycle_day}</span>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-[10px] text-muted-foreground/60">Nenhuma fatura registrada</p>
                )}
              </Section>

              {/* Overdue alert */}
              {card.overdue_amount > 0 && (
                <div className="px-2.5 py-2 rounded-lg bg-red-500/10 border border-red-500/15">
                  <div className="flex items-center gap-1.5">
                    <CalendarClock className="w-3 h-3 text-red-400" />
                    <span className="text-[9px] font-bold text-red-400 uppercase tracking-wider">Valor em atraso</span>
                  </div>
                  <p className="text-[13px] font-black tabular-nums text-red-400 mt-0.5">
                    {formatMoney(card.overdue_amount)}
                  </p>
                </div>
              )}

              {/* Blocked alert */}
              {card.card_status === "blocked" && (
                <div className="px-2.5 py-2 rounded-lg bg-orange-500/10 border border-orange-500/15">
                  <div className="flex items-center gap-1.5">
                    <ShieldAlert className="w-3 h-3 text-orange-400" />
                    <span className="text-[9px] font-bold text-orange-400 uppercase tracking-wider">Cartao Bloqueado</span>
                  </div>
                  <p className="text-[10px] text-orange-400/80 mt-0.5">
                    Bloqueado por atraso de 2+ ciclos. Pague as faturas para desbloquear.
                  </p>
                </div>
              )}

              {/* Collection actions */}
              {canCollect && (
                <Section icon={ShieldAlert} title="Acoes de Cobranca">
                  <div className="flex gap-2">
                    <button
                      disabled={collecting}
                      onClick={(e) => { e.stopPropagation(); handleCollect("charge") }}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-400 text-[10px] font-bold hover:bg-sky-500/20 transition-colors disabled:opacity-40"
                    >
                      <PhoneCall className="w-3 h-3" />
                      Cobrar
                    </button>
                    <button
                      disabled={collecting}
                      onClick={(e) => { e.stopPropagation(); handleCollect("renegotiate") }}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-bold hover:bg-amber-500/20 transition-colors disabled:opacity-40"
                    >
                      <Handshake className="w-3 h-3" />
                      Renegociar
                    </button>
                    <button
                      disabled={collecting}
                      onClick={(e) => { e.stopPropagation(); handleCollect("writeoff") }}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-[10px] font-bold hover:bg-red-500/20 transition-colors disabled:opacity-40"
                    >
                      <Ban className="w-3 h-3" />
                      Baixa
                    </button>
                  </div>
                </Section>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

/* -- sub-components -------------------------------------------------- */

function Section({ icon: Icon, title, children }: { icon: typeof CreditCard; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 mb-1.5">
        <Icon className="w-3 h-3 text-muted-foreground/60" />
        <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{title}</p>
      </div>
      {children}
    </div>
  )
}

function Dt({ label, value, cls }: { label: string; value: string; cls?: string }) {
  return (
    <div>
      <span className="text-[9px] text-muted-foreground/70">{label}</span>
      <p className={`text-[11px] font-bold tabular-nums ${cls ?? "text-foreground"}`}>{value}</p>
    </div>
  )
}
