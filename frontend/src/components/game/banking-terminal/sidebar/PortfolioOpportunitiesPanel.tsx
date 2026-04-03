'use client'

import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  BadgeDollarSign,
  Briefcase,
  ChevronRight,
  CircleAlert,
  Gauge,
  Loader2,
  ShieldAlert,
  Sparkles,
  Target,
} from 'lucide-react'
import { api } from '@/lib/api'
import type { Client } from '@/lib/types'
import { PRODUCT_TYPE_LABELS } from '@/lib/types'
import type {
  OpportunitySort,
  PortfolioOpportunityItem,
} from '@/lib/portfolio-opportunities'
import { formatMoney } from '@/components/game/computer-screen/ComputerScreenShell'

interface PortfolioOpportunitiesPanelProps {
  sessionId: number
  onBack: () => void
  onSelectClient: (client: Client, source: 'queue' | 'portfolio') => void
}

const SORT_OPTIONS: Array<{ value: OpportunitySort; label: string }> = [
  { value: 'balanced', label: 'Equilibrado' },
  { value: 'conversion', label: 'Maior chance' },
  { value: 'revenue', label: 'Maior retorno' },
]

const RISK_STYLES = {
  baixo: { label: 'Risco baixo', color: '#34d399' },
  medio: { label: 'Risco medio', color: '#f59e0b' },
  alto: { label: 'Risco alto', color: '#f87171' },
} as const

function mapPortfolioClientToClient(item: PortfolioOpportunityItem['client']): Client {
  return {
    id: item.id,
    name: item.name,
    person_type: item.person_type,
    cpf: item.cpf,
    cnpj: item.cnpj,
    income: item.income,
    monthly_revenue: item.monthly_revenue,
    credit_score: item.credit_score,
    internal_score: item.internal_score,
    serasim_score: item.serasim_score,
    risk_profile: item.risk_profile,
    satisfaction: item.satisfaction,
    personality: item.personality as Client['personality'],
    is_bank_client: item.is_bank_client,
    relationship_start: item.relationship_start,
    company_legal_name: item.company_legal_name,
    trade_name: item.trade_name,
    company_size: item.company_size,
    demand_type: 'deposit',
    demand_details: {},
    status: 'waiting',
    patience: 100,
  }
}

export function PortfolioOpportunitiesPanel({
  sessionId,
  onBack,
  onSelectClient,
}: PortfolioOpportunitiesPanelProps) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sortBy, setSortBy] = useState<OpportunitySort>('balanced')
  const [opportunities, setOpportunities] = useState<PortfolioOpportunityItem[]>([])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)

    api.getPortfolioOpportunities(sessionId)
      .then((response) => {
        if (active) setOpportunities(response.opportunities)
      })
      .catch(() => {
        if (active) setError('Nao foi possivel carregar as oportunidades da carteira.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [sessionId])

  const sortedOpportunities = useMemo(() => {
    const items = [...opportunities]
    items.sort((a, b) => {
      if (sortBy === 'conversion') {
        return b.conversion_chance - a.conversion_chance || b.expected_commission - a.expected_commission
      }
      if (sortBy === 'revenue') {
        return b.expected_commission - a.expected_commission || b.conversion_chance - a.conversion_chance
      }
      return b.opportunity_score - a.opportunity_score || b.expected_commission - a.expected_commission
    })
    return items
  }, [opportunities, sortBy])

  const summary = useMemo(() => {
    const totalCommission = sortedOpportunities.reduce((acc, item) => acc + item.expected_commission, 0)
    const avgChance = sortedOpportunities.length > 0
      ? sortedOpportunities.reduce((acc, item) => acc + item.conversion_chance, 0) / sortedOpportunities.length
      : 0

    return {
      total: sortedOpportunities.length,
      totalCommission,
      avgChance,
    }
  }, [sortedOpportunities])

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="border-b border-violet-400/15 bg-[linear-gradient(180deg,rgba(88,28,135,0.28),rgba(15,23,42,0.08))]">
        <div className="flex items-center gap-2 px-2.5 py-2">
          <motion.button
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            onClick={onBack}
            className="w-7 h-7 rounded-md border border-violet-400/15 bg-violet-500/10 flex items-center justify-center hover:bg-violet-500/18 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-violet-300" />
          </motion.button>
          <div className="min-w-0">
            <p className="text-[9px] font-mono font-bold uppercase tracking-[0.18em] text-violet-300">
              Potencial Oferta
            </p>
            <p className="text-[9px] font-mono text-violet-200/55">
              Ranking diario de oportunidades comerciais
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-px bg-violet-400/10">
          <SummaryMetric icon={Target} label="Oportunidades" value={String(summary.total)} />
          <SummaryMetric icon={Gauge} label="Chance media" value={`${Math.round(summary.avgChance * 100)}%`} />
          <SummaryMetric icon={BadgeDollarSign} label="Comissao esp." value={formatMoney(summary.totalCommission)} />
        </div>
      </div>

      <div className="px-2.5 py-2 border-b border-violet-400/10 flex items-center gap-1.5 overflow-x-auto scrollbar-thin">
        {SORT_OPTIONS.map((option) => {
          const active = sortBy === option.value
          return (
            <button
              key={option.value}
              onClick={() => setSortBy(option.value)}
              className={`px-2.5 py-1 rounded-full border text-[8px] font-mono font-bold uppercase tracking-[0.14em] whitespace-nowrap transition-colors ${
                active
                  ? 'text-violet-200 bg-violet-500/15 border-violet-400/25'
                  : 'text-muted-foreground/50 bg-card/40 border-violet-400/10 hover:text-violet-200/80'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-2.5 space-y-2.5">
        {loading && (
          <div className="flex flex-col items-center justify-center py-10 gap-2">
            <Loader2 className="w-5 h-5 text-violet-300 animate-spin" />
            <span className="text-[9px] font-mono text-muted-foreground/50">Montando ranking comercial...</span>
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center justify-center py-10 gap-2 text-center">
            <CircleAlert className="w-5 h-5 text-red-400/70" />
            <span className="text-[9px] font-mono text-red-300/70">{error}</span>
          </div>
        )}

        {!loading && !error && sortedOpportunities.length === 0 && (
          <div className="rounded-xl border border-violet-400/10 bg-violet-500/[0.03] p-4 text-center space-y-2">
            <Sparkles className="w-5 h-5 text-violet-300/55 mx-auto" />
            <p className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-violet-200/70">
              Sem oportunidades fortes agora
            </p>
            <p className="text-[9px] font-mono text-muted-foreground/45">
              A carteira atual nao tem clientes com oferta prioritaria. Vale revisar produtos, satisfacao e relacionamento.
            </p>
          </div>
        )}

        {!loading && !error && sortedOpportunities.map((item, index) => {
          const riskStyle = RISK_STYLES[item.risk_level]
          return (
            <motion.button
              key={`${item.client_id}-${item.top_product.product_id}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.03, duration: 0.22 }}
              onClick={() => onSelectClient(mapPortfolioClientToClient(item.client), 'portfolio')}
              className="w-full text-left rounded-xl border border-violet-400/15 bg-[linear-gradient(180deg,rgba(76,29,149,0.12),rgba(15,23,42,0.16))] hover:border-violet-300/25 transition-all overflow-hidden"
            >
              <div className="px-3 py-3 border-b border-violet-400/10">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg border border-violet-300/15 bg-violet-500/12 flex items-center justify-center shrink-0">
                    <Briefcase className="w-4 h-4 text-violet-200" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[10px] font-mono font-bold uppercase tracking-[0.08em] text-foreground/90 truncate">
                        {item.client_name}
                      </p>
                      <span
                        className="px-1.5 py-0.5 rounded-full border text-[7px] font-mono font-bold uppercase tracking-[0.12em]"
                        style={{
                          color: riskStyle.color,
                          borderColor: `${riskStyle.color}33`,
                          backgroundColor: `${riskStyle.color}14`,
                        }}
                      >
                        {riskStyle.label}
                      </span>
                    </div>
                    <p className="text-[9px] font-mono text-violet-100/55 mt-1">
                      {PRODUCT_TYPE_LABELS[item.top_product.product_type] || item.top_product.product_type} em destaque
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[8px] font-mono uppercase tracking-[0.16em] text-violet-100/45">Score</p>
                    <p className="text-[14px] font-mono font-bold text-violet-200">{item.opportunity_score}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-px bg-violet-400/10">
                <MetricPill label="Chance" value={`${Math.round(item.conversion_chance * 100)}%`} />
                <MetricPill label="Retorno" value={formatMoney(item.expected_commission)} />
                <MetricPill label="Base" value={`${item.products_count} prod.`} />
              </div>

              <div className="px-3 py-3 space-y-2">
                <div>
                  <p className="text-[9px] font-mono font-bold text-violet-100/85">{item.top_product.name}</p>
                  <p className="text-[8px] font-mono text-muted-foreground/50 mt-1">{item.reasoning}</p>
                </div>

                <div className="rounded-lg border border-violet-400/10 bg-black/10 px-2.5 py-2">
                  <p className="text-[7px] font-mono font-bold uppercase tracking-[0.16em] text-violet-200/50">
                    Pista de abordagem
                  </p>
                  <p className="text-[8px] font-mono text-violet-50/72 mt-1">{item.action_hint}</p>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-1.5 text-[8px] font-mono text-violet-100/45">
                    <ShieldAlert className="w-3 h-3" />
                    Abrir cliente no terminal comercial
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-violet-200/70" />
                </div>
              </div>
            </motion.button>
          )
        })}
      </div>
    </div>
  )
}

function SummaryMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Target
  label: string
  value: string
}) {
  return (
    <div className="px-2.5 py-2 bg-black/10">
      <div className="flex items-center gap-1.5 text-violet-100/45">
        <Icon className="w-3 h-3" />
        <span className="text-[7px] font-mono uppercase tracking-[0.14em]">{label}</span>
      </div>
      <p className="mt-1 text-[10px] font-mono font-bold text-violet-100/90 truncate">{value}</p>
    </div>
  )
}

function MetricPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card/60 px-2 py-2">
      <p className="text-[7px] font-mono uppercase tracking-[0.14em] text-muted-foreground/45">{label}</p>
      <p className="mt-1 text-[9px] font-mono font-bold text-foreground/85 truncate">{value}</p>
    </div>
  )
}
