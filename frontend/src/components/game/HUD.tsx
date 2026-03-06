"use client"

import { useState, useEffect, useRef } from "react"
import { motion, AnimatePresence, useMotionValue, useTransform, animate } from "framer-motion"
import {
  DollarSign, Clock, Trophy, Target, Bell, TrendingUp, TrendingDown,
  Sun, Sunset, Moon, Landmark, Activity, Zap, ChevronRight,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import { ROLE_LABELS, SCENARIO_LABELS } from "@/lib/types"
import type { DayPeriod, EconomicScenario } from "@/lib/types"
import { useTimer } from "@/hooks/useTimer"

const periodConfig: Record<DayPeriod, { icon: typeof Sun; label: string; gradient: string; iconColor: string }> = {
  morning: { icon: Sun, label: "Manhã", gradient: "from-amber-500/20 via-orange-500/10 to-transparent", iconColor: "text-amber-400" },
  afternoon: { icon: Sunset, label: "Tarde", gradient: "from-orange-500/20 via-rose-500/10 to-transparent", iconColor: "text-orange-400" },
  end_of_day: { icon: Moon, label: "Noite", gradient: "from-indigo-500/20 via-purple-500/10 to-transparent", iconColor: "text-indigo-400" },
}

const scenarioConfig: Record<EconomicScenario, { color: string; bg: string; pulse: boolean }> = {
  stable: { color: "text-emerald-400", bg: "bg-emerald-500/10", pulse: false },
  growth: { color: "text-amber-300", bg: "bg-amber-500/10", pulse: false },
  recession: { color: "text-orange-400", bg: "bg-orange-500/10", pulse: false },
  crisis: { color: "text-red-400", bg: "bg-red-500/10", pulse: true },
}

function AnimatedNumber({ value, prefix = "" }: { value: number; prefix?: string }) {
  const motionVal = useMotionValue(0)
  const rounded = useTransform(motionVal, (v) => {
    if (v >= 1_000_000) return `${prefix}${(v / 1_000_000).toFixed(1)}M`
    if (v >= 1_000) return `${prefix}${(v / 1_000).toFixed(1)}K`
    return `${prefix}${Math.round(v).toLocaleString("pt-BR")}`
  })
  const [display, setDisplay] = useState(`${prefix}0`)

  useEffect(() => {
    const controls = animate(motionVal, value, {
      duration: 0.8,
      ease: "easeOut",
      onUpdate: (v) => setDisplay(rounded.get()),
    })
    return controls.stop
  }, [value, motionVal, rounded])

  return <span className="tabular-nums">{display}</span>
}

function CircularTimer({ timeLeft, total }: { timeLeft: number; total: number }) {
  const pct = timeLeft / total
  const radius = 18
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference * (1 - pct)
  const isUrgent = timeLeft < 60
  const isCritical = timeLeft < 30
  const m = Math.floor(timeLeft / 60)
  const s = timeLeft % 60

  return (
    <motion.div
      animate={isCritical ? { scale: [1, 1.05, 1] } : {}}
      transition={isCritical ? { repeat: Infinity, duration: 0.5 } : {}}
      className="relative flex items-center gap-2"
    >
      <div className="relative w-11 h-11">
        {/* Glow */}
        {isUrgent && (
          <motion.div
            className="absolute inset-0 rounded-full bg-red-500/20 blur-md"
            animate={{ opacity: [0.3, 0.6, 0.3] }}
            transition={{ repeat: Infinity, duration: 1 }}
          />
        )}
        <svg className="w-11 h-11 -rotate-90" viewBox="0 0 44 44">
          <circle cx="22" cy="22" r={radius} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="3" />
          <motion.circle
            cx="22" cy="22" r={radius} fill="none"
            stroke={isCritical ? "#ef4444" : isUrgent ? "#f59e0b" : "#10b981"}
            strokeWidth="3" strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            style={{ filter: isUrgent ? "drop-shadow(0 0 4px rgba(239,68,68,0.5))" : "drop-shadow(0 0 3px rgba(16,185,129,0.3))" }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <Clock className={`w-3.5 h-3.5 ${isCritical ? "text-red-400" : isUrgent ? "text-amber-400" : "text-emerald-400"}`} />
        </div>
      </div>
      <div className="flex flex-col">
        <span className={`text-lg font-mono font-black tracking-tighter tabular-nums leading-none ${
          isCritical ? "text-red-400" : isUrgent ? "text-amber-400" : "text-zinc-100"
        }`}>
          {m.toString().padStart(2, "0")}:{s.toString().padStart(2, "0")}
        </span>
        <span className="text-[9px] uppercase tracking-widest text-zinc-600 font-semibold">Restante</span>
      </div>
    </motion.div>
  )
}

function ReputationBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="relative w-20 h-1.5 rounded-full bg-zinc-800/80 overflow-hidden">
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
      <span className="text-xs font-bold tabular-nums text-zinc-300">{value}</span>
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
    <div className="absolute bottom-0 left-0 right-0 h-6 overflow-hidden border-t border-zinc-800/30 bg-black/40">
      <motion.div
        className="flex items-center gap-8 whitespace-nowrap h-full"
        animate={{ x: ["100%", "-100%"] }}
        transition={{ repeat: Infinity, duration: 20, ease: "linear" }}
      >
        {items.map((item, i) => (
          <span key={i} className="flex items-center gap-2 text-[10px] text-zinc-500">
            <Zap className="w-3 h-3 text-amber-500/60" />
            {item}
          </span>
        ))}
      </motion.div>
    </div>
  )
}

export function HUD() {
  const { session, bank, goals, notifications, togglePanel } = useGameStore()
  const { timeLeft } = useTimer()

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
      className="relative z-50 bg-black/70 backdrop-blur-xl border-b border-white/[0.04]"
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
              <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-600 font-semibold leading-none mb-0.5">{bank.name}</p>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-black text-emerald-400 leading-none">
                  <AnimatedNumber value={bank.capital} prefix="R$ " />
                </span>
              </div>
            </div>
          </motion.div>

          <motion.div variants={fadeUp} className="flex flex-col items-center gap-0.5">
            <div className="flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-sm font-black text-zinc-100 tabular-nums">{session.score.toLocaleString()}</span>
            </div>
            <span className="text-[8px] uppercase tracking-widest text-zinc-600">Score</span>
          </motion.div>

          <motion.div variants={fadeUp} className="flex flex-col gap-0.5">
            <div className="flex items-center gap-1.5">
              {bank.reputation > 50 ? (
                <TrendingUp className="w-3 h-3 text-emerald-400" />
              ) : (
                <TrendingDown className="w-3 h-3 text-red-400" />
              )}
              <span className="text-[9px] uppercase tracking-wider text-zinc-500 font-semibold">Reputação</span>
            </div>
            <ReputationBar value={bank.reputation} />
          </motion.div>
        </div>

        {/* Center: Day + Timer */}
        <div className="flex items-center gap-4">
          <motion.div variants={fadeUp} className="flex items-center gap-3 px-4 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.05]">
            <div className="flex flex-col items-center">
              <span className="text-2xl font-black text-zinc-100 leading-none tabular-nums">{session.current_day}</span>
              <span className="text-[8px] uppercase tracking-widest text-zinc-600">/ 5</span>
            </div>
            <div className="w-px h-8 bg-white/[0.06]" />
            <div className="flex items-center gap-1.5">
              <motion.div
                animate={session.current_period === "morning" ? { rotate: 360 } : {}}
                transition={{ repeat: Infinity, duration: 8, ease: "linear" }}
              >
                <PeriodIcon className={`w-4 h-4 ${period.iconColor}`} />
              </motion.div>
              <div>
                <p className={`text-sm font-bold ${period.iconColor} leading-none`}>{period.label}</p>
                <p className="text-[8px] uppercase tracking-widest text-zinc-600">Sem {session.week_number}</p>
              </div>
            </div>
          </motion.div>

          <motion.div variants={fadeUp}>
            <CircularTimer timeLeft={timeLeft} total={session.timer_duration} />
          </motion.div>
        </div>

        {/* Right: Role + Economy + Goals + Bell */}
        <div className="flex items-center gap-3">
          <motion.div variants={fadeUp}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${scenario.bg} border border-white/[0.05]`}
          >
            <Activity className={`w-3.5 h-3.5 ${scenario.color}`} />
            <div>
              <p className={`text-[10px] font-bold ${scenario.color} leading-none`}>
                {SCENARIO_LABELS[session.economic_scenario]}
              </p>
              <p className="text-[8px] text-zinc-600">Selic {session.selic_rate}%</p>
            </div>
            {scenario.pulse && (
              <motion.div
                className="w-1.5 h-1.5 rounded-full bg-red-500"
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ repeat: Infinity, duration: 0.8 }}
              />
            )}
          </motion.div>

          <motion.div variants={fadeUp}
            className="px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/10"
          >
            <p className="text-[10px] font-black text-sky-300 uppercase tracking-wider">
              {ROLE_LABELS[session.player_role]}
            </p>
          </motion.div>

          <motion.button
            variants={fadeUp}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => togglePanel("goals")}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.05] hover:bg-emerald-500/10 hover:border-emerald-500/20 transition-all"
          >
            <Target className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-xs font-black text-zinc-200 tabular-nums">{goalsCompleted}<span className="text-zinc-600">/{goals.length}</span></span>
          </motion.button>

          <motion.button
            variants={fadeUp}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="relative p-2 rounded-lg hover:bg-white/[0.04] transition-colors"
          >
            <Bell className="w-4 h-4 text-zinc-500" />
            {notifications.length > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full text-[9px] font-black text-white flex items-center justify-center shadow-lg shadow-red-500/30"
              >
                {notifications.length}
              </motion.span>
            )}
          </motion.button>
        </div>
      </div>

      <NewsTicker />
    </motion.div>
  )
}
