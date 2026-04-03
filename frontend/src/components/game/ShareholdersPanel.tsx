'use client'

import { useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { api } from '@/lib/api'
import { useGameStore } from '@/lib/store'
import type { OwnershipStructure, ValuationData, DividendInfo } from '@/lib/types'

const TYPE_LABELS: Record<string, string> = {
  angel: 'Anjo',
  venture: 'Venture Capital',
  institutional: 'Institucional',
  public: 'Mercado Público',
}

const TYPE_COLORS: Record<string, string> = {
  angel: '#F59E0B',
  venture: '#8B5CF6',
  institutional: '#3B82F6',
  public: '#10B981',
}

export default function ShareholdersPanel() {
  const session = useGameStore((s) => s.session)
  const bank = useGameStore((s) => s.bank)
  const addNotification = useGameStore((s) => s.addNotification)
  const [ownership, setOwnership] = useState<OwnershipStructure | null>(null)
  const [valuation, setValuation] = useState<ValuationData | null>(null)
  const [dividends, setDividends] = useState<DividendInfo[]>([])
  const [tab, setTab] = useState<'overview' | 'sell' | 'dividends'>('overview')
  const [loading, setLoading] = useState(true)
  const [sellPct, setSellPct] = useState(10)
  const [sellType, setSellType] = useState('angel')
  const [selling, setSelling] = useState(false)

  const refresh = useCallback(async () => {
    if (!session) return
    setLoading(true)
    try {
      const [o, v, d] = await Promise.all([
        api.getShareholders(session.id),
        api.getValuation(session.id),
        api.getDividendHistory(session.id),
      ])
      setOwnership(o)
      setValuation(v)
      setDividends(d.dividends || [])
    } finally {
      setLoading(false)
    }
  }, [session?.id])

  useEffect(() => { refresh() }, [refresh])

  const handleSell = async () => {
    if (!session) return
    setSelling(true)
    try {
      await api.sellShares(session.id, sellPct, sellType)
      addNotification('success', `Ações vendidas com sucesso! ${sellPct}% para investidor ${TYPE_LABELS[sellType]}`)
      await refresh()
      await useGameStore.getState().refreshAll()
    } catch (e) {
      addNotification('error', e instanceof Error ? e.message : 'Erro ao vender ações')
    } finally {
      setSelling(false)
    }
  }

  const handleIPO = async () => {
    if (!session) return
    try {
      await api.executeIPO(session.id, 25)
      addNotification('success', 'IPO realizado com sucesso! Seu banco agora é público na B3!')
      await refresh()
      await useGameStore.getState().refreshAll()
    } catch (e) {
      addNotification('error', e instanceof Error ? e.message : 'Erro no IPO')
    }
  }

  const handleBuyBack = async (shareholderId: number, pct: number) => {
    if (!session) return
    try {
      await api.buyBackShares(session.id, shareholderId, pct)
      addNotification('success', 'Ações recompradas com sucesso!')
      await refresh()
      await useGameStore.getState().refreshAll()
    } catch (e) {
      addNotification('error', e instanceof Error ? e.message : 'Erro na recompra')
    }
  }

  if (loading || !ownership || !valuation) {
    return <div className="flex items-center justify-center h-40 text-zinc-400">Carregando acionistas...</div>
  }

  const founderColor = '#3B82F6'

  return (
    <div className="space-y-4">
      {/* Valuation card */}
      <div className="p-4 rounded-lg border border-zinc-700/50 bg-gradient-to-r from-zinc-800/80 to-zinc-900/80">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm text-zinc-400">Valuation do Banco</span>
          {ownership.is_public && (
            <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-medium">IPO B3</span>
          )}
        </div>
        <div className="text-2xl font-bold text-emerald-400">
          R$ {valuation.total.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}
        </div>
        <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
          <div><span className="text-zinc-500">Capital:</span> <span className="text-zinc-300">R${(valuation.breakdown.capital / 1000).toFixed(0)}k</span></div>
          <div><span className="text-zinc-500">Receita proj.:</span> <span className="text-zinc-300">R${(valuation.breakdown.revenue_projection / 1000).toFixed(0)}k</span></div>
          <div><span className="text-zinc-500">Portfolio:</span> <span className="text-zinc-300">R${(valuation.breakdown.portfolio / 1000).toFixed(0)}k</span></div>
          <div><span className="text-zinc-500">Clientes:</span> <span className="text-zinc-300">R${(valuation.breakdown.client_base / 1000).toFixed(0)}k</span></div>
          <div><span className="text-zinc-500">Rep. mult.:</span> <span className="text-zinc-300">{valuation.breakdown.reputation_multiplier.toFixed(2)}x</span></div>
          <div><span className="text-zinc-500">Dívida:</span> <span className="text-red-400">-R${(valuation.breakdown.debt / 1000).toFixed(0)}k</span></div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-zinc-700 pb-2">
        {(['overview', 'sell', 'dividends'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-1.5 text-sm rounded-t font-medium transition-colors ${
              tab === t ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {t === 'overview' ? 'Estrutura' : t === 'sell' ? 'Vender/IPO' : 'Dividendos'}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-3">
          {/* Pie chart representation */}
          <div className="flex items-center gap-4">
            <div className="relative w-24 h-24">
              <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                {/* Founder slice */}
                <circle cx="18" cy="18" r="15.9" fill="none" stroke={founderColor} strokeWidth="3.8"
                  strokeDasharray={`${ownership.founder_pct} ${100 - ownership.founder_pct}`} strokeDashoffset="0" />
                {/* Shareholder slices */}
                {ownership.shareholders.reduce((acc, sh, i) => {
                  const offset = 100 - ownership.founder_pct - acc
                  return acc + sh.shares_pct
                }, 0) && null}
              </svg>
              <div className="absolute inset-0 flex items-center justify-center text-xs font-bold">
                {ownership.founder_pct.toFixed(0)}%
              </div>
            </div>
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-2 text-sm">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: founderColor }} />
                <span>Fundador: {ownership.founder_pct.toFixed(1)}%</span>
              </div>
              {ownership.shareholders.map((sh) => (
                <div key={sh.id} className="flex items-center gap-2 text-sm">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: TYPE_COLORS[sh.type] || '#666' }} />
                  <span className="truncate">{sh.name}: {sh.shares_pct.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* Shareholder cards */}
          {ownership.shareholders.map((sh) => (
            <div key={sh.id} className="p-3 rounded-lg border border-zinc-700/50 bg-zinc-800/50">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <div className="font-medium text-sm">{sh.name}</div>
                  <div className="text-xs" style={{ color: TYPE_COLORS[sh.type] }}>{TYPE_LABELS[sh.type] || sh.type}</div>
                </div>
                <span className="text-sm font-mono">{sh.shares_pct.toFixed(1)}%</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs mb-2">
                <div><span className="text-zinc-500">Investido:</span> <span className="text-zinc-300">R${(sh.invested_amount / 1000).toFixed(0)}k</span></div>
                <div><span className="text-zinc-500">Retorno esp.:</span> <span className="text-zinc-300">{sh.expected_return_pct}%/ano</span></div>
                <div><span className="text-zinc-500">Desde:</span> <span className="text-zinc-300">Sem. {sh.joined_week}</span></div>
              </div>
              {/* Satisfaction bar */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500">Satisfação:</span>
                <div className="flex-1 h-1.5 bg-zinc-700 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      sh.satisfaction >= 60 ? 'bg-emerald-500' : sh.satisfaction >= 30 ? 'bg-yellow-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${sh.satisfaction}%` }}
                  />
                </div>
                <span className="text-xs font-mono w-8 text-right">{sh.satisfaction}%</span>
              </div>
              <button
                onClick={() => handleBuyBack(sh.id, Math.min(5, sh.shares_pct))}
                className="mt-2 text-xs px-2 py-1 rounded bg-zinc-700 hover:bg-zinc-600 text-zinc-300 transition-colors"
              >
                Recomprar {Math.min(5, sh.shares_pct).toFixed(1)}%
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'sell' && (
        <div className="space-y-4">
          {/* Sell shares form */}
          <div className="p-4 rounded-lg border border-zinc-700/50 bg-zinc-800/50 space-y-3">
            <h4 className="font-medium text-sm">Vender Ações</h4>
            <div>
              <label className="text-xs text-zinc-400 block mb-1">Tipo de Investidor</label>
              <select
                value={sellType}
                onChange={(e) => setSellType(e.target.value)}
                className="w-full bg-zinc-700 border border-zinc-600 rounded px-3 py-1.5 text-sm"
              >
                <option value="angel">Anjo (5-15%, retorno 15%/ano)</option>
                <option value="venture">Venture Capital (10-30%, retorno 25%/ano)</option>
                <option value="institutional">Institucional (5-20%, retorno 10%/ano)</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-zinc-400 block mb-1">Percentual: {sellPct}%</label>
              <input
                type="range"
                min={5}
                max={30}
                value={sellPct}
                onChange={(e) => setSellPct(Number(e.target.value))}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-zinc-500">
                <span>5%</span>
                <span>Valor estimado: R${((valuation.total * sellPct / 100)).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}</span>
                <span>30%</span>
              </div>
            </div>
            <button
              onClick={handleSell}
              disabled={selling || ownership.founder_pct - sellPct < 30}
              className="w-full py-2 rounded bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-600 disabled:text-zinc-400 text-sm font-medium transition-colors"
            >
              {selling ? 'Vendendo...' : 'Vender Ações'}
            </button>
            {ownership.founder_pct - sellPct < 30 && (
              <p className="text-xs text-red-400">Mínimo de 30% para o fundador</p>
            )}
          </div>

          {/* IPO */}
          {!ownership.is_public && (
            <div className="p-4 rounded-lg border border-amber-500/30 bg-amber-500/5 space-y-2">
              <h4 className="font-medium text-sm text-amber-400">IPO — Abrir Capital na B3</h4>
              <p className="text-xs text-zinc-400">
                Requisitos: Valuation ≥ R$20M, Reputação ≥ 80
              </p>
              <div className="text-xs space-y-1">
                <div className="flex justify-between">
                  <span>Valuation atual:</span>
                  <span className={valuation.total >= 20_000_000 ? 'text-emerald-400' : 'text-red-400'}>
                    R${(valuation.total / 1_000_000).toFixed(1)}M {valuation.total >= 20_000_000 ? '✓' : '✗'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Reputação:</span>
                  <span className={(bank?.reputation || 0) >= 80 ? 'text-emerald-400' : 'text-red-400'}>
                    {bank?.reputation || 0} {(bank?.reputation || 0) >= 80 ? '✓' : '✗'}
                  </span>
                </div>
              </div>
              <button
                onClick={handleIPO}
                disabled={valuation.total < 20_000_000 || (bank?.reputation || 0) < 80}
                className="w-full py-2 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-zinc-600 disabled:text-zinc-400 text-sm font-medium transition-colors"
              >
                Realizar IPO (25% das ações)
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'dividends' && (
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {dividends.length === 0 ? (
            <div className="text-center text-zinc-500 py-8">Nenhum dividendo pago ainda</div>
          ) : (
            dividends.map((d) => (
              <div key={d.id} className="flex justify-between items-center p-3 rounded-lg border border-zinc-700/50 bg-zinc-800/50">
                <div>
                  <div className="text-sm font-medium">Semana {d.week}</div>
                  <div className="text-xs text-zinc-400">R${d.per_share_amount.toFixed(2)}/ação</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-mono text-red-400">-R${d.total_amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
