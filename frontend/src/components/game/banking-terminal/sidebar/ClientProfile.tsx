'use client'

import { motion } from 'framer-motion'
import {
  Fingerprint, DollarSign, Activity, Heart,
  ShieldCheck, Brain, CalendarDays,
} from 'lucide-react'
import type { Client } from '@/lib/types'
import { formatDocument, getClientDocument, getClientDocumentLabel, getClientFinancialLabel, getClientFinancialValue } from '@/lib/utils'
import {
  ClientAvatar,
  DataCell,
  ScoreBar,
  SectionHeader,
  formatMoney,
  getRiskConfig,
} from '@/components/game/computer-screen/ComputerScreenShell'

interface ClientProfileProps {
  client: Client
}

const PERSONALITY_CONFIG: Record<string, { label: string; color: string }> = {
  receptivo: { label: 'Receptivo', color: '#10b981' },
  cauteloso: { label: 'Cauteloso', color: '#f59e0b' },
  impaciente: { label: 'Impaciente', color: '#ef4444' },
  desconfiado: { label: 'Desconfiado', color: '#8b5cf6' },
  fiel: { label: 'Fiel', color: '#0ea5e9' },
}

export function ClientProfile({ client }: ClientProfileProps) {
  const risk = getRiskConfig(client.risk_profile)
  const personality = client.personality ? PERSONALITY_CONFIG[client.personality] : null

  const relationshipMonths = client.relationship_start
    ? Math.max(1, Math.floor((Date.now() - new Date(client.relationship_start).getTime()) / (1000 * 60 * 60 * 24 * 30)))
    : null

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.35 }}
      className="flex flex-col gap-4 p-3"
    >
      {/* Avatar + Name */}
      <div className="flex flex-col items-center gap-2 py-3">
        <ClientAvatar name={client.name} riskProfile={client.risk_profile} size={72} />
        <div className="text-center">
          <h3 className="text-[14px] font-mono font-black text-foreground leading-tight truncate max-w-[240px]">
            {client.name}
          </h3>
          <div className="flex items-center justify-center gap-1.5 mt-1">
            <Fingerprint className="w-3 h-3 text-muted-foreground/50" />
            <span className="text-[10px] font-mono text-muted-foreground/60">
              {getClientDocument(client) ? `${getClientDocumentLabel(client)} ${formatDocument(getClientDocument(client))}` : `Sem ${getClientDocumentLabel(client)}`}
            </span>
          </div>
        </div>
      </div>

      {/* Badges */}
      <div className="flex items-center justify-center gap-1.5 flex-wrap">
        {/* Risk badge */}
        <span
          className="px-2 py-0.5 rounded text-[8px] font-bold font-mono uppercase tracking-wider border"
          style={{
            backgroundColor: `${risk.color}10`,
            color: risk.color,
            borderColor: `${risk.color}15`,
          }}
        >
          {risk.label} Risco
        </span>

        {/* Client status badge */}
        {client.is_bank_client ? (
          <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/10 text-[8px] font-bold font-mono text-cyan-400 border border-cyan-500/10">
            <ShieldCheck className="w-2.5 h-2.5" /> Cliente
          </span>
        ) : (
          <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-violet-500/10 text-[8px] font-bold font-mono text-violet-400 border border-violet-500/10">
            Novo
          </span>
        )}

        {/* Personality badge */}
        {personality && (
          <span
            className="flex items-center gap-1 px-2 py-0.5 rounded text-[8px] font-bold font-mono border"
            style={{
              backgroundColor: `${personality.color}10`,
              color: personality.color,
              borderColor: `${personality.color}15`,
            }}
          >
            <Brain className="w-2.5 h-2.5" />
            {personality.label}
          </span>
        )}
      </div>

      {/* Data Grid */}
      <div>
        <SectionHeader label="Dados" color="emerald" />
        <div className="grid grid-cols-2 gap-1 rounded-lg overflow-hidden border border-emerald-500/10">
          <DataCell
            label={getClientFinancialLabel(client)}
            value={formatMoney(getClientFinancialValue(client))}
            icon={DollarSign}
            color="#10b981"
          />
          <DataCell
            label="Score Interno"
            value={client.internal_score}
            icon={Activity}
            color="#0ea5e9"
          />
          <DataCell
            label="Score Serasim"
            value={client.serasim_score ?? '---'}
            icon={ShieldCheck}
            color="#8b5cf6"
          />
          <DataCell
            label="Score Credito"
            value={client.credit_score}
            icon={Activity}
            color="#f59e0b"
          />
        </div>
      </div>

      {/* Behavioral Score */}
      {client.behavioral_score != null && (
        <div>
          <SectionHeader label="Score Comportamental" color="cyan" />
          <div className="px-1">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] font-mono text-muted-foreground/60">
                Score
              </span>
              <span className={`text-[11px] font-mono font-bold tabular-nums ${
                client.behavioral_score >= 700 ? 'text-emerald-400' :
                client.behavioral_score >= 400 ? 'text-yellow-400' : 'text-red-400'
              }`}>
                {Math.round(client.behavioral_score)}/1000
              </span>
            </div>
            <ScoreBar value={client.behavioral_score} max={1000} height="h-2" />
            <div className="grid grid-cols-2 gap-1 mt-2 text-[8px] font-mono text-muted-foreground/50">
              {client.on_time_payments != null && (
                <span>Pgtos em dia: {client.on_time_payments}</span>
              )}
              {client.late_payments_count != null && client.late_payments_count > 0 && (
                <span className="text-red-400/60">Atrasos: {client.late_payments_count}</span>
              )}
              {client.income_commitment_ratio != null && (
                <span>Comprometimento: {(client.income_commitment_ratio * 100).toFixed(0)}%</span>
              )}
              {client.products_count != null && (
                <span>Produtos: {client.products_count}</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Satisfaction */}
      <div>
        <SectionHeader label="Satisfacao" color="emerald" />
        <div className="px-1">
          <div className="flex items-center justify-between mb-1">
            <span className="flex items-center gap-1 text-[9px] font-mono text-muted-foreground/60">
              <Heart className="w-3 h-3 text-rose-400/60" />
              Nivel
            </span>
            <span className="text-[11px] font-mono font-bold text-foreground tabular-nums">
              {client.satisfaction}/100
            </span>
          </div>
          <ScoreBar value={client.satisfaction} max={100} height="h-2" />
        </div>
      </div>

      {/* Relationship time */}
      {relationshipMonths && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-500/[0.04] border border-emerald-500/10">
          <CalendarDays className="w-3.5 h-3.5 text-emerald-400/50 shrink-0" />
          <div>
            <p className="text-[8px] font-mono uppercase tracking-[0.15em] text-emerald-400/50">
              Relacionamento
            </p>
            <p className="text-[11px] font-mono font-bold text-emerald-300">
              {relationshipMonths} {relationshipMonths === 1 ? 'mes' : 'meses'}
            </p>
          </div>
        </div>
      )}
    </motion.div>
  )
}
