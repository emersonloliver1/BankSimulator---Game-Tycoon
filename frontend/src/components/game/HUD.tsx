"use client"

import { useState, useEffect } from "react"
import { motion, useMotionValue, animate } from "framer-motion"
import {
  Trophy, Target, Bell, TrendingUp, TrendingDown,
  Sun, Sunset, Landmark, Activity, Zap, UsersRound,
  Settings,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import { api } from "@/lib/api"
import { ROLE_LABELS, SCENARIO_LABELS } from "@/lib/types"
import type { DayPeriod, EconomicScenario, GameEvent } from "@/lib/types"
// Timer removed — mood system replaces patience/timer
import { ThemeToggle } from "@/components/ThemeToggle"

const periodConfig: Record<DayPeriod, { icon: typeof Sun; label: string; gradient: string; iconColor: string }> = {
  morning: { icon: Sun, label: "Manhã", gradient: "from-amber-500/20 via-orange-500/10 to-transparent", iconColor: "text-amber-400" },
  afternoon: { icon: Sunset, label: "Tarde", gradient: "from-orange-500/20 via-rose-500/10 to-transparent", iconColor: "text-orange-400" },
}

const scenarioConfig: Record<EconomicScenario, { color: string; bg: string; pulse: boolean }> = {
  stable: { color: "text-emerald-400", bg: "bg-emerald-500/10", pulse: false },
  growth: { color: "text-amber-300", bg: "bg-amber-500/10", pulse: false },
  recession: { color: "text-orange-400", bg: "bg-orange-500/10", pulse: false },
  crisis: { color: "text-red-400", bg: "bg-red-500/10", pulse: true },
}

function formatAnimatedValue(v: number, prefix: string) {
  return `${prefix}${Math.trunc(v).toLocaleString("pt-BR")}`
}

function AnimatedNumber({ value, prefix = "" }: { value: number; prefix?: string }) {
  const [display, setDisplay] = useState(() => formatAnimatedValue(value, prefix))
  const motionVal = useMotionValue(value)

  useEffect(() => {
    const controls = animate(motionVal, value, {
      duration: 0.8,
      ease: "easeOut",
      onUpdate: (v) => setDisplay(formatAnimatedValue(v, prefix)),
    })
    return controls.stop
  }, [value, prefix, motionVal])

  return <span className="tabular-nums">{display}</span>
}

function HUDRegulatoryBadges({ sessionId }: { sessionId: number }) {
  const [basel, setBasel] = useState<{ ratio: number; status: string } | null>(null)
  const [available, setAvailable] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [b, t] = await Promise.all([
          api.getBasel(sessionId).catch(() => null),
          api.getCompulsory(sessionId).catch(() => null),
        ])
        if (cancelled) return
        if (b) setBasel({ ratio: b.basel_ratio, status: b.status })
        if (t) setAvailable(t.available_cash)
      } catch { /* silent */ }
    }
    load()
    const interval = setInterval(load, 15000)
    return () => { cancelled = true; clearInterval(interval) }
  }, [sessionId])

  if (!basel && available == null) return null

  const baselColor = !basel ? 'text-muted-foreground' :
    basel.status === 'adequate' ? 'text-emerald-400' :
    basel.status === 'warning' ? 'text-yellow-400' :
    basel.status === 'critical' ? 'text-orange-400' : 'text-red-400'

  const baselPulse = basel?.status === 'critical' || basel?.status === 'intervention'

  return (
    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
      {basel && (
        <span className={`text-[9px] font-bold tabular-nums ${baselColor} ${baselPulse ? 'animate-pulse' : ''}`}>
          Basileia {basel.ratio.toFixed(1)}%
        </span>
      )}
      {available != null && (
        <span className={`text-[9px] font-bold tabular-nums ${available < 0 ? 'text-red-400' : 'text-sky-400/70'}`}>
          Disp R$ {Math.trunc(available).toLocaleString('pt-BR')}
        </span>
      )}
    </div>
  )
}

function ReputationBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="relative w-20 h-1.5 rounded-full bg-game-track overflow-hidden">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 1, ease: "easeOut" }}
          style={{
            background: value > 70
              ? "linear-gradient(90deg, #10b981, #34d399)"
              : value > 40
                ? "linear-gradient(90deg, #f59e0b, #fbbf24)"
                : "linear-gradient(90deg, #ef4444, #f87171)",
          }}
        />
        {/* Shimmer effect */}
        <motion.div
          className="absolute inset-y-0 w-8 bg-gradient-to-r from-transparent via-white/20 to-transparent"
          animate={{ x: [-32, 80] }}
          transition={{ repeat: Infinity, duration: 2, ease: "linear", repeatDelay: 3 }}
        />
      </div>
      <span className="text-xs font-bold tabular-nums text-secondary-foreground">{value}</span>
    </div>
  )
}

function NewsTicker() {
  const { events, notifications } = useGameStore()
  const items = [
    ...notifications.slice(-3).map((n) => n.message),
    ...events.slice(-2).map((e) => e.title),
  ]
  if (items.length === 0) return null

  return (
    <div className="absolute bottom-0 left-0 right-0 h-6 overflow-hidden border-t border-game-border bg-game-overlay/40">
      <motion.div
        className="flex items-center gap-8 whitespace-nowrap h-full"
        animate={{ x: ["100%", "-100%"] }}
        transition={{ repeat: Infinity, duration: 20, ease: "linear" }}
      >
        {items.map((item, i) => (
          <span key={i} className="flex items-center gap-2 text-[10px] text-muted-foreground">
            <Zap className="w-3 h-3 text-amber-500/60" />
            {item}
          </span>
        ))}
      </motion.div>
    </div>
  )
}

const EVENT_TYPE_CONFIG: Record<string, { color: string; bg: string; isNegative: boolean }> = {
  crisis: { color: "text-red-400", bg: "bg-red-500/10", isNegative: true },
  competitor: { color: "text-orange-400", bg: "bg-orange-500/10", isNegative: true },
  regulation: { color: "text-amber-400", bg: "bg-amber-500/10", isNegative: false },
  pandemic: { color: "text-red-400", bg: "bg-red-500/10", isNegative: true },
  boom: { color: "text-emerald-400", bg: "bg-emerald-500/10", isNegative: false },
  bank_run: { color: "text-red-400", bg: "bg-red-500/10", isNegative: true },
  tech_innovation: { color: "text-cyan-400", bg: "bg-cyan-500/10", isNegative: false },
  government_stimulus: { color: "text-emerald-400", bg: "bg-emerald-500/10", isNegative: false },
  fraud_scandal: { color: "text-orange-400", bg: "bg-orange-500/10", isNegative: true },
  interest_rate_shock: { color: "text-red-400", bg: "bg-red-500/10", isNegative: true },
  consumer_confidence: { color: "text-emerald-400", bg: "bg-emerald-500/10", isNegative: false },
  natural_disaster: { color: "text-red-400", bg: "bg-red-500/10", isNegative: true },
}

function getActiveEvents(events: GameEvent[], currentDay: number): GameEvent[] {
  return events.filter((e) => {
    const duration = e.duration_days ?? 1
    return e.day <= currentDay && currentDay < e.day + duration
  })
}

function ActiveEventsIndicator({ events, currentDay }: { events: GameEvent[]; currentDay: number }) {
  const active = getActiveEvents(events, currentDay)
  if (active.length === 0) return null

  const hasNegative = active.some((e) => EVENT_TYPE_CONFIG[e.event_type]?.isNegative)

  return (
    <div className="flex items-center gap-1.5">
      {active.map((event) => {
        const config = EVENT_TYPE_CONFIG[event.event_type] || { color: "text-muted-foreground", bg: "bg-game-surface", isNegative: false }
        const remaining = (event.duration_days ?? 1) - (currentDay - event.day)
        return (
          <motion.div
            key={event.id}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-md ${config.bg} border border-game-border`}
            title={`${event.title}: ${event.description} (${remaining}d restantes)`}
          >
            {config.isNegative && (
              <motion.div
                className="w-1.5 h-1.5 rounded-full bg-red-500"
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ repeat: Infinity, duration: 0.8 }}
              />
            )}
            <span className={`text-[9px] font-bold ${config.color} truncate max-w-[80px]`}>
              {event.title.split(" ").slice(0, 2).join(" ")}
            </span>
            <span className="text-[8px] text-muted-foreground font-mono">{remaining}d</span>
          </motion.div>
        )
      })}
      {hasNegative && (
        <motion.div
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ repeat: Infinity, duration: 1.5 }}
        >
          <Zap className="w-3 h-3 text-red-400" />
        </motion.div>
      )}
    </div>
  )
}

function RoleSwitcher() {
  const { session } = useGameStore()
  if (!session) return null

  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/10">
      <p className="text-[10px] font-black text-sky-300 uppercase tracking-wider">
        {ROLE_LABELS[session.player_role]}
      </p>
    </div>
  )
}

export function HUD() {
  const { session, bank, goals, events, togglePanel, portfolio, unreadNotifications, toggleNotificationCenter } = useGameStore()
  const [interbankDebt, setInterbankDebt] = useState(0)

  useEffect(() => {
    if (!session) return
    api.getInterbankSummary(session.id)
      .then((d) => setInterbankDebt(d.total_debt))
      .catch(() => { })
    const interval = setInterval(() => {
      api.getInterbankSummary(session.id)
        .then((d) => setInterbankDebt(d.total_debt))
        .catch(() => { })
    }, 15000)
    return () => clearInterval(interval)
  }, [session?.id, session?.current_day, session?.current_period]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!session || !bank) return null

  const period = periodConfig[session.current_period]
  const scenario = scenarioConfig[session.economic_scenario]
  const PeriodIcon = period.icon
  const goalsCompleted = goals.filter((g) => g.is_completed).length

  const stagger = { hidden: {}, visible: { transition: { staggerChildren: 0.06 } } }
  const fadeUp = { hidden: { y: -10, opacity: 0 }, visible: { y: 0, opacity: 1 } }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={stagger}
      className="relative z-50 bg-game-overlay backdrop-blur-xl border-b border-game-border"
    >
      {/* Period gradient overlay */}
      <div className={`absolute inset-0 bg-gradient-to-r ${period.gradient} pointer-events-none`} />

      <div className="relative flex items-center justify-between px-5 py-2.5">
        {/* Left: Bank Identity + Money */}
        <div className="flex items-center gap-5">
          <motion.div variants={fadeUp} className="flex items-center gap-2.5">
            <div className="relative">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                <Landmark className="w-4.5 h-4.5 text-emerald-400" />
              </div>
              <motion.div
                className="absolute -inset-1 rounded-xl bg-emerald-500/10 blur-sm -z-10"
                animate={{ opacity: [0.3, 0.6, 0.3] }}
                transition={{ repeat: Infinity, duration: 3 }}
              />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-semibold leading-none mb-0.5">{bank.name}</p>
              <div className="flex items-center gap-1.5">
                <span className={`text-lg font-black leading-none ${bank.capital < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  <AnimatedNumber value={bank.capital} prefix="R$ " />
                </span>
              </div>
              {interbankDebt > 0 && (
                <div className="flex items-center gap-1 mt-0.5">
                  <Zap className="w-2.5 h-2.5 text-red-400" />
                  <span className="text-[9px] font-bold text-red-400/80 tabular-nums">
                    Divida: R$ {Math.trunc(interbankDebt).toLocaleString('pt-BR')}
                  </span>
                </div>
              )}
              <HUDRegulatoryBadges sessionId={session.id} />
            </div>
          </motion.div>

          <motion.div variants={fadeUp} className="flex flex-col items-center gap-0.5">
            <div className="flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-sm font-black text-foreground tabular-nums">{session.score.toLocaleString()}</span>
            </div>
            <span className="text-[8px] uppercase tracking-widest text-muted-foreground">Score</span>
          </motion.div>

          <motion.div variants={fadeUp} className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5">
              {bank.reputation > 50 ? (
                <TrendingUp className="w-3 h-3 text-emerald-400" />
              ) : (
                <TrendingDown className="w-3 h-3 text-red-400" />
              )}
              <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">Reputação</span>
            </div>
            <ReputationBar value={bank.reputation} />
          </motion.div>
        </div>

        {/* Center: Day + Period */}
        <div className="flex items-center gap-4">
          <motion.div variants={fadeUp} className="flex items-center gap-3 px-4 py-1.5 rounded-xl bg-game-surface border border-game-border">
            <div className="flex flex-col items-center">
              <span className="text-2xl font-black text-foreground leading-none tabular-nums">{session.current_day}</span>
              <span className="text-[8px] uppercase tracking-widest text-muted-foreground">/ 5</span>
            </div>
            <div className="w-px h-8 bg-game-border" />
            <div className="flex items-center gap-1.5">
              <motion.div
                animate={session.current_period === "morning" ? { rotate: 360 } : {}}
                transition={{ repeat: Infinity, duration: 8, ease: "linear" }}
              >
                <PeriodIcon className={`w-4 h-4 ${period.iconColor}`} />
              </motion.div>
              <div>
                <p className={`text-sm font-bold ${period.iconColor} leading-none`}>{period.label}</p>
                <p className="text-[8px] uppercase tracking-widest text-muted-foreground">Sem {session.week_number}</p>
              </div>
            </div>
          </motion.div>

          {/* Active events indicator */}
          <ActiveEventsIndicator events={events} currentDay={session.current_day} />
        </div>

        {/* Right: Role + Economy + Goals + Theme + Bell */}
        <div className="flex items-center gap-3">
          <motion.div variants={fadeUp}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${scenario.bg} border border-game-border`}
          >
            <Activity className={`w-3.5 h-3.5 ${scenario.color}`} />
            <div>
              <p className={`text-[10px] font-bold ${scenario.color} leading-none`}>
                {SCENARIO_LABELS[session.economic_scenario]}
              </p>
              <p className="text-[8px] text-muted-foreground">Selic {session.selic_rate}%</p>
            </div>
            {scenario.pulse && (
              <motion.div
                className="w-1.5 h-1.5 rounded-full bg-red-500"
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ repeat: Infinity, duration: 0.8 }}
              />
            )}
          </motion.div>

          {/* Market position indicator */}
          <motion.button variants={fadeUp}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => togglePanel("market")}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors"
          >
            <TrendingUp className="w-3.5 h-3.5 text-orange-400" />
            <p className="text-[10px] font-bold text-foreground">Mercado</p>
          </motion.button>

          {/* Shareholder indicator */}
          {bank && bank.founder_shares_pct !== undefined && bank.founder_shares_pct < 100 && (
            <motion.button variants={fadeUp}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => togglePanel("shareholders")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-game-border ${bank.is_public ? "bg-emerald-500/10 border-emerald-500/20" : "bg-game-surface"
                }`}
            >
              <span className="text-[10px] font-bold text-purple-400">{bank.founder_shares_pct?.toFixed(0)}%</span>
              {bank.is_public && <span className="text-[8px] text-emerald-400 font-bold">IPO</span>}
            </motion.button>
          )}

          <motion.div variants={fadeUp}>
            <RoleSwitcher />
          </motion.div>

          {portfolio && (
            <motion.div variants={fadeUp}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-game-border ${portfolio.total / portfolio.limit > 0.9
                  ? "bg-amber-500/10 border-amber-500/20"
                  : "bg-game-surface"
                }`}
            >
              <UsersRound className={`w-3.5 h-3.5 ${portfolio.total / portfolio.limit > 0.9 ? "text-amber-400" : "text-cyan-400"}`} />
              <div>
                <p className="text-[10px] font-black text-foreground tabular-nums leading-none">
                  {portfolio.total}<span className="text-muted-foreground">/{portfolio.limit}</span>
                </p>
                <p className="text-[7px] uppercase tracking-wider text-muted-foreground">Carteira</p>
              </div>
            </motion.div>
          )}

          <motion.button
            variants={fadeUp}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => togglePanel("goals")}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-game-surface border border-game-border hover:bg-emerald-500/10 hover:border-emerald-500/20 transition-all"
          >
            <Target className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-xs font-black text-foreground tabular-nums">{goalsCompleted}<span className="text-muted-foreground">/{goals.length}</span></span>
          </motion.button>

          <motion.button
            variants={fadeUp}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => togglePanel("policy")}
            className="p-2 rounded-lg bg-game-surface border border-game-border hover:bg-cyan-500/10 hover:border-cyan-500/20 transition-all"
            title="Politicas do Banco"
          >
            <Settings className="w-3.5 h-3.5 text-cyan-400" />
          </motion.button>

          <motion.div variants={fadeUp}>
            <ThemeToggle />
          </motion.div>

          <motion.button
            variants={fadeUp}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={toggleNotificationCenter}
            className="relative p-2 rounded-lg hover:bg-game-surface-hover transition-colors"
          >
            <Bell className="w-4 h-4 text-muted-foreground" />
            {unreadNotifications > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full text-[9px] font-black text-white flex items-center justify-center shadow-lg shadow-red-500/30"
              >
                {unreadNotifications > 9 ? "9+" : unreadNotifications}
              </motion.span>
            )}
          </motion.button>
        </div>
      </div>

      <NewsTicker />
    </motion.div>
  )
}
