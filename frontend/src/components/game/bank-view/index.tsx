"use client"

import { useState } from "react"
import { Landmark, Plus, DollarSign } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { useGameStore } from "@/lib/store"
import { periodAtmosphere, Particles, CeilingLights } from "./atmosphere"
import { TellerDesk } from "./TellerDesk"
import { CreditDesk } from "./CreditDesk"
import { ManagerRoom } from "./ManagerRoom"
import { DirectorRoom } from "./DirectorRoom"
import { VaultRoom } from "./VaultRoom"
import { BankEntrance } from "./BankEntrance"

function MarbleFloor() {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {/* Warm stone base */}
      <div className="absolute inset-0 bg-[#f5f0e8] dark:bg-[#111310]" />

      {/* Marble tile checkerboard */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `
            linear-gradient(45deg, rgba(180,160,130,0.08) 25%, transparent 25%, transparent 75%, rgba(180,160,130,0.08) 75%),
            linear-gradient(45deg, rgba(180,160,130,0.08) 25%, transparent 25%, transparent 75%, rgba(180,160,130,0.08) 75%)
          `,
          backgroundSize: "56px 56px",
          backgroundPosition: "0 0, 28px 28px",
        }}
      />

      {/* Grout lines */}
      <div
        className="absolute inset-0 opacity-[0.05] dark:opacity-[0.03]"
        style={{
          backgroundImage: `
            linear-gradient(rgba(120,100,70,1) 1px, transparent 1px),
            linear-gradient(90deg, rgba(120,100,70,1) 1px, transparent 1px)
          `,
          backgroundSize: "56px 56px",
        }}
      />
    </div>
  )
}

function Pillar({ side }: { side: "left" | "right" }) {
  return (
    <div
      className={`absolute top-0 bottom-0 w-6 pointer-events-none z-[5] ${
        side === "left" ? "left-0" : "right-0"
      }`}
    >
      <div
        className={`absolute inset-0 ${
          side === "left"
            ? "bg-gradient-to-r from-[#d4c5a9]/50 to-transparent dark:from-[#2a2520]/60 dark:to-transparent"
            : "bg-gradient-to-l from-[#d4c5a9]/50 to-transparent dark:from-[#2a2520]/60 dark:to-transparent"
        }`}
      />
      <div
        className={`absolute top-0 bottom-0 w-px ${
          side === "left" ? "right-0" : "left-0"
        } bg-[#c4b596]/20 dark:bg-[#3a3530]/30`}
      />
    </div>
  )
}

function TellerCounterBar() {
  return (
    <div className="absolute -inset-x-10 -top-5 -bottom-4 rounded-2xl pointer-events-none -z-[1]">
      {/* Solid wood counter */}
      <div className="absolute inset-0 rounded-2xl bg-[#c9a87c]/20 dark:bg-[#3d2e1e]/40 border border-[#b89b6a]/15 dark:border-[#5a4530]/20" />

      {/* Wood grain */}
      <div
        className="absolute inset-0 rounded-2xl opacity-[0.04]"
        style={{
          backgroundImage: `repeating-linear-gradient(87deg, transparent, transparent 10px, rgba(139,90,43,0.3) 10px, rgba(139,90,43,0.3) 11px)`,
        }}
      />

      {/* Counter top highlight */}
      <div className="absolute top-0 left-6 right-6 h-px bg-[#d4b896]/25 dark:bg-[#6a5540]/15" />

      {/* Counter front edge */}
      <div className="absolute bottom-0 left-4 right-4 h-1 rounded-b-xl bg-[#8b6f47]/15 dark:bg-[#5a4530]/20" />
    </div>
  )
}

function RopeBarriers() {
  const posts = [-80, -27, 27, 80]

  return (
    <div className="relative h-8 w-52 pointer-events-none">
      {posts.map((x) => (
        <div
          key={x}
          className="absolute top-0 bottom-0 flex flex-col items-center justify-center"
          style={{ left: "50%", marginLeft: x }}
        >
          <div className="w-2 h-1 rounded-full bg-[#c49a3c]" />
          <div className="w-[4px] h-3.5 bg-gradient-to-b from-[#c49a3c] to-[#8b6f2f] rounded-sm" />
          <div className="w-2.5 h-0.5 rounded-full bg-[#6b5020]/50 mt-px" />
        </div>
      ))}

      <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox="-104 0 208 32">
        <defs>
          <linearGradient id="velvet" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#8b5e1e" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#c49a3c" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#8b5e1e" stopOpacity="0.4" />
          </linearGradient>
        </defs>
        {[0, 1, 2].map((i) => {
          const x1 = posts[i]
          const x2 = posts[i + 1]
          const mid = (x1 + x2) / 2
          return (
            <path
              key={i}
              d={`M${x1} 11 Q${mid} 18 ${x2} 11`}
              stroke="url(#velvet)"
              strokeWidth="2"
              fill="none"
              strokeLinecap="round"
            />
          )
        })}
      </svg>
    </div>
  )
}

function AddDeskSlot() {
  const { buyDesk, bank, agency } = useGameStore()
  const [buying, setBuying] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const currentDesks = agency?.max_tellers ?? 3
  const cost = 25_000 + (currentDesks - 3) * 10_000
  const canAfford = (bank?.capital ?? 0) >= cost

  const handleBuy = async () => {
    setBuying(true)
    await buyDesk()
    setBuying(false)
    setShowConfirm(false)
  }

  return (
    <div className="relative">
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setShowConfirm(!showConfirm)}
        className="w-[88px] h-[96px] rounded-xl border-2 border-dashed border-emerald-500/20 dark:border-emerald-500/15 bg-emerald-500/[0.03] hover:bg-emerald-500/[0.07] hover:border-emerald-500/30 flex flex-col items-center justify-center gap-1.5 transition-colors group"
      >
        <div className="w-7 h-7 rounded-full bg-emerald-500/10 group-hover:bg-emerald-500/15 flex items-center justify-center transition-colors">
          <Plus className="w-4 h-4 text-emerald-500/50 group-hover:text-emerald-400 transition-colors" />
        </div>
        <span className="text-[8px] font-bold uppercase tracking-wider text-emerald-500/40 group-hover:text-emerald-400/60 transition-colors">
          Guichê
        </span>
      </motion.button>

      <AnimatePresence>
        {showConfirm && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.95 }}
            className="absolute z-50 w-48 -top-2 left-1/2 -translate-x-1/2 -translate-y-full"
          >
            <div className="bg-card border border-emerald-500/20 rounded-xl p-3 shadow-2xl shadow-emerald-900/20 backdrop-blur-xl">
              <p className="text-[10px] font-bold text-foreground mb-1">Novo Guichê</p>
              <div className="flex items-center gap-1.5 mb-2">
                <DollarSign className="w-3 h-3 text-emerald-500/60" />
                <span className="text-xs font-mono font-bold text-emerald-400">
                  R$ {cost.toLocaleString("pt-BR")}
                </span>
              </div>
              {!canAfford && (
                <p className="text-[9px] text-red-400 mb-2">Capital insuficiente</p>
              )}
              <div className="flex gap-1.5">
                <button
                  onClick={handleBuy}
                  disabled={!canAfford || buying}
                  className="flex-1 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/20 text-emerald-400 text-[9px] font-bold hover:bg-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {buying ? "..." : "Comprar"}
                </button>
                <button
                  onClick={() => setShowConfirm(false)}
                  className="px-2 py-1.5 rounded-lg bg-game-surface border border-game-border text-muted-foreground text-[9px] font-bold hover:bg-game-surface-hover transition-colors"
                >
                  ✕
                </button>
              </div>
              <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rotate-45 bg-card border-r border-b border-emerald-500/20" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function BankView() {
  const { employees, session, agency, guicheStates, guicheLastResults } = useGameStore()
  const tellers = employees.filter((e) => e.role === "teller")
  const maxTellers = agency?.max_tellers ?? 3
  const atmosphere = periodAtmosphere[session?.current_period || "morning"]

  return (
    <div className="relative flex-1 flex flex-col items-center justify-between overflow-hidden">
      <MarbleFloor />

      {/* Period atmosphere */}
      <div className={`absolute inset-0 bg-gradient-to-b ${atmosphere.bg} pointer-events-none transition-all duration-[2000ms]`} />

      <CeilingLights />
      <Particles />

      <Pillar side="left" />
      <Pillar side="right" />

      {/* Back wall */}
      <div className="absolute top-0 left-6 right-6 h-16 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-[#e8dcc8]/60 to-transparent dark:from-[#1e1a15]/50 dark:to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 h-px bg-[#c4b596]/15 dark:bg-[#3a3530]/20" />
      </div>

      {/* Bank signage */}
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="relative z-10 flex items-center gap-3 px-5 py-2 mt-4 rounded-xl bg-[#f5f0e8]/90 dark:bg-[#1a1815]/80 border border-[#d4c5a9]/30 dark:border-[#3a3530]/30 shadow-sm"
      >
        <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center shadow-md">
          <Landmark className="w-4 h-4 text-white" />
        </div>
        <div>
          <p className="text-sm font-black text-foreground leading-none tracking-tight">
            {agency?.name || "Matriz"}
          </p>
          <p className="text-[8px] uppercase tracking-[0.25em] text-muted-foreground font-bold mt-0.5">
            {maxTellers} guichês • Nivel {agency?.level || 1}
          </p>
        </div>
      </motion.div>

      {/* Interior layout */}
      <div className="relative z-10 flex flex-col items-center gap-6 flex-1 justify-center py-4">
        {/* Back rooms */}
        <motion.div
          initial={{ y: 15, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="flex items-center gap-4"
        >
          <DirectorRoom />
          <CreditDesk />
          <VaultRoom />
          <ManagerRoom />
        </motion.div>

        {/* Teller counter */}
        <div className="relative">
          <TellerCounterBar />
          <div className="relative flex items-center gap-1">
            {Array.from({ length: maxTellers }).map((_, i) => {
              const emp = tellers[i]
              const state = emp ? guicheStates.find((s) => s.employee_id === emp.id) : undefined
              const result = emp ? guicheLastResults.find((r) => r.employee_id === emp.id) : undefined
              return (
                <TellerDesk
                  key={i}
                  index={i}
                  employee={emp}
                  guicheState={state}
                  lastResult={result}
                  isLast={i === maxTellers - 1}
                />
              )
            })}
            <AddDeskSlot />
          </div>
        </div>

        {/* Rope barriers */}
        <RopeBarriers />
      </div>

      <BankEntrance />
    </div>
  )
}
