'use client'

import { useState, useMemo, useCallback } from 'react'
import { motion } from 'framer-motion'
import { CreditCard, Banknote, PiggyBank, Send, TrendingUp, Shield } from 'lucide-react'
import type { Product, Client } from '@/lib/types'

// ═══════════════════════════════════════════════════════════════════
// ChatNegotiation — Inline negotiation UI for negotiable products
// ═══════════════════════════════════════════════════════════════════

interface ChatNegotiationProps {
  product: Product
  client: Client
  onPropose: (proposal: { tier?: string; amount?: number; term?: number; rate?: number }) => void
}

// ── Helpers ──────────────────────────────────────────────────────

function formatMoney(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function calculateMonthlyPayment(amount: number, annualRate: number, termMonths: number): number {
  if (termMonths <= 0 || amount <= 0) return 0
  const monthlyRate = annualRate / 100 / 12
  if (monthlyRate === 0) return amount / termMonths
  return (amount * monthlyRate * Math.pow(1 + monthlyRate, termMonths)) /
    (Math.pow(1 + monthlyRate, termMonths) - 1)
}

// ── Slider component ────────────────────────────────────────────

interface SliderFieldProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  format: (v: number) => string
  onChange: (v: number) => void
}

function SliderField({ label, value, min, max, step, format, onChange }: SliderFieldProps) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[8px] font-mono font-bold uppercase tracking-[0.15em] text-emerald-400/50">
          {label}
        </span>
        <span className="text-[11px] font-mono font-bold text-emerald-300 tabular-nums">
          {format(value)}
        </span>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full h-1.5 appearance-none cursor-pointer rounded-full bg-card border border-game-border
            [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5
            [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-emerald-400
            [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-emerald-600
            [&::-webkit-slider-thumb]:shadow-[0_0_6px_rgba(16,185,129,0.5)]
            [&::-webkit-slider-thumb]:cursor-pointer
            [&::-moz-range-thumb]:appearance-none [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:h-3.5
            [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-emerald-400
            [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-emerald-600
            [&::-moz-range-thumb]:cursor-pointer"
          style={{
            background: `linear-gradient(to right, rgba(16,185,129,0.4) ${pct}%, rgba(0,0,0,0.3) ${pct}%)`,
          }}
        />
      </div>
      <div className="flex justify-between">
        <span className="text-[7px] font-mono text-muted-foreground/40">{format(min)}</span>
        <span className="text-[7px] font-mono text-muted-foreground/40">{format(max)}</span>
      </div>
    </div>
  )
}

// ── Credit Card Negotiation ─────────────────────────────────────

function CreditCardNegotiation({ product, client, onPropose }: ChatNegotiationProps) {
  const [tier, setTier] = useState<'standard' | 'gold' | 'platinum'>('standard')
  const maxLimit = Math.round(client.income * 3)
  const [limit, setLimit] = useState(Math.round(client.income * 1.5))

  const tierConfig = {
    standard: { label: 'Standard', color: '#71717a', annual: product.annual_fee },
    gold: { label: 'Gold', color: '#f59e0b', annual: product.annual_fee * 1.8 },
    platinum: { label: 'Platinum', color: '#a78bfa', annual: product.annual_fee * 3 },
  }

  const handlePropose = useCallback(() => {
    onPropose({ tier, amount: limit })
  }, [tier, limit, onPropose])

  return (
    <div className="space-y-3">
      {/* Tier selection */}
      <div className="space-y-1">
        <span className="text-[8px] font-mono font-bold uppercase tracking-[0.15em] text-emerald-400/50">
          Categoria
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(tierConfig) as Array<keyof typeof tierConfig>).map((key) => {
            const cfg = tierConfig[key]
            const isActive = tier === key
            return (
              <button
                key={key}
                onClick={() => setTier(key)}
                className={`
                  px-2 py-1.5 rounded border font-mono text-[9px] font-bold uppercase tracking-wider
                  transition-all cursor-pointer
                  ${isActive
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'border-border/30 bg-black/20 hover:bg-black/30'
                  }
                `}
                style={{ color: isActive ? cfg.color : 'rgba(255,255,255,0.5)' }}
              >
                {cfg.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Limit slider */}
      <SliderField
        label="Limite de credito"
        value={limit}
        min={500}
        max={maxLimit}
        step={100}
        format={formatMoney}
        onChange={setLimit}
      />

      {/* Preview */}
      <div className="flex items-center justify-between px-2 py-1.5 rounded bg-emerald-500/5 border border-emerald-500/10">
        <span className="text-[8px] font-mono text-muted-foreground/60 uppercase">Anuidade</span>
        <span className="text-[10px] font-mono font-bold text-emerald-300 tabular-nums">
          {formatMoney(tierConfig[tier].annual)}
        </span>
      </div>

      {/* Propose button */}
      <motion.button
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        onClick={handlePropose}
        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg
          bg-emerald-500/10 border border-emerald-500/20 text-emerald-400
          font-mono text-[10px] font-bold uppercase tracking-[0.12em]
          hover:bg-emerald-500/15 hover:border-emerald-500/30
          transition-all cursor-pointer"
      >
        <Send className="w-3 h-3" />
        Propor Cartao
      </motion.button>
    </div>
  )
}

// ── Loan Negotiation ────────────────────────────────────────────

function LoanNegotiation({ product, client, onPropose }: ChatNegotiationProps) {
  const maxAmount = Math.round(client.income * 15)
  const [amount, setAmount] = useState(Math.round(client.income * 5))
  const [term, setTerm] = useState(24)
  const rate = product.interest_rate

  const monthly = useMemo(
    () => calculateMonthlyPayment(amount, rate, term),
    [amount, rate, term]
  )

  const handlePropose = useCallback(() => {
    onPropose({ amount, term, rate })
  }, [amount, term, rate, onPropose])

  return (
    <div className="space-y-3">
      {/* Amount slider */}
      <SliderField
        label="Valor do emprestimo"
        value={amount}
        min={1000}
        max={maxAmount}
        step={500}
        format={formatMoney}
        onChange={setAmount}
      />

      {/* Term slider */}
      <SliderField
        label="Prazo (meses)"
        value={term}
        min={6}
        max={60}
        step={6}
        format={(v) => `${v} meses`}
        onChange={setTerm}
      />

      {/* Rate display */}
      <div className="flex items-center justify-between px-2 py-1.5 rounded bg-emerald-500/5 border border-emerald-500/10">
        <span className="text-[8px] font-mono text-muted-foreground/60 uppercase">Taxa a.a.</span>
        <span className="text-[10px] font-mono font-bold text-emerald-300 tabular-nums">
          {rate.toFixed(1)}%
        </span>
      </div>

      {/* Monthly preview */}
      <div className="flex items-center justify-between px-2 py-1.5 rounded bg-amber-500/5 border border-amber-500/10">
        <span className="text-[8px] font-mono text-muted-foreground/60 uppercase">Parcela mensal</span>
        <span className="text-[10px] font-mono font-bold text-amber-300 tabular-nums">
          {formatMoney(monthly)}
        </span>
      </div>

      {/* Propose button */}
      <motion.button
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        onClick={handlePropose}
        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg
          bg-emerald-500/10 border border-emerald-500/20 text-emerald-400
          font-mono text-[10px] font-bold uppercase tracking-[0.12em]
          hover:bg-emerald-500/15 hover:border-emerald-500/30
          transition-all cursor-pointer"
      >
        <Send className="w-3 h-3" />
        Propor Emprestimo
      </motion.button>
    </div>
  )
}

// ── Insurance Negotiation ───────────────────────────────────────

function InsuranceNegotiation({ product, client, onPropose }: ChatNegotiationProps) {
  const maxCoverage = Math.round(client.income * 24)
  const [coverage, setCoverage] = useState(Math.round(client.income * 12))

  const monthlyPremium = useMemo(
    () => coverage * (product.interest_rate / 100 / 12 || 0.005),
    [coverage, product.interest_rate]
  )

  const handlePropose = useCallback(() => {
    onPropose({ amount: coverage })
  }, [coverage, onPropose])

  return (
    <div className="space-y-3">
      {/* Coverage slider */}
      <SliderField
        label="Valor da cobertura"
        value={coverage}
        min={5000}
        max={maxCoverage}
        step={1000}
        format={formatMoney}
        onChange={setCoverage}
      />

      {/* Premium display */}
      <div className="flex items-center justify-between px-2 py-1.5 rounded bg-emerald-500/5 border border-emerald-500/10">
        <span className="text-[8px] font-mono text-muted-foreground/60 uppercase">Premio mensal</span>
        <span className="text-[10px] font-mono font-bold text-emerald-300 tabular-nums">
          {formatMoney(monthlyPremium)}
        </span>
      </div>

      {/* Propose button */}
      <motion.button
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        onClick={handlePropose}
        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg
          bg-emerald-500/10 border border-emerald-500/20 text-emerald-400
          font-mono text-[10px] font-bold uppercase tracking-[0.12em]
          hover:bg-emerald-500/15 hover:border-emerald-500/30
          transition-all cursor-pointer"
      >
        <Send className="w-3 h-3" />
        Propor Seguro
      </motion.button>
    </div>
  )
}

// ── Investment Negotiation ──────────────────────────────────────

function InvestmentNegotiation({ product, client, onPropose }: ChatNegotiationProps) {
  const maxAmount = Math.round(client.income * 5)
  const [amount, setAmount] = useState(Math.round(client.income * 2))

  const handlePropose = useCallback(() => {
    onPropose({ amount })
  }, [amount, onPropose])

  return (
    <div className="space-y-3">
      {/* Amount slider */}
      <SliderField
        label="Valor do investimento"
        value={amount}
        min={500}
        max={maxAmount}
        step={250}
        format={formatMoney}
        onChange={setAmount}
      />

      {/* Rate display */}
      <div className="flex items-center justify-between px-2 py-1.5 rounded bg-emerald-500/5 border border-emerald-500/10">
        <span className="text-[8px] font-mono text-muted-foreground/60 uppercase">Rentabilidade a.a.</span>
        <span className="text-[10px] font-mono font-bold text-emerald-300 tabular-nums">
          {product.interest_rate.toFixed(1)}%
        </span>
      </div>

      {/* Propose button */}
      <motion.button
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        onClick={handlePropose}
        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg
          bg-emerald-500/10 border border-emerald-500/20 text-emerald-400
          font-mono text-[10px] font-bold uppercase tracking-[0.12em]
          hover:bg-emerald-500/15 hover:border-emerald-500/30
          transition-all cursor-pointer"
      >
        <Send className="w-3 h-3" />
        Propor Investimento
      </motion.button>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// Main Export — ChatNegotiation
// ═══════════════════════════════════════════════════════════════════

const productTypeIcons: Record<string, typeof Banknote> = {
  credit_card: CreditCard,
  personal_loan: Banknote,
  payroll_loan: Banknote,
  insurance: Shield,
  cdb: PiggyBank,
  premium_savings: PiggyBank,
}

const productTypeLabels: Record<string, string> = {
  credit_card: 'Cartao de Credito',
  personal_loan: 'Credito Pessoal',
  payroll_loan: 'Consignado',
  insurance: 'Seguro',
  cdb: 'CDB',
  premium_savings: 'Poupanca Premium',
}

export function ChatNegotiation({ product, client, onPropose }: ChatNegotiationProps) {
  const Icon = productTypeIcons[product.product_type] || TrendingUp
  const label = productTypeLabels[product.product_type] || product.name

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="mx-3 rounded-lg bg-black/40 border border-emerald-500/15 overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-emerald-500/10 bg-emerald-500/[0.03]">
        <Icon className="w-3.5 h-3.5 text-emerald-400/60" />
        <span className="text-[9px] font-mono font-bold uppercase tracking-[0.12em] text-emerald-400/70">
          Negociacao — {label}
        </span>
      </div>

      {/* Body */}
      <div className="p-3">
        {product.product_type === 'credit_card' && (
          <CreditCardNegotiation product={product} client={client} onPropose={onPropose} />
        )}
        {(product.product_type === 'personal_loan' || product.product_type === 'payroll_loan') && (
          <LoanNegotiation product={product} client={client} onPropose={onPropose} />
        )}
        {product.product_type === 'insurance' && (
          <InsuranceNegotiation product={product} client={client} onPropose={onPropose} />
        )}
        {(product.product_type === 'cdb' || product.product_type === 'premium_savings') && (
          <InvestmentNegotiation product={product} client={client} onPropose={onPropose} />
        )}
      </div>
    </motion.div>
  )
}
