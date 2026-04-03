'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Search, Loader2, AlertTriangle, ShieldCheck,
  Clock, FileSearch, DollarSign, XCircle,
  CheckCircle2,
} from 'lucide-react'
import { api } from '@/lib/api'
import { useGameStore } from '@/lib/store'
import type { Client, SerasimData } from '@/lib/types'
import { SERASIM_GRADE_COLORS } from '@/lib/types'
import {
  SectionHeader,
  ActionButton,
  formatMoney,
  getGradeLetter,
  getScoreColor,
} from '@/components/game/computer-screen/ComputerScreenShell'

interface SerasimTabProps {
  client: Client
  sessionId: number
}

export function SerasimTab({ client, sessionId }: SerasimTabProps) {
  const addNotification = useGameStore((s) => s.addNotification)
  const [serasimData, setSerasimData] = useState<SerasimData | null>(client.serasim_data || null)
  const [loading, setLoading] = useState(false)
  const [consultCost, setConsultCost] = useState<number | null>(null)

  async function handleConsult() {
    setLoading(true)
    try {
      const result = await api.consultSerasim(sessionId, client.id)
      setSerasimData({
        score: result.score,
        grade: result.grade,
        debts: result.debts,
        credit_history_months: result.credit_history_months,
        recent_queries: result.recent_queries,
        is_negative: result.is_negative,
      })
      setConsultCost(result.consultation_cost)
      addNotification('info', `Consulta Serasim: R$ ${result.consultation_cost.toFixed(2)}`)
    } catch {
      addNotification('error', 'Erro ao consultar Serasim')
    } finally {
      setLoading(false)
    }
  }

  // Not yet consulted
  if (!serasimData) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="flex flex-col items-center justify-center py-16 gap-5"
      >
        <motion.div
          className="w-16 h-16 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center"
          animate={{ boxShadow: ['0 0 20px rgba(139,92,246,0.05)', '0 0 30px rgba(139,92,246,0.15)', '0 0 20px rgba(139,92,246,0.05)'] }}
          transition={{ repeat: Infinity, duration: 3 }}
        >
          <FileSearch className="w-8 h-8 text-violet-400/70" />
        </motion.div>

        <div className="text-center space-y-1">
          <p className="text-[13px] font-mono font-bold text-foreground/80">
            Consulta Serasim
          </p>
          <p className="text-[10px] font-mono text-muted-foreground/50 max-w-[280px]">
            Consulte o score, historico de credito e situacao cadastral do cliente no Serasim
          </p>
        </div>

        <div className="w-full max-w-[250px]">
          <ActionButton
            onClick={handleConsult}
            label="Consultar Serasim"
            icon={Search}
            variant="primary"
            loading={loading}
          />
        </div>

        <p className="text-[8px] font-mono text-muted-foreground/40 flex items-center gap-1">
          <DollarSign className="w-3 h-3" />
          Custo sera debitado do capital do banco
        </p>
      </motion.div>
    )
  }

  // Data available
  const grade = serasimData.grade || getGradeLetter(serasimData.score)
  const gradeColor = SERASIM_GRADE_COLORS[grade] || '#10b981'
  const scoreColor = getScoreColor(serasimData.score, 1000)
  const pct = Math.min(100, (serasimData.score / 1000) * 100)

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      {/* Score Display */}
      <div className="flex flex-col items-center gap-4 py-4">
        {/* Circular Score Gauge */}
        <div className="relative w-32 h-32">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 128 128">
            <circle
              cx="64" cy="64" r="56"
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              className="text-game-border/20"
            />
            <motion.circle
              cx="64" cy="64" r="56"
              fill="none"
              stroke={scoreColor}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 56}`}
              initial={{ strokeDashoffset: 2 * Math.PI * 56 }}
              animate={{ strokeDashoffset: 2 * Math.PI * 56 * (1 - pct / 100) }}
              transition={{ duration: 1.2, ease: 'easeOut' }}
              style={{ filter: `drop-shadow(0 0 8px ${scoreColor}40)` }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <motion.span
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
              className="text-3xl font-mono font-black tabular-nums"
              style={{ color: scoreColor }}
            >
              {serasimData.score}
            </motion.span>
            <span className="text-[8px] font-mono text-muted-foreground/50 uppercase tracking-wider">
              de 1000
            </span>
          </div>
        </div>

        {/* Grade Badge */}
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.5, type: 'spring', stiffness: 300 }}
          className="flex items-center gap-2 px-4 py-2 rounded-full border"
          style={{
            backgroundColor: `${gradeColor}10`,
            borderColor: `${gradeColor}25`,
            boxShadow: `0 0 20px ${gradeColor}10`,
          }}
        >
          <ShieldCheck className="w-4 h-4" style={{ color: gradeColor }} />
          <span className="text-[14px] font-mono font-black uppercase tracking-wider" style={{ color: gradeColor }}>
            Grade {grade}
          </span>
        </motion.div>

        {/* Negativado badge */}
        {serasimData.is_negative && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20"
          >
            <XCircle className="w-4 h-4 text-red-400" />
            <span className="text-[11px] font-mono font-bold text-red-400 uppercase tracking-wider">
              Negativado
            </span>
          </motion.div>
        )}
      </div>

      {/* Details Grid */}
      <div>
        <SectionHeader label="Detalhes" color="violet" />
        <div className="grid grid-cols-3 gap-3">
          <DetailCard
            icon={Clock}
            label="Historico"
            value={`${serasimData.credit_history_months} meses`}
            color="#8b5cf6"
          />
          <DetailCard
            icon={FileSearch}
            label="Consultas Recentes"
            value={String(serasimData.recent_queries)}
            color="#0ea5e9"
          />
          <DetailCard
            icon={AlertTriangle}
            label="Dividas"
            value={String(serasimData.debts?.length ?? 0)}
            color={serasimData.debts?.length ? '#ef4444' : '#10b981'}
          />
        </div>
      </div>

      {/* Debts */}
      {serasimData.debts && serasimData.debts.length > 0 && (
        <div>
          <SectionHeader label="Dividas Registradas" color="red" />
          <div className="space-y-2">
            {serasimData.debts.map((debt, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.1 + i * 0.08 }}
                className="flex items-center justify-between p-3 rounded-lg bg-red-500/[0.04] border border-red-500/10"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-md flex items-center justify-center bg-red-500/10">
                    <DollarSign className="w-3.5 h-3.5 text-red-400/70" />
                  </div>
                  <div>
                    <p className="text-[10px] font-mono font-bold text-foreground/80">
                      {debt.bank}
                    </p>
                    <p className="text-[8px] font-mono text-muted-foreground/50 uppercase">
                      {debt.status}
                    </p>
                  </div>
                </div>
                <span className="text-[12px] font-mono font-black text-red-400 tabular-nums">
                  {formatMoney(debt.amount)}
                </span>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Consultation cost */}
      {consultCost !== null && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <DollarSign className="w-3 h-3 text-amber-400/50" />
          <span className="text-[9px] font-mono text-amber-400/50">
            Custo da consulta: {formatMoney(consultCost)}
          </span>
        </div>
      )}
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// DetailCard
// ═══════════════════════════════════════════════════════════════════

function DetailCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: typeof Clock
  label: string
  value: string
  color: string
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center gap-2 p-3 rounded-lg border"
      style={{
        backgroundColor: `${color}06`,
        borderColor: `${color}12`,
      }}
    >
      <Icon className="w-4 h-4" style={{ color: `${color}80` }} />
      <span className="text-[14px] font-mono font-black tabular-nums" style={{ color }}>
        {value}
      </span>
      <span className="text-[7px] font-mono uppercase tracking-[0.15em] text-muted-foreground/50 text-center">
        {label}
      </span>
    </motion.div>
  )
}
