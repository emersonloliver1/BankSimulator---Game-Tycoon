'use client'

import { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { api } from '@/lib/api'
import { useGameStore } from '@/lib/store'
import type { PrestigeProfile, PrestigeCalculation, PrestigePerk } from '@/lib/types'

const LEVEL_TITLES = ['Novato', 'Empreendedor', 'Banqueiro', 'Magnata', 'Barão', 'Lenda']

export default function PrestigePanel() {
  const session = useGameStore((s) => s.session)
  const addNotification = useGameStore((s) => s.addNotification)
  const [profile, setProfile] = useState<PrestigeProfile | null>(null)
  const [calculation, setCalculation] = useState<PrestigeCalculation | null>(null)
  const [loading, setLoading] = useState(true)
  const [showConfirm, setShowConfirm] = useState(false)
  const [selectedPerk, setSelectedPerk] = useState<string | null>(null)
  const [executing, setExecuting] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const p = await api.getPrestigeProfile()
      setProfile(p)
      if (session) {
        const c = await api.calculatePrestige(session.id)
        setCalculation(c)
      }
    } catch {
      // Profile may not exist yet for unauthenticated users
    } finally {
      setLoading(false)
    }
  }, [session?.id])

  useEffect(() => { refresh() }, [refresh])

  const handlePrestige = async () => {
    if (!session || !selectedPerk) return
    setExecuting(true)
    try {
      await api.executePrestige(session.id, selectedPerk)
      addNotification('success', 'Prestige realizado! Seu banco foi vendido. Comece uma nova jornada com bônus permanentes!')
      setShowConfirm(false)
      await refresh()
    } catch (e) {
      addNotification('error', e instanceof Error ? e.message : 'Erro no prestige')
    } finally {
      setExecuting(false)
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-40 text-zinc-400">Carregando prestige...</div>
  }

  const level = profile?.level || 0
  const title = LEVEL_TITLES[Math.min(level, LEVEL_TITLES.length - 1)]

  return (
    <div className="space-y-4">
      {/* Level display */}
      <div className="text-center p-6 rounded-lg border border-amber-500/30 bg-gradient-to-b from-amber-500/10 to-transparent">
        <div className="flex justify-center gap-1 mb-2">
          {Array.from({ length: Math.max(level, 1) }).map((_, i) => (
            <motion.span
              key={i}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: i * 0.1 }}
              className="text-xl"
            >
              ⭐
            </motion.span>
          ))}
        </div>
        <div className="text-2xl font-bold text-amber-400">Nível {level}</div>
        <div className="text-sm text-zinc-400">{title}</div>
        {profile && (
          <div className="mt-3 grid grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-zinc-400">Bancos Vendidos</div>
              <div className="text-lg font-bold">{profile.total_banks_sold}</div>
            </div>
            <div>
              <div className="text-zinc-400">Valor Total</div>
              <div className="text-lg font-bold text-emerald-400">R${(profile.total_value_sold / 1_000_000).toFixed(1)}M</div>
            </div>
            <div>
              <div className="text-zinc-400">Pontos</div>
              <div className="text-lg font-bold text-amber-400">{profile.prestige_points}</div>
            </div>
          </div>
        )}
      </div>

      {/* Active perks */}
      {profile && profile.active_perks.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-zinc-300 mb-2">Bônus Ativos</h4>
          <div className="space-y-1.5">
            {profile.active_perks.map((perk) => (
              <div key={perk.id} className="flex items-center gap-2 p-2 rounded bg-emerald-500/10 border border-emerald-500/20">
                <span className="text-emerald-400 text-sm">✓</span>
                <div>
                  <div className="text-sm font-medium">{perk.name}</div>
                  <div className="text-xs text-zinc-400">{perk.description}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Current bank value for prestige */}
      {calculation && (
        <div className="p-4 rounded-lg border border-zinc-700/50 bg-zinc-800/50">
          <h4 className="text-sm font-medium mb-3">Valor do Prestige Atual</h4>
          <div className="flex justify-between items-center mb-3">
            <span className="text-zinc-400">Pontos que você ganharia:</span>
            <span className="text-xl font-bold text-amber-400">{calculation.total_points}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {Object.entries(calculation.breakdown).map(([key, val]) => (
              <div key={key} className="flex justify-between">
                <span className="text-zinc-500">{key.replace(/_/g, ' ')}:</span>
                <span className="text-zinc-300">+{val}</span>
              </div>
            ))}
          </div>
          <div className="mt-2 text-xs text-zinc-400">
            Valuation: R${(calculation.valuation / 1_000_000).toFixed(2)}M
          </div>
        </div>
      )}

      {/* Available perks for next level */}
      {profile && profile.available_perks.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-zinc-300 mb-2">Perks Disponíveis (Nível {level + 1})</h4>
          <div className="space-y-2">
            {profile.available_perks.map((perk) => (
              <button
                key={perk.id}
                onClick={() => setSelectedPerk(perk.id)}
                className={`w-full text-left p-3 rounded-lg border transition-colors ${
                  selectedPerk === perk.id
                    ? 'border-amber-500/50 bg-amber-500/10'
                    : 'border-zinc-700/50 bg-zinc-800/50 hover:border-zinc-600'
                }`}
              >
                <div className="font-medium text-sm">{perk.name}</div>
                <div className="text-xs text-zinc-400">{perk.description}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Prestige button */}
      <button
        onClick={() => setShowConfirm(true)}
        disabled={!selectedPerk || !calculation || calculation.total_points < 50}
        className="w-full py-3 rounded-lg bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 disabled:from-zinc-700 disabled:to-zinc-600 disabled:text-zinc-400 text-sm font-bold transition-all"
      >
        Vender Banco e Fazer Prestige
      </button>

      {/* History */}
      {profile && profile.history.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-zinc-300 mb-2">Histórico</h4>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {profile.history.map((h) => (
              <div key={h.id} className="p-2 rounded border border-zinc-700/50 bg-zinc-800/50 text-xs">
                <div className="flex justify-between">
                  <span className="font-medium">{h.bank_name}</span>
                  <span className="text-amber-400">Nível {h.level}</span>
                </div>
                <div className="text-zinc-400 mt-1">
                  R${(h.valuation / 1_000_000).toFixed(1)}M · {h.weeks_played} semanas · {h.points} pts
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Confirm modal */}
      <AnimatePresence>
        {showConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
            onClick={() => setShowConfirm(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-zinc-900 border border-amber-500/30 rounded-xl p-6 max-w-md w-full mx-4 space-y-4"
            >
              <h3 className="text-lg font-bold text-amber-400 text-center">Confirmar Prestige</h3>
              <p className="text-sm text-zinc-300 text-center">
                Você vai vender seu banco e recomeçar do zero com bônus permanentes. Esta ação é irreversível!
              </p>
              <div className="text-center text-2xl font-bold text-amber-400">
                +{calculation?.total_points || 0} pontos
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowConfirm(false)}
                  className="flex-1 py-2 rounded bg-zinc-700 hover:bg-zinc-600 text-sm"
                >
                  Cancelar
                </button>
                <button
                  onClick={handlePrestige}
                  disabled={executing}
                  className="flex-1 py-2 rounded bg-amber-600 hover:bg-amber-500 text-sm font-bold"
                >
                  {executing ? 'Vendendo...' : 'Confirmar Prestige'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
