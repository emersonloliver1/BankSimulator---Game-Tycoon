"use client"

import { motion, AnimatePresence } from "framer-motion"
import {
  X, DollarSign, Users, Package, Zap, Target,
  UserMinus, GraduationCap, CheckCircle2, Circle,
  TrendingUp, Wallet, BarChart3, Star,
} from "lucide-react"
import { useGameStore } from "@/lib/store"

function formatMoney(v: number): string {
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(0)}`
}

const panels: Record<string, { icon: typeof DollarSign; label: string; color: string }> = {
  finances: { icon: DollarSign, label: "Financas", color: "emerald" },
  team: { icon: Users, label: "Equipe", color: "sky" },
  products: { icon: Package, label: "Produtos", color: "violet" },
  events: { icon: Zap, label: "Eventos", color: "amber" },
  goals: { icon: Target, label: "Metas", color: "emerald" },
}

function FinancesPanel() {
  const { bank, session } = useGameStore()
  if (!bank) return null

  return (
    <div className="space-y-3">
      <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-transparent border border-emerald-500/10">
        <div className="flex items-center gap-2 mb-2">
          <Wallet className="w-4 h-4 text-emerald-400" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400/80">Capital</span>
        </div>
        <p className="text-2xl font-black text-emerald-300">{formatMoney(bank.capital)}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.05]">
          <p className="text-[9px] uppercase tracking-wider text-zinc-600 font-bold mb-1">Valuation</p>
          <p className="text-base font-black text-sky-400">{formatMoney(bank.valuation)}</p>
        </div>
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.05]">
          <p className="text-[9px] uppercase tracking-wider text-zinc-600 font-bold mb-1">Reputacao</p>
          <div className="flex items-center gap-2">
            <p className="text-base font-black text-zinc-200">{bank.reputation}%</p>
            <TrendingUp className={`w-3 h-3 ${bank.reputation > 50 ? "text-emerald-400" : "text-red-400"}`} />
          </div>
        </div>
      </div>

      {session && (
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.05]">
          <p className="text-[9px] uppercase tracking-wider text-zinc-600 font-bold mb-2">Indicadores</p>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Selic</span>
              <span className="font-bold text-zinc-300">{session.selic_rate}%</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Inflacao</span>
              <span className="font-bold text-zinc-300">{session.inflation}%</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SkillRing({ value, color, size = 28 }: { value: number; color: string; size?: number }) {
  const r = (size - 4) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - value / 100)
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="3" />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth="3"
        strokeLinecap="round" strokeDasharray={c} strokeDashoffset={offset}
        style={{ transition: "stroke-dashoffset 0.6s ease" }}
      />
    </svg>
  )
}

function TeamPanel() {
  const { employees, trainEmployee, fireEmployee, session } = useGameStore()
  const canManage = session?.player_role === "manager" || session?.player_role === "director" || session?.player_role === "owner"

  return (
    <div className="space-y-2">
      {employees.map((emp) => (
        <motion.div
          key={emp.id}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.05] hover:bg-white/[0.05] transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="relative">
              <SkillRing value={emp.skill} color="#0ea5e9" />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-[8px] font-black text-zinc-300">{emp.skill}</span>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-zinc-200 truncate">{emp.name}</p>
              <p className="text-[10px] text-zinc-500 capitalize">{emp.role} · {formatMoney(emp.salary)}/mes</p>
            </div>
            {canManage && (
              <div className="flex gap-1">
                <motion.button
                  whileHover={{ scale: 1.15 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => trainEmployee(session!.id, emp.id)}
                  className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-zinc-600 hover:text-emerald-400 transition-all"
                  title="Treinar"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.15 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => fireEmployee(session!.id, emp.id)}
                  className="p-1.5 rounded-lg hover:bg-red-500/15 text-zinc-600 hover:text-red-400 transition-all"
                  title="Demitir"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            )}
          </div>
          {/* Motivation bar */}
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[8px] uppercase tracking-wider text-zinc-600 w-14">Moral</span>
            <div className="flex-1 h-1 rounded-full bg-zinc-800 overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                animate={{ width: `${emp.motivation}%` }}
                style={{
                  background: emp.motivation > 60 ? "linear-gradient(90deg, #10b981, #34d399)" :
                    emp.motivation > 30 ? "linear-gradient(90deg, #f59e0b, #fbbf24)" :
                    "linear-gradient(90deg, #ef4444, #f87171)",
                }}
              />
            </div>
            <span className="text-[9px] font-bold tabular-nums text-zinc-500">{emp.motivation}</span>
          </div>
        </motion.div>
      ))}
      {employees.length === 0 && (
        <p className="text-xs text-zinc-700 text-center py-8">Nenhum funcionario</p>
      )}
    </div>
  )
}

function ProductsPanel() {
  const { products } = useGameStore()
  return (
    <div className="space-y-2">
      {products.map((p) => (
        <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.05]">
          <div>
            <p className="text-sm font-bold text-zinc-200">{p.name}</p>
            <p className="text-[10px] text-zinc-500 capitalize">{p.product_type.replace(/_/g, " ")}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-black text-emerald-400 tabular-nums">{p.interest_rate}%</p>
            <p className="text-[9px] text-zinc-600">a.a.</p>
          </div>
        </div>
      ))}
    </div>
  )
}

function EventsPanel() {
  const { events } = useGameStore()
  return (
    <div className="space-y-2">
      {events.length === 0 && (
        <p className="text-xs text-zinc-700 text-center py-8">Nenhum evento ainda</p>
      )}
      {[...events].reverse().map((ev, i) => (
        <motion.div
          key={ev.id}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.05 }}
          className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.05]"
        >
          <div className="flex items-center gap-2 mb-1">
            <div className="w-5 h-5 rounded bg-amber-500/15 flex items-center justify-center">
              <Zap className="w-3 h-3 text-amber-400" />
            </div>
            <p className="text-sm font-bold text-zinc-200">{ev.title}</p>
          </div>
          <p className="text-[11px] text-zinc-400 leading-relaxed">{ev.description}</p>
          <p className="text-[9px] text-zinc-700 mt-1 font-mono">Dia {ev.day}</p>
        </motion.div>
      ))}
    </div>
  )
}

function GoalsPanel() {
  const { goals } = useGameStore()
  return (
    <div className="space-y-2">
      {goals.map((g, i) => {
        const pct = Math.min(100, (g.current_value / g.target_value) * 100)
        return (
          <motion.div
            key={g.id}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`p-3 rounded-xl border transition-all ${
              g.is_completed
                ? "bg-emerald-500/[0.06] border-emerald-500/15"
                : "bg-white/[0.03] border-white/[0.05]"
            }`}
          >
            <div className="flex items-center gap-2 mb-2">
              {g.is_completed ? (
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }}>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </motion.div>
              ) : (
                <Circle className="w-4 h-4 text-zinc-700" />
              )}
              <p className={`text-sm font-semibold flex-1 ${g.is_completed ? "text-emerald-300" : "text-zinc-300"}`}>
                {g.description}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 rounded-full bg-zinc-800 overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  style={{
                    background: g.is_completed
                      ? "linear-gradient(90deg, #10b981, #34d399)"
                      : `linear-gradient(90deg, #0ea5e9, #38bdf8)`,
                  }}
                />
              </div>
              <span className="text-[10px] font-mono font-bold tabular-nums text-zinc-500 min-w-[3rem] text-right">
                {Math.round(g.current_value)}/{g.target_value}
              </span>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}

const panelComponents: Record<string, () => React.ReactNode> = {
  finances: FinancesPanel,
  team: TeamPanel,
  products: ProductsPanel,
  events: EventsPanel,
  goals: GoalsPanel,
}

export function SidePanel() {
  const { sidePanel, togglePanel } = useGameStore()

  return (
    <>
      {/* Tab rail */}
      <div className="flex flex-col gap-1.5 p-2 border-l border-white/[0.04] bg-black/30">
        {Object.entries(panels).map(([key, { icon: Icon, label }]) => (
          <motion.button
            key={key}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => togglePanel(key as any)}
            className={`relative flex items-center justify-center w-10 h-10 rounded-xl transition-all group ${
              sidePanel === key
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 shadow-lg shadow-emerald-900/10"
                : "text-zinc-600 hover:text-zinc-300 hover:bg-white/[0.04] border border-transparent"
            }`}
            title={label}
          >
            <Icon className="w-4 h-4" />

            {/* Tooltip */}
            <div className="absolute right-full mr-2 px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[10px] font-bold text-zinc-300 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap">
              {label}
            </div>
          </motion.button>
        ))}
      </div>

      {/* Panel content */}
      <AnimatePresence>
        {sidePanel && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 300, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="flex flex-col border-l border-white/[0.04] bg-black/50 backdrop-blur-xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.04]">
              <div className="flex items-center gap-2">
                <Star className="w-3.5 h-3.5 text-zinc-600" />
                <span className="text-xs font-black uppercase tracking-[0.15em] text-zinc-400">
                  {panels[sidePanel]?.label}
                </span>
              </div>
              <motion.button
                whileHover={{ scale: 1.1, rotate: 90 }}
                whileTap={{ scale: 0.9 }}
                onClick={() => togglePanel(sidePanel as any)}
                className="p-1.5 rounded-lg hover:bg-white/[0.05] text-zinc-600 hover:text-zinc-300 transition-all"
              >
                <X className="w-3.5 h-3.5" />
              </motion.button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-3 scrollbar-thin">
              {(() => {
                const Panel = panelComponents[sidePanel]
                return Panel ? <Panel /> : null
              })()}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
