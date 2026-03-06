"use client"

import { useEffect, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Landmark, DoorOpen, Lock, Briefcase, Users2, Monitor,
  ArrowRight, Wifi, Sparkles, Shield,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import type { DayPeriod } from "@/lib/types"

const periodAtmosphere: Record<DayPeriod, { bg: string; glow1: string; glow2: string; floorTint: string }> = {
  morning: {
    bg: "from-amber-950/10 via-transparent to-transparent",
    glow1: "bg-amber-500/8",
    glow2: "bg-orange-500/5",
    floorTint: "bg-amber-900/[0.02]",
  },
  afternoon: {
    bg: "from-cyan-950/10 via-transparent to-transparent",
    glow1: "bg-cyan-500/6",
    glow2: "bg-emerald-500/4",
    floorTint: "bg-cyan-900/[0.01]",
  },
  end_of_day: {
    bg: "from-indigo-950/15 via-transparent to-transparent",
    glow1: "bg-indigo-500/8",
    glow2: "bg-violet-500/5",
    floorTint: "bg-indigo-900/[0.03]",
  },
}

function Particles() {
  const [particles] = useState(() =>
    Array.from({ length: 15 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 2 + 1,
      duration: Math.random() * 10 + 8,
      delay: Math.random() * 5,
    }))
  )

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full bg-emerald-400/20"
          style={{ width: p.size, height: p.size, left: `${p.x}%`, top: `${p.y}%` }}
          animate={{
            y: [0, -30, 0],
            opacity: [0, 0.6, 0],
            scale: [0.5, 1, 0.5],
          }}
          transition={{
            repeat: Infinity,
            duration: p.duration,
            delay: p.delay,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  )
}

function ScanLine() {
  return (
    <motion.div
      className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-emerald-500/30 to-transparent pointer-events-none"
      animate={{ top: ["0%", "100%"] }}
      transition={{ repeat: Infinity, duration: 6, ease: "linear", repeatDelay: 4 }}
    />
  )
}

function ActivityRipple({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <div className="absolute inset-0 pointer-events-none">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="absolute inset-0 rounded-2xl border border-emerald-500/20"
          initial={{ scale: 1, opacity: 0.4 }}
          animate={{ scale: 1.3 + i * 0.15, opacity: 0 }}
          transition={{ repeat: Infinity, duration: 2, delay: i * 0.5, ease: "easeOut" }}
        />
      ))}
    </div>
  )
}

function TellerDesk({ index, employee }: { index: number; employee?: any }) {
  const isOccupied = !!employee
  const initials = employee ? employee.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2) : ""

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.1 + index * 0.08 }}
      whileHover={{ scale: 1.04, y: -2 }}
      className="relative group cursor-pointer"
    >
      <ActivityRipple active={isOccupied} />
      <div className={`relative flex flex-col items-center justify-center w-36 h-28 rounded-2xl border transition-all duration-300 ${
        isOccupied
          ? "border-emerald-500/30 bg-gradient-to-b from-emerald-950/30 to-emerald-950/10 shadow-lg shadow-emerald-900/10"
          : "border-white/[0.06] bg-white/[0.02] group-hover:border-white/[0.12] group-hover:bg-white/[0.04]"
      }`}>
        {/* Status LED */}
        <div className="absolute top-3 right-3 flex items-center gap-1">
          <motion.div
            className={`w-2 h-2 rounded-full ${isOccupied ? "bg-emerald-400" : "bg-zinc-600"}`}
            animate={isOccupied ? { boxShadow: ["0 0 0px #10b981", "0 0 8px #10b981", "0 0 0px #10b981"] } : {}}
            transition={{ repeat: Infinity, duration: 2 }}
          />
        </div>

        {/* Avatar or icon */}
        {isOccupied ? (
          <div className="relative mb-2">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center text-white text-xs font-black">
              {initials}
            </div>
            <motion.div
              className="absolute -inset-0.5 rounded-full bg-emerald-500/30 blur-sm -z-10"
              animate={{ opacity: [0.3, 0.6, 0.3] }}
              transition={{ repeat: Infinity, duration: 2 }}
            />
          </div>
        ) : (
          <Monitor className="w-7 h-7 mb-2 text-zinc-700" />
        )}

        <p className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-500 leading-none">
          Guichê {index + 1}
        </p>
        {employee && (
          <p className="text-[10px] text-emerald-400/80 mt-0.5 truncate max-w-[110px]">
            {employee.name.split(" ")[0]}
          </p>
        )}

        {/* Hover glow */}
        <div className="absolute -inset-2 rounded-3xl bg-emerald-500/5 opacity-0 group-hover:opacity-100 blur-xl transition-opacity -z-10" />
      </div>
    </motion.div>
  )
}

function CreditDesk() {
  const { session, togglePanel } = useGameStore()
  const isAnalyst = session?.player_role === "analyst"

  return (
    <motion.button
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.4 }}
      whileHover={{ scale: 1.04, y: -2 }}
      onClick={() => togglePanel("finances")}
      className="relative group cursor-pointer"
    >
      <div className={`relative flex flex-col items-center justify-center w-44 h-32 rounded-2xl border transition-all duration-300 ${
        isAnalyst
          ? "border-cyan-500/30 bg-gradient-to-b from-cyan-950/30 to-cyan-950/10 shadow-lg shadow-cyan-900/10"
          : "border-white/[0.06] bg-white/[0.02] group-hover:border-white/[0.12] group-hover:bg-white/[0.04]"
      }`}>
        <div className={`p-3 rounded-xl mb-2 ${isAnalyst ? "bg-cyan-500/10" : "bg-white/[0.03]"}`}>
          <Briefcase className={`w-7 h-7 ${isAnalyst ? "text-cyan-400" : "text-zinc-600"}`} />
        </div>
        <p className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-500">Crédito</p>
        {isAnalyst && (
          <motion.p
            className="text-[9px] text-cyan-400 mt-0.5 font-bold uppercase tracking-wider"
            animate={{ opacity: [0.6, 1, 0.6] }}
            transition={{ repeat: Infinity, duration: 2 }}
          >
            Seu posto
          </motion.p>
        )}
        <div className="absolute -inset-2 rounded-3xl bg-cyan-500/5 opacity-0 group-hover:opacity-100 blur-xl transition-opacity -z-10" />
      </div>
    </motion.button>
  )
}

function ManagerRoom() {
  const { session, togglePanel } = useGameStore()
  const isManager = session?.player_role === "manager" || session?.player_role === "director" || session?.player_role === "owner"

  return (
    <motion.button
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.5 }}
      whileHover={{ scale: 1.04, y: -2 }}
      onClick={() => togglePanel("team")}
      className="relative group cursor-pointer"
    >
      <div className={`relative flex flex-col items-center justify-center w-44 h-32 rounded-2xl border transition-all duration-300 ${
        isManager
          ? "border-amber-500/30 bg-gradient-to-b from-amber-950/30 to-amber-950/10 shadow-lg shadow-amber-900/10"
          : "border-white/[0.06] bg-white/[0.02] group-hover:border-white/[0.12] group-hover:bg-white/[0.04]"
      }`}>
        <div className={`p-3 rounded-xl mb-2 ${isManager ? "bg-amber-500/10" : "bg-white/[0.03]"}`}>
          <Users2 className={`w-7 h-7 ${isManager ? "text-amber-400" : "text-zinc-600"}`} />
        </div>
        <p className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-500">Gerência</p>
        {isManager && (
          <motion.p
            className="text-[9px] text-amber-400 mt-0.5 font-bold uppercase tracking-wider"
            animate={{ opacity: [0.6, 1, 0.6] }}
            transition={{ repeat: Infinity, duration: 2 }}
          >
            Seu posto
          </motion.p>
        )}
        <div className="absolute -inset-2 rounded-3xl bg-amber-500/5 opacity-0 group-hover:opacity-100 blur-xl transition-opacity -z-10" />
      </div>
    </motion.button>
  )
}

function VaultRoom() {
  const { bank } = useGameStore()

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.45 }}
      className="relative"
    >
      <div className="relative flex flex-col items-center justify-center w-36 h-32 rounded-2xl border border-white/[0.06] bg-white/[0.02] overflow-hidden">
        <div className="p-3 rounded-xl mb-2 bg-white/[0.03]">
          <Lock className="w-7 h-7 text-zinc-600" />
        </div>
        <p className="text-[10px] font-black uppercase tracking-[0.15em] text-zinc-600">Cofre</p>
        {bank && (
          <p className="text-[10px] text-emerald-500/70 mt-0.5 font-mono font-bold">
            {bank.capital >= 1_000_000 ? `R$ ${(bank.capital / 1_000_000).toFixed(1)}M` : `R$ ${(bank.capital / 1_000).toFixed(0)}K`}
          </p>
        )}
        {/* Shine sweep */}
        <motion.div
          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.03] to-transparent -skew-x-12"
          animate={{ x: ["-100%", "200%"] }}
          transition={{ repeat: Infinity, duration: 3, ease: "easeInOut", repeatDelay: 5 }}
        />
      </div>
    </motion.div>
  )
}

function BankEntrance() {
  const { queue } = useGameStore()
  const waitingCount = queue.filter((c) => c.status === "waiting").length

  return (
    <motion.div
      initial={{ y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.6 }}
      className="absolute bottom-6 left-1/2 -translate-x-1/2"
    >
      <div className="flex items-center gap-3 px-5 py-2 rounded-full bg-black/40 border border-white/[0.06] backdrop-blur-sm">
        <DoorOpen className="w-4 h-4 text-zinc-600" />
        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Entrada</span>
        {waitingCount > 0 && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: "auto", opacity: 1 }}
            className="flex items-center gap-1.5 pl-3 border-l border-white/[0.06]"
          >
            <motion.div
              className="w-1.5 h-1.5 rounded-full bg-emerald-400"
              animate={{ scale: [1, 1.5, 1] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
            />
            <span className="text-[10px] text-emerald-400 font-bold">{waitingCount} aguardando</span>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}

export function BankView() {
  const { employees, session, agency } = useGameStore()
  const tellers = employees.filter((e) => e.role === "teller")
  const maxTellers = agency?.max_tellers ?? 3
  const atmosphere = periodAtmosphere[session?.current_period || "morning"]

  return (
    <div className="relative flex-1 flex flex-col items-center justify-center overflow-hidden bg-[#070a0d]">
      {/* Period atmosphere */}
      <div className={`absolute inset-0 bg-gradient-to-b ${atmosphere.bg} pointer-events-none transition-all duration-[2000ms]`} />
      <div className={`absolute top-0 left-1/4 w-[500px] h-[300px] ${atmosphere.glow1} blur-[100px] rounded-full pointer-events-none`} />
      <div className={`absolute bottom-0 right-1/4 w-[400px] h-[250px] ${atmosphere.glow2} blur-[80px] rounded-full pointer-events-none`} />

      {/* Floor grid */}
      <div className="absolute inset-0 pointer-events-none" style={{
        backgroundImage: `
          linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)
        `,
        backgroundSize: "48px 48px",
        perspective: "1000px",
        transform: "rotateX(2deg)",
      }} />

      <Particles />
      <ScanLine />

      {/* Bank header */}
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="absolute top-5 left-1/2 -translate-x-1/2 flex items-center gap-3 px-5 py-2 rounded-2xl bg-black/40 border border-white/[0.06] backdrop-blur-sm"
      >
        <div className="w-7 h-7 rounded-lg bg-emerald-500/15 flex items-center justify-center">
          <Landmark className="w-4 h-4 text-emerald-400" />
        </div>
        <div>
          <p className="text-sm font-black text-zinc-200 leading-none">{agency?.name || "Matriz"}</p>
          <p className="text-[9px] uppercase tracking-widest text-zinc-600 font-semibold">Nível {agency?.level || 1}</p>
        </div>
      </motion.div>

      {/* Interior layout */}
      <div className="relative z-10 flex flex-col items-center gap-10 mt-14">
        {/* Teller row */}
        <div className="flex items-center gap-5">
          {Array.from({ length: maxTellers }).map((_, i) => (
            <TellerDesk key={i} index={i} employee={tellers[i]} />
          ))}
        </div>

        {/* Second row */}
        <div className="flex items-center gap-6">
          <CreditDesk />
          <VaultRoom />
          <ManagerRoom />
        </div>
      </div>

      <BankEntrance />
    </div>
  )
}
