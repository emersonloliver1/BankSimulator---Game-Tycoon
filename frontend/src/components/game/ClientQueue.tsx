"use client"

import { useMemo, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  UserPlus, ArrowDownToLine, ArrowUpFromLine, MessageSquareWarning,
  HandCoins, Shield, CreditCard, Users, AlertTriangle,
  BadgeCheck, UserRoundPlus, ArrowUpCircle, TrendingUp, Search, ArrowDownWideNarrow,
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
  limit_increase: { icon: ArrowUpCircle, color: "text-amber-400", bg: "bg-amber-500/15" },
  invest_cdb: { icon: TrendingUp, color: "text-emerald-400", bg: "bg-emerald-500/15" },
  request_mortgage: { icon: HandCoins, color: "text-blue-400", bg: "bg-blue-500/15" },
  request_working_capital: { icon: HandCoins, color: "text-orange-400", bg: "bg-orange-500/15" },
  buy_pension: { icon: TrendingUp, color: "text-purple-400", bg: "bg-purple-500/15" },
}

const personalityConfig: Record<string, { label: string; color: string; bg: string; tip: string }> = {
  receptivo: { label: "Receptivo", color: "text-emerald-400", bg: "bg-emerald-500/10", tip: "Aberto a ofertas" },
  cauteloso: { label: "Cauteloso", color: "text-sky-400", bg: "bg-sky-500/10", tip: "Analisa antes de decidir" },
  impaciente: { label: "Impaciente", color: "text-red-400", bg: "bg-red-500/10", tip: "Atenda rapido!" },
  desconfiado: { label: "Desconfiado", color: "text-amber-400", bg: "bg-amber-500/10", tip: "Dificil de convencer" },
  fiel: { label: "Fiel", color: "text-violet-400", bg: "bg-violet-500/10", tip: "Cliente leal" },
}

const riskGradients: Record<string, string> = {
  low: "from-emerald-500/[0.06] to-transparent border-emerald-500/15",
  medium: "from-amber-500/[0.06] to-transparent border-amber-500/15",
  high: "from-red-500/[0.06] to-transparent border-red-500/15",
}

type QueueFilter = "all" | "critical" | "loan" | "portfolio" | "new"
type QueueSort = "arrival" | "patience" | "income"

const queueFilters: Array<{ key: QueueFilter; label: string }> = [
  { key: "all", label: "Todos" },
  { key: "critical", label: "Criticos" },
  { key: "loan", label: "Credito" },
  { key: "portfolio", label: "Carteira" },
  { key: "new", label: "Novos" },
]

const queueSorts: Array<{ key: QueueSort; label: string }> = [
  { key: "arrival", label: "Ordem" },
  { key: "patience", label: "Urgencia" },
  { key: "income", label: "Renda" },
]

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

function getMoodEmoji(mood: number): { emoji: string; label: string; color: string } {
  if (mood > 80) return { emoji: "\u{1F60A}", label: "Feliz", color: "text-emerald-400" }
  if (mood > 60) return { emoji: "\u{1F642}", label: "Satisfeito", color: "text-green-400" }
  if (mood > 40) return { emoji: "\u{1F610}", label: "Neutro", color: "text-amber-400" }
  if (mood > 20) return { emoji: "\u{1F624}", label: "Irritado", color: "text-orange-400" }
  return { emoji: "\u{1F92C}", label: "Furioso", color: "text-red-400" }
}

function MoodIndicator({ mood, max = 100 }: { mood: number; max?: number }) {
  const pct = Math.max(0, (mood / max) * 100)
  const { emoji } = getMoodEmoji(mood)

  return (
    <div className="flex items-center gap-1.5">
      <div className="relative flex-1 h-1.5 rounded-full bg-game-track overflow-hidden">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full"
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          style={{
            background: pct > 60
              ? "linear-gradient(90deg, #10b981, #34d399)"
              : pct > 40
              ? "linear-gradient(90deg, #f59e0b, #fbbf24)"
              : pct > 20
              ? "linear-gradient(90deg, #f97316, #fb923c)"
              : "linear-gradient(90deg, #ef4444, #f87171)",
          }}
        />
      </div>
      <span className="text-sm leading-none">{emoji}</span>
    </div>
  )
}

function matchesFilter(client: Client, filter: QueueFilter) {
  switch (filter) {
    case "critical":
      return client.patience <= 35
    case "loan":
      return client.demand_type === "loan_request" || client.demand_type === "limit_increase"
    case "portfolio":
      return client.is_bank_client
    case "new":
      return !client.is_bank_client
    default:
      return true
  }
}

function compareClients(a: Client, b: Client, sortBy: QueueSort) {
  if (a.status !== b.status) {
    return a.status === "being_served" ? -1 : 1
  }

  if (sortBy === "patience") {
    return a.patience - b.patience || b.credit_score - a.credit_score
  }

  if (sortBy === "income") {
    return b.income - a.income || a.patience - b.patience
  }

  const aTime = a.arrived_at ? new Date(a.arrived_at).getTime() : a.id
  const bTime = b.arrived_at ? new Date(b.arrived_at).getTime() : b.id
  return aTime - bTime
}

function ClientCard({ client, isSelected }: { client: Client; isSelected: boolean }) {
  const { selectClient } = useGameStore()
  const config = demandConfig[client.demand_type] || demandConfig.open_account
  const Icon = config.icon
  const isAngry = client.status === "left_angry"
  const isServed = client.status === "served"
  const isCritical = client.patience < 20 && !isAngry && !isServed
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
      onClick={() => {
        if (isAngry || isServed) return
        selectClient(client)
      }}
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
            <p className="text-sm font-bold text-foreground truncate">{client.name}</p>
            {!isAngry && !isServed && (
              <span className={`text-sm leading-none`}>{getMoodEmoji(client.patience).emoji}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <div className={`w-4 h-4 rounded ${config.bg} flex items-center justify-center`}>
              <Icon className={`w-2.5 h-2.5 ${config.color}`} />
            </div>
            <span className="text-[11px] text-muted-foreground">{DEMAND_LABELS[client.demand_type]}</span>
            {client.is_bank_client ? (
              <span className="flex items-center gap-0.5 text-[9px] font-bold text-emerald-400/80 bg-emerald-500/10 px-1.5 py-0.5 rounded-full">
                <BadgeCheck className="w-2.5 h-2.5" /> Cliente
              </span>
            ) : (
              <span className="flex items-center gap-0.5 text-[9px] font-bold text-cyan-400/80 bg-cyan-500/10 px-1.5 py-0.5 rounded-full">
                <UserRoundPlus className="w-2.5 h-2.5" /> Novo
              </span>
            )}
            {client.personality && personalityConfig[client.personality] && (
              <span
                className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${personalityConfig[client.personality].color} ${personalityConfig[client.personality].bg}`}
                title={personalityConfig[client.personality].tip}
              >
                {personalityConfig[client.personality].label}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Mood indicator */}
      {!isAngry && !isServed && (
        <div className="mt-2.5">
          <MoodIndicator mood={client.patience} />
        </div>
      )}
    </motion.button>
  )
}

export function ClientQueue() {
  const { queue, selectedClient } = useGameStore()
  const [filter, setFilter] = useState<QueueFilter>("all")
  const [sortBy, setSortBy] = useState<QueueSort>("arrival")
  const [search, setSearch] = useState("")

  const waitingClients = useMemo(
    () => queue.filter((client) => client.status === "waiting" || client.status === "being_served"),
    [queue],
  )
  const searchTerm = search.trim().toLowerCase()
  const visibleClients = useMemo(() => {
    const filtered = waitingClients
      .filter((client) => matchesFilter(client, filter))
      .filter((client) => {
        if (!searchTerm) return true
        return client.name.toLowerCase().includes(searchTerm)
      })
      .sort((left, right) => compareClients(left, right, sortBy))

    const transientClients = queue.filter((client) => client.status === "served" || client.status === "left_angry")
    return [...filtered, ...transientClients]
  }, [filter, queue, searchTerm, sortBy, waitingClients])

  const isOverloaded = waitingClients.length > 5
  const criticalCount = waitingClients.filter((client) => client.patience <= 35).length

  return (
    <motion.div
      initial={{ x: -40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="flex flex-col h-full w-72 border-r border-game-border bg-game-overlay/40 backdrop-blur-md"
    >
      {/* Header */}
      <div className="border-b border-game-border px-3 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div>
              <span className="text-xs font-black uppercase tracking-[0.15em] text-muted-foreground">Fila</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {criticalCount > 0 && (
              <span className="rounded-full border border-red-500/20 bg-red-500/10 px-2 py-0.5 text-[10px] font-black text-red-300">
                {criticalCount} urgentes
              </span>
            )}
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
                  : "bg-game-surface-hover text-secondary-foreground border border-game-border"
              }`}
            >
              {waitingClients.length}
            </motion.span>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar cliente"
              className="h-9 w-full rounded-xl border border-game-border bg-game-surface pl-9 pr-3 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-emerald-500/30"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {queueFilters.map((item) => (
              <button
                key={item.key}
                onClick={() => setFilter(item.key)}
                className={`rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] transition-all ${
                  filter === item.key
                    ? "border-emerald-500/25 bg-emerald-500/12 text-emerald-300"
                    : "border-game-border bg-game-surface text-muted-foreground hover:bg-game-surface-hover hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-thin">
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              <ArrowDownWideNarrow className="h-3 w-3" />
              Ordem
            </span>
            {queueSorts.map((item) => (
              <button
                key={item.key}
                onClick={() => setSortBy(item.key)}
                className={`rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.12em] transition-all ${
                  sortBy === item.key
                    ? "border-cyan-500/25 bg-cyan-500/12 text-cyan-300"
                    : "border-game-border bg-game-surface text-muted-foreground hover:bg-game-surface-hover hover:text-foreground"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2 scrollbar-thin">
        <AnimatePresence mode="popLayout">
          {visibleClients.map((client) => (
            <ClientCard
              key={client.id}
              client={client}
              isSelected={selectedClient?.id === client.id}
            />
          ))}
        </AnimatePresence>

        {visibleClients.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-16 text-muted-foreground/60"
          >
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
            >
              <Users className="w-10 h-10 mb-3 opacity-30" />
            </motion.div>
            <p className="text-xs font-semibold">Nenhum cliente neste recorte</p>
            <p className="text-[10px] text-muted-foreground/40 mt-0.5">Ajuste busca, filtro ou aguarde novos atendimentos</p>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}
