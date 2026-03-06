"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  UserPlus, CreditCard, Shield, HandCoins, X, Check,
  ArrowDownToLine, ArrowUpFromLine, MessageSquareWarning,
  Banknote, Zap, Users, TrendingUp, Activity, Sparkles,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import { DEMAND_LABELS } from "@/lib/types"
import type { DemandType } from "@/lib/types"

const actionsByDemand: Record<DemandType, Array<{ action: string; label: string; icon: typeof Check; hotkey: string }>> = {
  open_account: [
    { action: "open_account", label: "Abrir Conta", icon: Check, hotkey: "1" },
  ],
  deposit: [{ action: "deposit", label: "Processar Depósito", icon: ArrowDownToLine, hotkey: "1" }],
  withdrawal: [{ action: "withdrawal", label: "Processar Saque", icon: ArrowUpFromLine, hotkey: "1" }],
  complaint: [{ action: "complaint", label: "Resolver", icon: Check, hotkey: "1" }],
  loan_request: [{ action: "approve_loan", label: "Aprovar Crédito", icon: HandCoins, hotkey: "1" },
    { action: "deny_loan", label: "Negar", icon: X, hotkey: "2" }],
  buy_insurance: [{ action: "sell_product", label: "Vender Seguro", icon: Shield, hotkey: "1" }],
  buy_card: [{ action: "sell_product", label: "Vender Cartão", icon: CreditCard, hotkey: "1" }],
}

const upsellActions = [
  { action: "sell_product", label: "Seguro", icon: Shield, hotkey: "Q" },
  { action: "sell_product", label: "Cartão", icon: CreditCard, hotkey: "W" },
]

function formatMoney(v: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v)
}

function getInitials(name: string): string {
  return name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()
}

function ScoreGauge({ score }: { score: number }) {
  const pct = Math.min(100, score / 10)
  const color = score > 600 ? "#10b981" : score > 300 ? "#f59e0b" : "#ef4444"
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-12 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          style={{ backgroundColor: color }}
        />
      </div>
      <span className="text-[10px] font-mono font-bold tabular-nums" style={{ color }}>{score}</span>
    </div>
  )
}

function ActionButton({ act, onClick }: { act: { action: string; label: string; icon: typeof Check; hotkey: string }; onClick: () => void }) {
  const [flash, setFlash] = useState(false)
  const Icon = act.icon

  const handleClick = () => {
    setFlash(true)
    onClick()
    setTimeout(() => setFlash(false), 400)
  }

  return (
    <motion.button
      whileHover={{ scale: 1.04, y: -1 }}
      whileTap={{ scale: 0.96 }}
      onClick={handleClick}
      className="relative flex flex-col items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/20 hover:bg-emerald-500/25 hover:border-emerald-500/40 transition-all group"
    >
      <div className="relative">
        <Icon className="w-5 h-5 text-emerald-400 group-hover:text-emerald-300 transition-colors" />
        {flash && (
          <motion.div
            initial={{ scale: 0, opacity: 1 }}
            animate={{ scale: 3, opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0 rounded-full bg-emerald-400"
          />
        )}
      </div>
      <span className="text-[10px] font-bold text-emerald-300 group-hover:text-emerald-200">{act.label}</span>
      <span className="absolute top-1 right-1.5 text-[8px] font-mono font-bold text-emerald-600/60 bg-emerald-900/30 px-1 rounded">
        {act.hotkey}
      </span>

      {/* Glow on hover */}
      <div className="absolute -inset-1 rounded-2xl bg-emerald-500/10 opacity-0 group-hover:opacity-100 blur-md transition-opacity -z-10" />
    </motion.button>
  )
}

function UpsellButton({ act, onClick }: { act: typeof upsellActions[0]; onClick: () => void }) {
  const Icon = act.icon
  return (
    <motion.button
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      onClick={onClick}
      className="relative flex items-center gap-2 px-3 py-2 rounded-lg border border-cyan-500/15 bg-cyan-500/[0.06] hover:bg-cyan-500/[0.12] hover:border-cyan-500/30 transition-all group"
    >
      <Icon className="w-3.5 h-3.5 text-cyan-400/70 group-hover:text-cyan-300" />
      <span className="text-[10px] font-bold text-cyan-400/70 group-hover:text-cyan-300">+ {act.label}</span>
      <span className="text-[8px] font-mono text-cyan-600/40 bg-cyan-900/20 px-1 rounded">{act.hotkey}</span>
    </motion.button>
  )
}

export function ActionBar() {
  const { selectedClient, selectClient, serveClient, session, daySummary, queue } = useGameStore()

  if (!session) return null

  const served = daySummary?.clients_served ?? 0
  const waiting = queue.filter(c => c.status === "waiting").length

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="relative z-40 border-t border-white/[0.04] bg-black/60 backdrop-blur-xl"
    >
      <AnimatePresence mode="wait">
        {selectedClient ? (
          <motion.div
            key="client-action"
            initial={{ y: 15, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 15, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className="flex items-center gap-5 px-5 py-3"
          >
            {/* Client card */}
            <div className="flex items-center gap-3 min-w-[220px] px-3 py-2 rounded-xl bg-white/[0.03] border border-white/[0.05]">
              <div className={`w-10 h-10 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center shadow-lg shrink-0`}>
                <span className="text-xs font-black text-white">{getInitials(selectedClient.name)}</span>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-zinc-100 truncate">{selectedClient.name}</p>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="text-[10px] text-zinc-500">{formatMoney(selectedClient.income)}/mes</span>
                  <ScoreGauge score={selectedClient.credit_score} />
                </div>
              </div>
            </div>

            {/* Separator */}
            <div className="w-px h-12 bg-gradient-to-b from-transparent via-white/[0.08] to-transparent" />

            {/* Primary actions */}
            <div className="flex items-center gap-2">
              {actionsByDemand[selectedClient.demand_type]?.map((act) => (
                <ActionButton
                  key={act.action + act.hotkey}
                  act={act}
                  onClick={() => {
                    const details = selectedClient.demand_details || {}
                    const payload: Record<string, unknown> = { type: act.action }
                    if (act.action === "approve_loan") {
                      payload.product_id = details.product_id || 1
                      payload.amount = details.amount || 10000
                      payload.term = details.term_months || 12
                    }
                    serveClient(selectedClient.id, payload)
                  }}
                />
              ))}
            </div>

            {/* Upsell separator */}
            <div className="flex items-center gap-1 px-2">
              <div className="w-px h-8 bg-white/[0.05]" />
              <Zap className="w-3 h-3 text-cyan-500/30" />
              <div className="w-px h-8 bg-white/[0.05]" />
            </div>

            {/* Upsell actions */}
            <div className="flex items-center gap-2">
              {upsellActions.map((act) => (
                <UpsellButton
                  key={act.action}
                  act={act}
                  onClick={() => serveClient(selectedClient.id, { type: act.action })}
                />
              ))}
            </div>

            {/* Spacer */}
            <div className="flex-1" />

            {/* Dismiss */}
            <motion.button
              whileHover={{ scale: 1.1, rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => selectClient(null)}
              className="p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.05] hover:bg-red-500/10 hover:border-red-500/20 text-zinc-500 hover:text-red-400 transition-all"
            >
              <X className="w-4 h-4" />
            </motion.button>
          </motion.div>
        ) : (
          <motion.div
            key="dashboard"
            initial={{ y: 15, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 15, opacity: 0 }}
            className="flex items-center justify-between px-5 py-3"
          >
            {/* Mini stats */}
            <div className="flex items-center gap-5">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.04]">
                <Users className="w-3.5 h-3.5 text-emerald-400/60" />
                <div>
                  <p className="text-[8px] uppercase tracking-wider text-zinc-600 font-semibold">Atendidos</p>
                  <p className="text-sm font-black text-zinc-200 tabular-nums leading-none">{served}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.04]">
                <Activity className="w-3.5 h-3.5 text-amber-400/60" />
                <div>
                  <p className="text-[8px] uppercase tracking-wider text-zinc-600 font-semibold">Na fila</p>
                  <p className="text-sm font-black text-zinc-200 tabular-nums leading-none">{waiting}</p>
                </div>
              </div>
              {daySummary && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.04]">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400/60" />
                  <div>
                    <p className="text-[8px] uppercase tracking-wider text-zinc-600 font-semibold">Receita</p>
                    <p className="text-sm font-black text-emerald-400 tabular-nums leading-none">{formatMoney(daySummary.revenue)}</p>
                  </div>
                </div>
              )}
            </div>

            {/* CTA */}
            <motion.div
              animate={{ opacity: [0.4, 0.7, 0.4] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="flex items-center gap-2 text-zinc-600"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="text-xs font-semibold">Selecione um cliente na fila para atender</span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
