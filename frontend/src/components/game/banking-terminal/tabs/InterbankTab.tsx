'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Landmark, ArrowDownToLine, Clock, Percent,
  AlertTriangle, CheckCircle2, Loader2, TrendingUp,
  DollarSign, Calendar, Zap, ChevronRight, RefreshCw,
} from 'lucide-react'
import { api } from '@/lib/api'
import type { InterbankSummary, InterbankLoan } from '@/lib/types'
import {
  SectionHeader,
  DataCell,
  formatMoney,
} from '@/components/game/computer-screen/ComputerScreenShell'

interface InterbankTabProps {
  sessionId: number
}

export function InterbankTab({ sessionId }: InterbankTabProps) {
  const [data, setData] = useState<InterbankSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [borrowing, setBorrowing] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [amount, setAmount] = useState('')
  const [termDays, setTermDays] = useState(10)
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    api.getInterbankSummary(sessionId)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [sessionId])

  useEffect(() => { load() }, [load])

  const handleBorrow = async () => {
    const val = parseFloat(amount)
    if (!val || val <= 0 || !data) return
    setBorrowing(true)
    setResult(null)
    try {
      const res = await api.borrowInterbank(sessionId, val, termDays)
      setResult({ success: true, message: res.message })
      setShowForm(false)
      setAmount('')
      load()
    } catch (e) {
      setResult({ success: false, message: e instanceof Error ? e.message : 'Erro ao contratar' })
    } finally {
      setBorrowing(false)
    }
  }

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-400/60" />
      </div>
    )
  }

  if (!data) return null

  const hasOvernightDebt = data.overnight_debt > 0
  const hasManualDebt = data.manual_debt > 0
  const activeLoans = data.loans.filter(l => l.status === 'active')
  const paidLoans = data.loans.filter(l => l.status === 'paid_off')

  // PMT preview
  const previewAmount = parseFloat(amount) || 0
  const dailyRate = data.manual_rate / 100 / 252
  const previewPmt = previewAmount > 0 && dailyRate > 0
    ? previewAmount * (dailyRate * (1 + dailyRate) ** termDays) / ((1 + dailyRate) ** termDays - 1)
    : previewAmount / (termDays || 1)
  const previewTotal = previewPmt * termDays
  const previewInterest = previewTotal - previewAmount

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-4"
    >
      {/* Header summary */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-black/20 rounded-lg p-2.5 border border-emerald-500/[0.06]">
          <DataCell
            icon={Landmark}
            label="Divida Total"
            value={formatMoney(data.total_debt)}
            color={data.total_debt > 0 ? '#ef4444' : '#10b981'}
          />
        </div>
        <div className="bg-black/20 rounded-lg p-2.5 border border-emerald-500/[0.06]">
          <DataCell
            icon={TrendingUp}
            label="Limite Disponivel"
            value={formatMoney(data.available_limit)}
            color="#0ea5e9"
          />
        </div>
        <div className="bg-black/20 rounded-lg p-2.5 border border-emerald-500/[0.06]">
          <DataCell
            icon={Percent}
            label="SELIC"
            value={`${data.selic_rate.toFixed(2)}% a.a.`}
            color="#f59e0b"
          />
        </div>
      </div>

      {/* Overnight alert */}
      {hasOvernightDebt && (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex items-start gap-2.5 p-3 rounded-lg border border-red-500/20 bg-red-500/[0.06]"
        >
          <Zap className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] font-mono font-bold text-red-400 uppercase tracking-wider">
              Overnight Ativo — {formatMoney(data.overnight_debt)}
            </p>
            <p className="text-[10px] text-red-300/60 mt-0.5">
              Taxa CDI+2% ({data.overnight_rate.toFixed(1)}% a.a.) — juros compostos diarios.
              Contrate um emprestimo manual para quitar com taxa menor.
            </p>
          </div>
        </motion.div>
      )}

      {/* Rates info */}
      <div className="grid grid-cols-2 gap-2">
        <div className="flex items-center gap-2 p-2 rounded-lg bg-black/15 border border-red-500/[0.08]">
          <Zap className="w-3.5 h-3.5 text-red-400" />
          <div>
            <p className="text-[9px] font-mono text-zinc-500 uppercase">Overnight (auto)</p>
            <p className="text-[11px] font-mono font-bold text-red-400">{data.overnight_rate.toFixed(2)}% a.a.</p>
          </div>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-lg bg-black/15 border border-emerald-500/[0.08]">
          <Landmark className="w-3.5 h-3.5 text-emerald-400" />
          <div>
            <p className="text-[9px] font-mono text-zinc-500 uppercase">Manual (livre)</p>
            <p className="text-[11px] font-mono font-bold text-emerald-400">{data.manual_rate.toFixed(2)}% a.a.</p>
          </div>
        </div>
      </div>

      {/* Borrow form */}
      <SectionHeader label="Novo Emprestimo Interbancario" color="cyan" />

      {!showForm ? (
        <motion.button
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.99 }}
          onClick={() => setShowForm(true)}
          className="w-full flex items-center justify-between px-4 py-3 rounded-lg border
            border-cyan-500/15 bg-cyan-500/[0.06] text-[11px] font-mono font-bold uppercase
            tracking-[0.12em] text-cyan-400 hover:bg-cyan-500/10 hover:border-cyan-500/25 transition-all"
        >
          <span className="flex items-center gap-2">
            <ArrowDownToLine className="w-3.5 h-3.5" />
            Contratar Emprestimo
          </span>
          <ChevronRight className="w-3.5 h-3.5 opacity-40" />
        </motion.button>
      ) : (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="space-y-3 p-3 rounded-lg border border-cyan-500/15 bg-cyan-500/[0.03]"
        >
          {/* Amount */}
          <div>
            <label className="text-[9px] font-mono font-bold uppercase tracking-wider text-zinc-400 mb-1 block">
              Valor (max: {formatMoney(data.available_limit)})
            </label>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              max={data.available_limit}
              min={1000}
              step={1000}
              placeholder="0"
              className="w-full px-3 py-2 rounded-lg bg-black/30 border border-cyan-500/15
                text-sm font-mono text-cyan-300 placeholder:text-zinc-600
                focus:outline-none focus:border-cyan-500/30 transition-colors"
            />
          </div>

          {/* Term slider */}
          <div>
            <label className="text-[9px] font-mono font-bold uppercase tracking-wider text-zinc-400 mb-1 block">
              Prazo: {termDays} dias ({Math.ceil(termDays / 5)} semanas)
            </label>
            <input
              type="range"
              min={5}
              max={20}
              step={1}
              value={termDays}
              onChange={(e) => setTermDays(parseInt(e.target.value))}
              className="w-full accent-cyan-500 h-1.5"
            />
            <div className="flex justify-between text-[9px] font-mono text-zinc-600 mt-0.5">
              <span>5 dias</span>
              <span>20 dias</span>
            </div>
          </div>

          {/* Preview */}
          {previewAmount > 0 && (
            <div className="grid grid-cols-3 gap-2 p-2 rounded-lg bg-black/20 border border-zinc-700/30">
              <div className="text-center">
                <p className="text-[9px] font-mono text-zinc-500">Parcela/dia</p>
                <p className="text-[11px] font-mono font-bold text-cyan-300">{formatMoney(previewPmt)}</p>
              </div>
              <div className="text-center">
                <p className="text-[9px] font-mono text-zinc-500">Total</p>
                <p className="text-[11px] font-mono font-bold text-zinc-300">{formatMoney(previewTotal)}</p>
              </div>
              <div className="text-center">
                <p className="text-[9px] font-mono text-zinc-500">Juros</p>
                <p className="text-[11px] font-mono font-bold text-amber-400">{formatMoney(previewInterest)}</p>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2">
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={handleBorrow}
              disabled={borrowing || previewAmount <= 0 || previewAmount > data.available_limit}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg
                bg-cyan-500/15 border border-cyan-500/20 text-[11px] font-mono font-bold uppercase
                tracking-wider text-cyan-300 hover:bg-cyan-500/20 transition-all
                disabled:opacity-40 disabled:pointer-events-none"
            >
              {borrowing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
              {borrowing ? 'Contratando...' : 'Confirmar'}
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => { setShowForm(false); setAmount(''); setResult(null) }}
              className="px-3 py-2.5 rounded-lg border border-zinc-600/30 text-[11px] font-mono
                font-bold uppercase tracking-wider text-zinc-500 hover:bg-white/5 transition-all"
            >
              Cancelar
            </motion.button>
          </div>
        </motion.div>
      )}

      {/* Result feedback */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`flex items-center gap-2 p-2.5 rounded-lg border ${
              result.success
                ? 'border-emerald-500/20 bg-emerald-500/[0.06] text-emerald-400'
                : 'border-red-500/20 bg-red-500/[0.06] text-red-400'
            }`}
          >
            {result.success ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
            <p className="text-[11px] font-mono font-bold">{result.message}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active loans */}
      {activeLoans.length > 0 && (
        <>
          <SectionHeader label="Emprestimos Ativos" color="amber" />
          <div className="space-y-2">
            {activeLoans.map((loan) => (
              <LoanCard key={loan.id} loan={loan} />
            ))}
          </div>
        </>
      )}

      {/* History */}
      {paidLoans.length > 0 && (
        <>
          <SectionHeader label="Historico" color="emerald" />
          <div className="space-y-1.5">
            {paidLoans.slice(0, 5).map((loan) => (
              <LoanCard key={loan.id} loan={loan} compact />
            ))}
          </div>
        </>
      )}

      {/* Refresh */}
      <div className="flex justify-end pt-1">
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-1 text-[9px] font-mono text-zinc-500 hover:text-zinc-400 transition-colors"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </button>
      </div>
    </motion.div>
  )
}

function LoanCard({ loan, compact }: { loan: InterbankLoan; compact?: boolean }) {
  const isOvernight = loan.loan_type === 'overnight'
  const isActive = loan.status === 'active'
  const borderColor = isOvernight ? 'border-red-500/15' : 'border-cyan-500/15'
  const bgColor = isOvernight ? 'bg-red-500/[0.03]' : 'bg-cyan-500/[0.03]'

  if (compact) {
    return (
      <div className={`flex items-center justify-between p-2 rounded-lg ${bgColor} border ${borderColor}`}>
        <div className="flex items-center gap-2">
          {isOvernight ? <Zap className="w-3 h-3 text-red-400" /> : <Landmark className="w-3 h-3 text-cyan-400" />}
          <span className="text-[10px] font-mono text-zinc-400">
            {isOvernight ? 'Overnight' : `Manual ${loan.term_days}d`}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-mono text-zinc-500">{formatMoney(loan.original_amount)}</span>
          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400">QUITADO</span>
        </div>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={`p-3 rounded-lg ${bgColor} border ${borderColor}`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {isOvernight
            ? <Zap className="w-3.5 h-3.5 text-red-400" />
            : <Landmark className="w-3.5 h-3.5 text-cyan-400" />
          }
          <span className={`text-[10px] font-mono font-bold uppercase tracking-wider ${isOvernight ? 'text-red-400' : 'text-cyan-400'}`}>
            {isOvernight ? 'Overnight' : 'Manual'}
          </span>
          <span className="text-[10px] font-mono font-bold text-amber-400">
            {loan.interest_rate.toFixed(1)}% a.a.
          </span>
        </div>
        {isActive && (
          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/15">
            ATIVO
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <p className="text-[9px] font-mono text-zinc-500">Saldo devedor</p>
          <p className={`text-[11px] font-mono font-bold ${isOvernight ? 'text-red-300' : 'text-cyan-300'}`}>
            {formatMoney(loan.remaining_amount)}
          </p>
        </div>
        {!isOvernight && (
          <div>
            <p className="text-[9px] font-mono text-zinc-500">Parcela/dia</p>
            <p className="text-[11px] font-mono font-bold text-zinc-300">{formatMoney(loan.daily_payment)}</p>
          </div>
        )}
        <div>
          <p className="text-[9px] font-mono text-zinc-500">{isOvernight ? 'Juros acum.' : 'Dias rest.'}</p>
          <p className="text-[11px] font-mono font-bold text-amber-300">
            {isOvernight ? formatMoney(loan.total_interest_paid) : `${loan.days_remaining}d`}
          </p>
        </div>
      </div>
    </motion.div>
  )
}
