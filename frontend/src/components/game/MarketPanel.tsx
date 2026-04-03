'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { api } from '@/lib/api'
import { useGameStore } from '@/lib/store'
import type { MarketRanking, MarketEvent } from '@/lib/types'

const STRATEGY_LABELS: Record<string, string> = {
  aggressive: 'Agressivo',
  conservative: 'Conservador',
  balanced: 'Equilibrado',
}

const STRATEGY_COLORS: Record<string, string> = {
  aggressive: 'text-red-400',
  conservative: 'text-blue-400',
  balanced: 'text-emerald-400',
}

export default function MarketPanel() {
  const session = useGameStore((s) => s.session)
  const [ranking, setRanking] = useState<MarketRanking | null>(null)
  const [events, setEvents] = useState<MarketEvent[]>([])
  const [tab, setTab] = useState<'ranking' | 'events'>('ranking')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session) return
    setLoading(true)
    Promise.all([
      api.getMarketRanking(session.id),
      api.getMarketEvents(session.id),
    ]).then(([r, e]) => {
      setRanking(r)
      setEvents(e.events || [])
    }).finally(() => setLoading(false))
  }, [session?.id, session?.week_number])

  if (loading || !ranking) {
    return <div className="flex items-center justify-center h-40 text-zinc-400">Carregando mercado...</div>
  }

  return (
    <div className="space-y-4">
      {/* Tab switcher */}
      <div className="flex gap-2 border-b border-zinc-700 pb-2">
        {(['ranking', 'events'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 text-sm rounded-t font-medium transition-colors ${
              tab === t ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {t === 'ranking' ? `Ranking (${ranking.player_position}º/${ranking.total_banks})` : `Eventos (${events.length})`}
          </button>
        ))}
      </div>

      {tab === 'ranking' && (
        <div className="space-y-2">
          {ranking.ranking.map((entry, i) => (
            <motion.div
              key={entry.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              className={`flex items-center gap-3 p-3 rounded-lg border ${
                entry.is_player
                  ? 'border-blue-500/50 bg-blue-500/10'
                  : 'border-zinc-700/50 bg-zinc-800/50'
              }`}
            >
              {/* Position */}
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                i === 0 ? 'bg-yellow-500/20 text-yellow-400' :
                i === 1 ? 'bg-zinc-400/20 text-zinc-300' :
                i === 2 ? 'bg-amber-700/20 text-amber-600' :
                'bg-zinc-700/50 text-zinc-400'
              }`}>
                {i + 1}
              </div>

              {/* Color dot + Name */}
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: entry.brand_color }} />
                <div className="truncate">
                  <span className="font-medium text-sm">{entry.name}</span>
                  {entry.is_player && <span className="ml-1.5 text-xs text-blue-400">(Você)</span>}
                  {entry.strategy && (
                    <span className={`ml-2 text-xs ${STRATEGY_COLORS[entry.strategy] || 'text-zinc-400'}`}>
                      {STRATEGY_LABELS[entry.strategy] || entry.strategy}
                    </span>
                  )}
                </div>
              </div>

              {/* Market share bar */}
              <div className="w-32 shrink-0">
                <div className="flex justify-between text-xs mb-0.5">
                  <span className="text-zinc-400">Share</span>
                  <span className="font-mono">{entry.market_share.toFixed(1)}%</span>
                </div>
                <div className="h-1.5 bg-zinc-700 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: entry.brand_color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(entry.market_share, 100)}%` }}
                    transition={{ duration: 0.6, delay: i * 0.05 }}
                  />
                </div>
              </div>

              {/* Stats */}
              <div className="flex gap-4 text-xs text-zinc-400 shrink-0">
                <div className="text-center">
                  <div className="font-mono text-zinc-200">{entry.total_clients}</div>
                  <div>Clientes</div>
                </div>
                <div className="text-center">
                  <div className="font-mono text-zinc-200">{entry.reputation}</div>
                  <div>Rep.</div>
                </div>
                {entry.base_loan_rate !== null && (
                  <div className="text-center">
                    <div className="font-mono text-zinc-200">{entry.base_loan_rate.toFixed(1)}%</div>
                    <div>Taxa</div>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {tab === 'events' && (
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {events.length === 0 ? (
            <div className="text-center text-zinc-500 py-8">Nenhum evento de mercado ainda</div>
          ) : (
            events.map((evt, i) => (
              <motion.div
                key={evt.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className="p-3 rounded-lg border border-zinc-700/50 bg-zinc-800/50"
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                    evt.event_type === 'scandal' ? 'bg-red-500/20 text-red-400' :
                    evt.event_type === 'rate_war' ? 'bg-orange-500/20 text-orange-400' :
                    evt.event_type === 'merger' ? 'bg-purple-500/20 text-purple-400' :
                    'bg-blue-500/20 text-blue-400'
                  }`}>
                    Semana {evt.week}
                  </span>
                  <span className="text-sm font-medium">{evt.title}</span>
                </div>
                <p className="text-xs text-zinc-400">{evt.description}</p>
              </motion.div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
