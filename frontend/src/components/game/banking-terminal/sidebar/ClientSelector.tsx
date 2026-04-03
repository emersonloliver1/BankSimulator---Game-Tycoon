'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users, Briefcase, Loader2,
  DollarSign, Activity, Brain, XCircle, ArrowLeft,
} from 'lucide-react'
import { useGameStore } from '@/lib/store'
import type { Client, PortfolioClient } from '@/lib/types'
import { formatMoney } from '@/components/game/computer-screen/ComputerScreenShell'
import { PortfolioOpportunitiesPanel } from './PortfolioOpportunitiesPanel'
import { SidebarGridMenu } from './SidebarGridMenu'
import { CATEGORIES, type CategoryKey } from './filters'

interface ClientSelectorProps {
  onSelectClient: (client: Client, source: 'queue' | 'portfolio') => void
}

const PERSONALITY_COLORS: Record<string, string> = {
  receptivo: '#10b981',
  cauteloso: '#f59e0b',
  impaciente: '#ef4444',
  desconfiado: '#8b5cf6',
  fiel: '#0ea5e9',
}

type SidebarView = 'grid' | 'filtered-list'

function portfolioClientToClient(client: PortfolioClient): Client {
  return {
    id: client.id,
    name: client.name,
    person_type: client.person_type,
    cpf: client.cpf,
    cnpj: client.cnpj,
    income: client.income,
    monthly_revenue: client.monthly_revenue,
    credit_score: client.credit_score,
    internal_score: client.internal_score,
    serasim_score: client.serasim_score,
    risk_profile: client.risk_profile,
    satisfaction: client.satisfaction,
    personality: client.personality as Client['personality'],
    is_bank_client: client.is_bank_client,
    relationship_start: client.relationship_start,
    company_legal_name: client.company_legal_name,
    trade_name: client.trade_name,
    company_size: client.company_size,
    demand_type: 'deposit',
    demand_details: {},
    status: 'waiting',
    patience: 100,
  }
}

export function ClientSelector({ onSelectClient }: ClientSelectorProps) {
  const portfolioClients = useGameStore((s) => s.portfolioClients)
  const loadPortfolioClients = useGameStore((s) => s.loadPortfolioClients)
  const closeBankingTerminal = useGameStore((s) => s.closeBankingTerminal)
  const sessionId = useGameStore((s) => s.session?.id ?? null)

  const [portfolioLoaded, setPortfolioLoaded] = useState(() => portfolioClients.length > 0)
  const [view, setView] = useState<SidebarView>('grid')
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey | null>(null)
  const loadAttemptedRef = useRef(false)
  const shouldLoadPortfolio = portfolioClients.length === 0
  const portfolioLoading = shouldLoadPortfolio && !portfolioLoaded

  useEffect(() => {
    let active = true
    if (shouldLoadPortfolio && !loadAttemptedRef.current) {
      loadAttemptedRef.current = true
      Promise.resolve(loadPortfolioClients()).finally(() => {
        if (active) setPortfolioLoaded(true)
      })
    }
    return () => {
      active = false
    }
  }, [shouldLoadPortfolio, loadPortfolioClients])

  const filteredClients = useMemo(() => {
    if (!selectedCategory) return portfolioClients
    const cat = CATEGORIES.find((c) => c.key === selectedCategory)
    return cat ? cat.filter(portfolioClients) : portfolioClients
  }, [portfolioClients, selectedCategory])

  const categoryLabel = useMemo(() => {
    if (!selectedCategory) return ''
    return CATEGORIES.find((c) => c.key === selectedCategory)?.label ?? ''
  }, [selectedCategory])

  function handleSelectCategory(key: CategoryKey) {
    setSelectedCategory(key)
    setView('filtered-list')
  }

  function handleBack() {
    setView('grid')
    setSelectedCategory(null)
  }

  if (portfolioLoading) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center justify-center gap-1.5 px-3 py-2 border-b border-emerald-500/[0.08]">
          <Briefcase className="w-3 h-3 text-emerald-400" />
          <span className="text-[9px] font-mono font-bold uppercase tracking-[0.15em] text-emerald-400">
            Carteira
          </span>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center py-8 gap-2">
          <Loader2 className="w-5 h-5 text-emerald-400 animate-spin" />
          <span className="text-[9px] font-mono text-muted-foreground/50">Carregando carteira...</span>
        </div>
        <CloseButton onClick={closeBankingTerminal} />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <AnimatePresence mode="wait">
        {view === 'grid' ? (
          <motion.div
            key="grid"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="flex-1 min-h-0"
          >
            <SidebarGridMenu
              clients={portfolioClients}
              onSelectCategory={handleSelectCategory}
            />
          </motion.div>
        ) : (
          <motion.div
            key="list"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.2 }}
            className="flex-1 min-h-0 flex flex-col"
          >
            {selectedCategory === 'offer_potential' && sessionId ? (
              <PortfolioOpportunitiesPanel
                sessionId={sessionId}
                onBack={handleBack}
                onSelectClient={onSelectClient}
              />
            ) : (
              <>
                {/* Header with back button */}
                <div className="flex items-center gap-1.5 px-2 py-2 border-b border-emerald-500/[0.08]">
                  <motion.button
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={handleBack}
                    className="w-6 h-6 rounded flex items-center justify-center hover:bg-emerald-500/10 transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-emerald-400" />
                  </motion.button>
                  <span className="text-[9px] font-mono font-bold uppercase tracking-[0.12em] text-emerald-400">
                    {categoryLabel} ({filteredClients.length})
                  </span>
                </div>

                {/* Client list */}
                <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-2 space-y-1.5">
                  {filteredClients.length === 0 ? (
                    <EmptyState text="Nenhum cliente nesta categoria" />
                  ) : (
                    filteredClients.map((client, i) => (
                      <PortfolioClientCard
                        key={client.id}
                        client={client}
                        index={i}
                        onClick={() => onSelectClient(portfolioClientToClient(client), 'portfolio')}
                      />
                    ))
                  )}
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom: Close button */}
      <CloseButton onClick={closeBankingTerminal} />
    </div>
  )
}

// ===================================================================
// Sub-components
// ===================================================================

function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <div className="p-2 border-t border-emerald-500/[0.08]">
      <motion.button
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
        onClick={onClick}
        className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/15 text-red-400 hover:bg-red-500/15 hover:border-red-500/25 transition-all text-[10px] font-mono font-bold uppercase tracking-[0.12em]"
      >
        <XCircle className="w-3.5 h-3.5" />
        Encerrar Atendimento
      </motion.button>
    </div>
  )
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 gap-2">
      <Users className="w-5 h-5 text-muted-foreground/30" />
      <span className="text-[9px] font-mono text-muted-foreground/40">{text}</span>
    </div>
  )
}

function PortfolioClientCard({
  client,
  index,
  onClick,
}: {
  client: PortfolioClient
  index: number
  onClick: () => void
}) {
  const personalityColor = client.personality ? PERSONALITY_COLORS[client.personality] || '#10b981' : '#10b981'

  return (
    <motion.button
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04, duration: 0.2 }}
      onClick={onClick}
      className="w-full text-left p-2.5 rounded-lg border border-game-border/40 bg-card/50 hover:bg-card/80 hover:border-cyan-500/20 transition-all"
    >
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-md flex items-center justify-center bg-cyan-500/10 border border-cyan-500/10 shrink-0">
          <Briefcase className="w-3.5 h-3.5 text-cyan-400/70" />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-mono font-bold text-foreground/90 truncate leading-tight">
            {client.name}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="flex items-center gap-0.5 text-[8px] font-mono text-muted-foreground/50">
              <DollarSign className="w-2.5 h-2.5" />
              {formatMoney(client.income)}
            </span>
            <span className="flex items-center gap-0.5 text-[8px] font-mono text-muted-foreground/50">
              <Activity className="w-2.5 h-2.5" />
              {client.internal_score}
            </span>
          </div>
        </div>

        {/* Personality badge */}
        {client.personality && (
          <span
            className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[7px] font-mono font-bold border shrink-0"
            style={{
              backgroundColor: `${personalityColor}10`,
              color: personalityColor,
              borderColor: `${personalityColor}15`,
            }}
          >
            <Brain className="w-2 h-2" />
            {client.personality}
          </span>
        )}
      </div>
    </motion.button>
  )
}
