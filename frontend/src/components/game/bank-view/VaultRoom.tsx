"use client"

import { motion } from "framer-motion"
import { useGameStore } from "@/lib/store"

function VaultDoorSVG() {
  return (
    <svg viewBox="0 0 44 44" className="w-11 h-11" aria-hidden>
      {/* Outer frame */}
      <circle cx="22" cy="22" r="20" fill="none" stroke="#8b8178" strokeWidth="1" opacity={0.3} />
      {/* Door body */}
      <circle cx="22" cy="22" r="18" fill="#a89b8c" fillOpacity={0.12} stroke="#8b8178" strokeWidth="0.5" opacity={0.4} />
      {/* Inner ring */}
      <circle cx="22" cy="22" r="13" fill="none" stroke="#8b8178" strokeWidth="0.4" opacity={0.25} />
      {/* Dial */}
      <circle cx="22" cy="22" r="7" fill="#8b8178" fillOpacity={0.08} stroke="#8b8178" strokeWidth="0.5" opacity={0.35} />
      {/* Dial notches */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => {
        const rad = (angle * Math.PI) / 180
        return (
          <line
            key={angle}
            x1={22 + Math.cos(rad) * 5.5}
            y1={22 + Math.sin(rad) * 5.5}
            x2={22 + Math.cos(rad) * 6.5}
            y2={22 + Math.sin(rad) * 6.5}
            stroke="#8b8178"
            strokeWidth="0.4"
            opacity={0.3}
          />
        )
      })}
      {/* Center knob */}
      <circle cx="22" cy="22" r="2.5" fill="#8b8178" fillOpacity={0.15} stroke="#8b8178" strokeWidth="0.4" opacity={0.4} />
      {/* Handle */}
      <rect x="20.5" y="12" width="3" height="1.5" rx="0.5" fill="#8b8178" opacity={0.25} />
      {/* Corner rivets */}
      {[[6, 6], [38, 6], [6, 38], [38, 38]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1" fill="#8b8178" opacity={0.15} />
      ))}
    </svg>
  )
}

export function VaultRoom() {
  const { bank } = useGameStore()

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.45 }}
      whileHover={{ scale: 1.03, y: -2 }}
      className="relative group"
    >
      <div className="relative flex flex-col items-center justify-center w-[140px] h-[110px] rounded-xl border border-[#c4b596]/20 dark:border-[#3a3530]/20 bg-[#f5f0e8] dark:bg-[#15130f] overflow-hidden transition-all duration-300 group-hover:border-[#b0a590]/30 dark:group-hover:border-[#4a4030]/25">

        {/* Steel crosshatch texture */}
        <div
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: `
              repeating-linear-gradient(0deg, transparent, transparent 4px, rgba(120,113,108,0.3) 4px, rgba(120,113,108,0.3) 5px),
              repeating-linear-gradient(90deg, transparent, transparent 4px, rgba(120,113,108,0.15) 4px, rgba(120,113,108,0.15) 5px)
            `,
          }}
        />

        <motion.div
          animate={{ rotate: [0, 1.5, -1.5, 0] }}
          transition={{ repeat: Infinity, duration: 10, ease: "easeInOut" }}
        >
          <VaultDoorSVG />
        </motion.div>

        <p className="text-[9px] font-black uppercase tracking-[0.2em] text-[#8b8178]/70 dark:text-[#6a6050]/70 mt-1">
          Cofre
        </p>

        {bank && (
          <p className="text-[10px] text-emerald-600/80 dark:text-emerald-400/70 font-mono font-bold mt-0.5">
            {bank.capital >= 1_000_000
              ? `R$ ${(bank.capital / 1_000_000).toFixed(1)}M`
              : `R$ ${(bank.capital / 1_000).toFixed(0)}K`}
          </p>
        )}

        {/* Shine sweep */}
        <motion.div
          className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.03] to-transparent -skew-x-12"
          animate={{ x: ["-100%", "200%"] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut", repeatDelay: 7 }}
        />
      </div>
    </motion.div>
  )
}
