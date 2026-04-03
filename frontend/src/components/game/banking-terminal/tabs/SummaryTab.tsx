'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Activity, Heart, ShieldCheck, AlertTriangle,
  CreditCard, HandCoins, Shield, CalendarDays,
  TrendingUp, Wallet,
} from 'lucide-react'
import { api } from '@/lib/api'
import type { Client } from '@/lib/types'
import {
  DataCell,
  ScoreBar,
  SectionHeader,
  formatMoney,
  getScoreColor,
  getRiskConfig,
} from '@/components/game/computer-screen/ComputerScreenShell'

interface SummaryTabProps {
  client: Client
  sessionId: number
}

export function SummaryTab({ client, sessionId }: SummaryTabProps) {
  const risk = getRiskConfig(client.risk_profile)

  // Fetch product counts from API
  const [cardsCount, setCardsCount] = useState(0)
  const [loansCount, setLoansCount] = useState(0)

  useEffect(() => {
    Promise.all([
      api.getLoanPortfolioLoans(sessionId).catch(() => ({ loans: [] })),
      api.getLoanPortfolioCards(sessionId).catch(() => ({ cards: [] })),
    ]).then(([loansData, cardsData]) => {
      setLoansCount(loansData.loans.filter((l) => l.client_id === client.id).length)
      setCardsCount(cardsData.cards.filter((c) => c.client_id === client.id).length)
    })
  }, [sessionId, client.id])

  const accountsCount = client.accounts?.length ?? 0
  const insuranceCount = 0 // Insurance tracked separately

  // Relationship duration
  const relationshipMonths = client.relationship_start
    ? Math.max(1, Math.floor((Date.now() - new Date(client.relationship_start).getTime()) / (1000 * 60 * 60 * 24 * 30)))
    : null

  // Alerts
  const alerts: { text: string; color: string; icon: typeof AlertTriangle }[] = []
  if (client.risk_profile === 'high') {
    alerts.push({ text: 'Cliente de alto risco', color: '#ef4444', icon: AlertTriangle })
  }
  if (client.satisfaction < 40) {
    alerts.push({ text: 'Satisfacao baixa - atencao redobrada', color: '#f59e0b', icon: Heart })
  }
  if (client.credit_score < 300) {
    alerts.push({ text: 'Score de credito critico', color: '#ef4444', icon: Activity })
  }
  if (!client.is_bank_client) {
    alerts.push({ text: 'Cliente nao cadastrado - oportunidade de abertura', color: '#0ea5e9', icon: ShieldCheck })
  }
  if (client.serasim_data?.is_negative) {
    alerts.push({ text: 'Negativado no Serasim', color: '#ef4444', icon: AlertTriangle })
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      {/* Relationship Overview */}
      <div>
        <SectionHeader label="Visao Geral" color="emerald" />
        <div className="grid grid-cols-3 gap-1 rounded-lg overflow-hidden border border-emerald-500/10">
          <DataCell
            label="Status"
            value={client.is_bank_client ? 'Cliente Ativo' : 'Prospect'}
            icon={ShieldCheck}
            color={client.is_bank_client ? '#10b981' : '#8b5cf6'}
          />
          <DataCell
            label="Renda Mensal"
            value={formatMoney(client.income)}
            icon={Wallet}
            color="#10b981"
          />
          <DataCell
            label="Perfil de Risco"
            value={risk.label}
            icon={Activity}
            color={risk.color}
          />
          {relationshipMonths && (
            <DataCell
              label="Relacionamento"
              value={`${relationshipMonths} ${relationshipMonths === 1 ? 'mes' : 'meses'}`}
              icon={CalendarDays}
              color="#0ea5e9"
              mono={false}
            />
          )}
          {client.relationship_start && (
            <DataCell
              label="Cliente Desde"
              value={new Date(client.relationship_start).toLocaleDateString('pt-BR')}
              icon={CalendarDays}
              color="#0ea5e9"
            />
          )}
        </div>
      </div>

      {/* Products Count Grid */}
      <div>
        <SectionHeader label="Produtos Contratados" color="cyan" />
        <div className="grid grid-cols-4 gap-2">
          <ProductCountCard icon={Wallet} label="Contas" count={accountsCount} color="#10b981" />
          <ProductCountCard icon={CreditCard} label="Cartoes" count={cardsCount} color="#f43f5e" />
          <ProductCountCard icon={HandCoins} label="Emprestimos" count={loansCount} color="#f59e0b" />
          <ProductCountCard icon={Shield} label="Seguros" count={insuranceCount} color="#06b6d4" />
        </div>
      </div>

      {/* Score Overview - 3 Gauges */}
      <div>
        <SectionHeader label="Scores" color="violet" />
        <div className="grid grid-cols-3 gap-3">
          <ScoreGauge
            label="Interno"
            value={client.internal_score}
            max={100}
            color={getScoreColor(client.internal_score, 100)}
          />
          <ScoreGauge
            label="Serasim"
            value={client.serasim_score ?? 0}
            max={1000}
            color={client.serasim_score ? getScoreColor(client.serasim_score, 1000) : '#52525b'}
            unavailable={!client.serasim_score}
          />
          <ScoreGauge
            label="Credito"
            value={client.credit_score}
            max={1000}
            color={getScoreColor(client.credit_score, 1000)}
          />
        </div>
      </div>

      {/* Satisfaction */}
      <div>
        <SectionHeader label="Satisfacao" color="rose" />
        <div className="p-3 rounded-lg bg-card/60 border border-game-border/30">
          <div className="flex items-center justify-between mb-2">
            <span className="flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground/60">
              <Heart className="w-3 h-3 text-rose-400/60" />
              Nivel de Satisfacao
            </span>
            <span className="text-[13px] font-mono font-bold text-foreground tabular-nums">
              {client.satisfaction}/100
            </span>
          </div>
          <ScoreBar value={client.satisfaction} max={100} height="h-3" />
        </div>
      </div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div>
          <SectionHeader label="Alertas" color="amber" />
          <div className="space-y-2">
            {alerts.map((alert, i) => {
              const Icon = alert.icon
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.08 }}
                  className="flex items-center gap-3 p-3 rounded-lg border"
                  style={{
                    backgroundColor: `${alert.color}08`,
                    borderColor: `${alert.color}15`,
                  }}
                >
                  <Icon className="w-4 h-4 shrink-0" style={{ color: alert.color }} />
                  <span className="text-[10px] font-mono" style={{ color: `${alert.color}cc` }}>
                    {alert.text}
                  </span>
                </motion.div>
              )
            })}
          </div>
        </div>
      )}
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// Sub-components
// ═══════════════════════════════════════════════════════════════════

function ProductCountCard({
  icon: Icon,
  label,
  count,
  color,
}: {
  icon: typeof Wallet
  label: string
  count: number
  color: string
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center gap-1.5 p-3 rounded-lg border"
      style={{
        backgroundColor: `${color}06`,
        borderColor: `${color}12`,
      }}
    >
      <Icon className="w-4 h-4" style={{ color: `${color}80` }} />
      <span className="text-[16px] font-mono font-black" style={{ color }}>
        {count}
      </span>
      <span className="text-[8px] font-mono uppercase tracking-[0.15em] text-muted-foreground/50">
        {label}
      </span>
    </motion.div>
  )
}

function ScoreGauge({
  label,
  value,
  max,
  color,
  unavailable = false,
}: {
  label: string
  value: number
  max: number
  color: string
  unavailable?: boolean
}) {
  const pct = unavailable ? 0 : Math.min(100, (value / max) * 100)

  return (
    <div className="flex flex-col items-center gap-2 p-3 rounded-lg bg-card/60 border border-game-border/30">
      {/* Circular gauge */}
      <div className="relative w-14 h-14">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 56 56">
          <circle cx="28" cy="28" r="24" fill="none" stroke="currentColor" strokeWidth="4" className="text-game-border/30" />
          <motion.circle
            cx="28"
            cy="28"
            r="24"
            fill="none"
            stroke={color}
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 24}`}
            initial={{ strokeDashoffset: 2 * Math.PI * 24 }}
            animate={{ strokeDashoffset: 2 * Math.PI * 24 * (1 - pct / 100) }}
            transition={{ duration: 1, ease: 'easeOut' }}
            style={{ filter: `drop-shadow(0 0 4px ${color}40)` }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-[11px] font-mono font-black tabular-nums" style={{ color }}>
            {unavailable ? '---' : value}
          </span>
        </div>
      </div>
      <span className="text-[8px] font-mono uppercase tracking-[0.15em] text-muted-foreground/60">
        {label}
      </span>
      {unavailable && (
        <span className="text-[7px] font-mono text-muted-foreground/40">Nao consultado</span>
      )}
    </div>
  )
}
