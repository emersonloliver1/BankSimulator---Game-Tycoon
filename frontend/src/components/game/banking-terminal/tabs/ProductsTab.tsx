'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Shield, CreditCard, DollarSign, Package,
  TrendingUp, Loader2, AlertCircle, CheckCircle2,
  Clock, XCircle,
} from 'lucide-react'
import { api } from '@/lib/api'
import type { Client, LoanDetailRead, CreditCardSummary } from '@/lib/types'
import {
  SectionHeader,
  formatMoney,
} from '@/components/game/computer-screen/ComputerScreenShell'

interface ProductsTabProps {
  client: Client
  sessionId: number
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof CheckCircle2 }> = {
  active: { label: 'Ativo', color: '#10b981', icon: CheckCircle2 },
  overdue: { label: 'Atrasado', color: '#f59e0b', icon: Clock },
  defaulted: { label: 'Inadimplente', color: '#ef4444', icon: XCircle },
  paid_off: { label: 'Quitado', color: '#0ea5e9', icon: CheckCircle2 },
  current: { label: 'Em dia', color: '#10b981', icon: CheckCircle2 },
  blocked: { label: 'Bloqueado', color: '#ef4444', icon: XCircle },
}

const PRODUCT_TYPE_ICONS: Record<string, typeof Shield> = {
  insurance: Shield,
  credit_card: CreditCard,
  personal_loan: DollarSign,
  payroll_loan: DollarSign,
  cdb: TrendingUp,
  premium_savings: TrendingUp,
}

const PRODUCT_TYPE_COLORS: Record<string, string> = {
  insurance: '#06b6d4',
  credit_card: '#f43f5e',
  personal_loan: '#f59e0b',
  payroll_loan: '#f59e0b',
  cdb: '#8b5cf6',
  premium_savings: '#8b5cf6',
}

export function ProductsTab({ client, sessionId }: ProductsTabProps) {
  const [loans, setLoans] = useState<LoanDetailRead[]>([])
  const [cards, setCards] = useState<CreditCardSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadProducts() {
      setLoading(true)
      setError(null)
      try {
        const [loansData, cardsData] = await Promise.all([
          api.getLoanPortfolioLoans(sessionId).catch(() => ({ loans: [] })),
          api.getLoanPortfolioCards(sessionId).catch(() => ({ cards: [] })),
        ])
        // Filter for this client
        setLoans(loansData.loans.filter((l) => l.client_id === client.id))
        setCards(cardsData.cards.filter((c) => c.client_id === client.id))
      } catch {
        setError('Erro ao carregar produtos')
      } finally {
        setLoading(false)
      }
    }
    loadProducts()
  }, [sessionId, client.id])

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
        <span className="text-[10px] font-mono text-muted-foreground/50">Carregando produtos...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <AlertCircle className="w-6 h-6 text-red-400/60" />
        <span className="text-[10px] font-mono text-red-400/60">{error}</span>
      </div>
    )
  }

  const hasProducts = loans.length > 0 || cards.length > 0

  if (!hasProducts) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center justify-center py-16 gap-3"
      >
        <Package className="w-10 h-10 text-muted-foreground/20" />
        <p className="text-[12px] font-mono text-muted-foreground/40">
          Nenhum produto contratado
        </p>
        <p className="text-[10px] font-mono text-muted-foreground/30">
          Utilize o Catalogo para ofertar produtos
        </p>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      {/* Active Loans */}
      {loans.length > 0 && (
        <div>
          <SectionHeader label={`Emprestimos (${loans.length})`} color="amber" />
          <div className="space-y-2">
            {loans.map((loan, i) => (
              <LoanCard key={loan.id} loan={loan} index={i} />
            ))}
          </div>
        </div>
      )}

      {/* Credit Cards */}
      {cards.length > 0 && (
        <div>
          <SectionHeader label={`Cartoes de Credito (${cards.length})`} color="rose" />
          <div className="space-y-2">
            {cards.map((card, i) => (
              <CreditCardCard key={card.id} card={card} index={i} />
            ))}
          </div>
        </div>
      )}
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// LoanCard
// ═══════════════════════════════════════════════════════════════════

function LoanCard({ loan, index }: { loan: LoanDetailRead; index: number }) {
  const status = STATUS_CONFIG[loan.status] || STATUS_CONFIG.active
  const StatusIcon = status.icon
  const pct = loan.term_months > 0 ? (loan.payments_made / loan.term_months) * 100 : 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.25 }}
      className="rounded-lg border border-amber-500/15 overflow-hidden"
    >
      <div className="flex items-center gap-3 px-4 py-3 bg-amber-500/[0.04]">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-amber-500/10 shrink-0">
          <DollarSign className="w-4 h-4 text-amber-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-mono font-bold text-foreground/90 truncate">
            {loan.product_name}
          </p>
          <p className="text-[9px] font-mono text-muted-foreground/50">
            {loan.product_type === 'payroll_loan' ? 'Consignado' : 'Credito Pessoal'}
          </p>
        </div>
        <span
          className="flex items-center gap-1 px-2 py-0.5 rounded text-[8px] font-mono font-bold border shrink-0"
          style={{
            backgroundColor: `${status.color}10`,
            color: status.color,
            borderColor: `${status.color}15`,
          }}
        >
          <StatusIcon className="w-2.5 h-2.5" />
          {status.label}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-px bg-game-border/20">
        <MetricCell label="Valor" value={formatMoney(loan.amount)} color="#f59e0b" />
        <MetricCell label="Parcela" value={formatMoney(loan.monthly_payment)} color="#f59e0b" />
        <MetricCell label="Taxa" value={`${loan.interest_rate.toFixed(1)}% a.a.`} color="#f59e0b" />
        <MetricCell label="Progresso" value={`${loan.payments_made}/${loan.term_months}`} color="#f59e0b" />
      </div>

      {/* Progress bar */}
      <div className="px-4 py-2 bg-card/40">
        <div className="w-full h-1.5 rounded-full bg-card overflow-hidden border border-game-border/20">
          <motion.div
            className="h-full rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            style={{
              backgroundColor: status.color,
              boxShadow: `0 0 6px ${status.color}40`,
            }}
          />
        </div>
      </div>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// CreditCardCard
// ═══════════════════════════════════════════════════════════════════

function CreditCardCard({ card, index }: { card: CreditCardSummary; index: number }) {
  const status = STATUS_CONFIG[card.card_status] || STATUS_CONFIG.active
  const StatusIcon = status.icon
  const usedPct = card.credit_limit > 0 ? (card.used_amount / card.credit_limit) * 100 : 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.25 }}
      className="rounded-lg border border-rose-500/15 overflow-hidden"
    >
      <div className="flex items-center gap-3 px-4 py-3 bg-rose-500/[0.04]">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-rose-500/10 shrink-0">
          <CreditCard className="w-4 h-4 text-rose-400" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-mono font-bold text-foreground/90 truncate">
            {card.card_product}
          </p>
          <p className="text-[9px] font-mono text-muted-foreground/50">
            Venc. dia {card.bill_due_day}
          </p>
        </div>
        <span
          className="flex items-center gap-1 px-2 py-0.5 rounded text-[8px] font-mono font-bold border shrink-0"
          style={{
            backgroundColor: `${status.color}10`,
            color: status.color,
            borderColor: `${status.color}15`,
          }}
        >
          <StatusIcon className="w-2.5 h-2.5" />
          {status.label}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-px bg-game-border/20">
        <MetricCell label="Limite" value={formatMoney(card.credit_limit)} color="#f43f5e" />
        <MetricCell label="Utilizado" value={formatMoney(card.used_amount)} color="#f43f5e" />
        <MetricCell label="Disponivel" value={formatMoney(card.credit_limit - card.used_amount)} color="#10b981" />
      </div>

      {/* Usage bar */}
      <div className="px-4 py-2 bg-card/40">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[7px] font-mono text-muted-foreground/40">Utilizacao</span>
          <span className="text-[7px] font-mono text-muted-foreground/40 tabular-nums">
            {usedPct.toFixed(0)}%
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-card overflow-hidden border border-game-border/20">
          <motion.div
            className="h-full rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${usedPct}%` }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            style={{
              backgroundColor: usedPct > 80 ? '#ef4444' : usedPct > 50 ? '#f59e0b' : '#10b981',
              boxShadow: `0 0 6px ${usedPct > 80 ? '#ef444440' : '#10b98140'}`,
            }}
          />
        </div>
      </div>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// MetricCell
// ═══════════════════════════════════════════════════════════════════

function MetricCell({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="p-2.5 bg-card/60">
      <p className="text-[7px] font-mono uppercase tracking-[0.15em] text-muted-foreground/40 mb-0.5">
        {label}
      </p>
      <p className="text-[11px] font-mono font-bold tabular-nums" style={{ color }}>
        {value}
      </p>
    </div>
  )
}
