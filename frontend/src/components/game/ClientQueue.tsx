"use client"

import { motion, AnimatePresence } from "framer-motion"
import {
  UserPlus, ArrowDownToLine, ArrowUpFromLine, MessageSquareWarning,
  HandCoins, Shield, CreditCard, Clock, Users, Sparkles, AlertTriangle,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import { DEMAND_LABELS } from "@/lib/types"
import type { Client, DemandType } from "@/lib/types"

const demandConfig: Record<DemandType, { icon: typeof UserPlus; color: string; bg: string }> = {
  open_account: { icon: UserPlus, color: "text-emerald-400", bg: "bg-emerald-500/15" },
  deposit: { icon: ArrowDownToLine, color: "text-sky-400", bg: "bg-sky-500/15" },
  withdrawal: { icon: ArrowUpFromLine, color: "text-violet-400", bg: "bg-violet-500/15" },
  complaint: { icon: MessageSquareWarning, color: "text-red-400", bg: "bg-red-500/15" },
  loan_request: { icon: HandCoins, color: "text-amber-400", bg: "bg-amber-500/15" },
  buy_insurance: { icon: Shield, color: "text-cyan-400", bg: "bg-cyan-500/15" },
  buy_card: { icon: CreditCard, color: "text-rose-400", bg: "bg-rose-500/15" },
}

const riskGradients: Record<string, string> = {
  low: "from-emerald-500/[0.06] to-transparent border-emerald-500/15",
  medium: "from-amber-500/[0.06] to-transparent border-amber-500/15",
  high: "from-red-500/[0.06] to-transparent border-red-500/15",
}

function getInitials(name: string): string {
  return name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()
}

function getAvatarColor(name: string): string {
  const colors = [
    "from-emerald-500 to-emerald-700",
    "from-sky-500 to-sky-700",
    "from-violet-500 to-violet-700",
    "from-amber-500 to-amber-700",
    "from-rose-500 to-rose-700",
    "from-cyan-500 to-cyan-700",
    "from-pink-500 to-pink-700",
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return colors[Math.abs(hash) % colors.length]
}

function PatienceBar({ patience, max = 100 }: { patience: number; max?: number }) {
  const pct = Math.max(0, (patience / max) * 100)
  const isLow = pct < 30
  const isCritical = pct < 15

  return (
    <div className="relative w-full h-1.5 rounded-full bg-zinc-800/80 overflow-hidden">
      <motion.div
        className="absolute inset-y-0 left-0 rounded-full"
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        style={{
          background: isCritical
            ? "linear-gradient(90deg, #ef4444, #f87171)"
            : isLow
            ? "linear-gradient(90deg, #f59e0b, #fbbf24)"
            : "linear-gradient(90deg, #10b981, #34d399)",
          boxShadow: isLow ? `0 0 8px ${isCritical ? "#ef4444" : "#f59e0b"}40` : "none",
        }}
      />
      {/* Shimmer on full bars */}
      {pct > 60 && (
        <motion.div
          className="absolute inset-y-0 w-4 bg-gradient-to-r from-transparent via-white/30 to-transparent"
          animate={{ x: [-16, 80] }}
          transition={{ repeat: Infinity, duration: 2, ease: "linear", repeatDelay: 4 }}
        />
      )}
    </div>
  )
}

function ClientCard({ client, isSelected }: { client: Client; isSelected: boolean }) {
  const { selectClient } = useGameStore()
  const config = demandConfig[client.demand_type] || demandConfig.open_account
  const Icon = config.icon
  const isAngry = client.status === "left_angry"
  const isServed = client.status === "served"
  const isCritical = client.patience < 15 && !isAngry && !isServed
  const gradient = riskGradients[client.risk_profile] || riskGradients.low

  return (
    <motion.button
      layout
      initial={{ x: -60, opacity: 0, scale: 0.9 }}
      animate={{
        x: 0,
        opacity: isAngry ? 0.3 : isServed ? 0.2 : 1,
        scale: isAngry ? 0.92 : 1,
        rotate: isCritical ? [0, -0.5, 0.5, -0.5, 0] : 0,
      }}
      exit={
        isServed
          ? { x: 80, opacity: 0, scale: 0.8 }
          : isAngry
          ? { x: -40, opacity: 0, scale: 0.8, filter: "blur(4px)" }
          : { x: -60, opacity: 0, height: 0, marginBottom: 0 }
      }
      transition={{
        type: "spring",
        stiffness: 400,
        damping: 25,
        rotate: isCritical ? { repeat: Infinity, duration: 0.3 } : undefined,
      }}
      onClick={() => !isAngry && !isServed && selectClient(client)}
      disabled={isAngry || isServed}
      className={`w-full text-left p-3 rounded-xl border backdrop-blur-sm transition-all duration-200 ${
        isSelected
          ? "border-emerald-400/40 bg-gradient-to-r from-emerald-500/10 to-transparent shadow-[0_0_20px_rgba(16,185,129,0.1)] ring-1 ring-emerald-500/20"
          : isAngry
          ? "border-red-500/20 bg-red-950/20"
          : `bg-gradient-to-r ${gradient}`
      } ${!isAngry && !isServed ? "hover:brightness-125 cursor-pointer" : "cursor-default"}`}
    >
      <div className="flex items-center gap-3">
        {/* Avatar */}
        <div className="relative shrink-0">
          <div className={`w-9 h-9 rounded-full bg-gradient-to-br ${getAvatarColor(client.name)} flex items-center justify-center shadow-lg`}>
            <span className="text-[10px] font-black text-white">{getInitials(client.name)}</span>
          </div>
          {isAngry && (
            <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center">
              <AlertTriangle className="w-2.5 h-2.5 text-white" />
            </div>
          )}
          {isSelected && (
            <motion.div
              className="absolute -inset-1 rounded-full border-2 border-emerald-400/50"
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
            />
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <p className="text-sm font-bold text-zinc-100 truncate">{client.name}</p>
            {!isAngry && !isServed && (
              <span className="text-[10px] font-mono font-bold tabular-nums text-zinc-500 shrink-0">
                {client.patience}s
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <div className={`w-4 h-4 rounded ${config.bg} flex items-center justify-center`}>
              <Icon className={`w-2.5 h-2.5 ${config.color}`} />
            </div>
            <span className="text-[11px] text-zinc-400">{DEMAND_LABELS[client.demand_type]}</span>
          </div>
        </div>
      </div>

      {/* Patience bar */}
      {!isAngry && !isServed && (
        <div className="mt-2.5">
          <PatienceBar patience={client.patience} />
        </div>
      )}
    </motion.button>
  )
}

export function ClientQueue() {
  const { queue, selectedClient } = useGameStore()
  const waitingClients = queue.filter((c) => c.status === "waiting" || c.status === "being_served")
  const isOverloaded = waitingClients.length > 5

  return (
    <motion.div
      initial={{ x: -40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="flex flex-col h-full w-72 border-r border-white/[0.04] bg-black/40 backdrop-blur-md"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.04]">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div>
            <span className="text-xs font-black uppercase tracking-[0.15em] text-zinc-400">Fila</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isOverloaded && (
            <motion.div
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ repeat: Infinity, duration: 1 }}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            </motion.div>
          )}
          <motion.span
            key={waitingClients.length}
            initial={{ scale: 1.3 }}
            animate={{ scale: 1 }}
            className={`px-2.5 py-0.5 text-xs font-black rounded-full tabular-nums ${
              isOverloaded
                ? "bg-amber-500/15 text-amber-300 border border-amber-500/20"
                : "bg-white/[0.05] text-zinc-300 border border-white/[0.05]"
            }`}
          >
            {waitingClients.length}
          </motion.span>
        </div>
      </div>

      {/* Client list */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2 scrollbar-thin">
        <AnimatePresence mode="popLayout">
          {queue.map((client) => (
            <ClientCard
              key={client.id}
              client={client}
              isSelected={selectedClient?.id === client.id}
            />
          ))}
        </AnimatePresence>

        {queue.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-16 text-zinc-700"
          >
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
            >
              <Users className="w-10 h-10 mb-3 opacity-30" />
            </motion.div>
            <p className="text-xs font-semibold">Nenhum cliente</p>
            <p className="text-[10px] text-zinc-800 mt-0.5">Aguardando proximo periodo</p>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}
