"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import type { DayPeriod } from "@/lib/types"

export const periodAtmosphere: Record<DayPeriod, { bg: string; glow1: string; glow2: string; floorTint: string }> = {
  morning: {
    bg: "from-amber-500/[0.07] via-transparent to-transparent",
    glow1: "bg-amber-400/10",
    glow2: "bg-orange-400/6",
    floorTint: "bg-amber-900/[0.02]",
  },
  afternoon: {
    bg: "from-sky-500/[0.05] via-transparent to-transparent",
    glow1: "bg-sky-400/6",
    glow2: "bg-emerald-400/4",
    floorTint: "bg-sky-900/[0.01]",
  },
}

export function Particles() {
  const [particles] = useState(() =>
    Array.from({ length: 20 }, (_, i) => ({
      id: i,
      x: 15 + Math.random() * 70,
      y: Math.random() * 100,
      size: Math.random() * 2.5 + 0.8,
      duration: Math.random() * 12 + 10,
      delay: Math.random() * 6,
    }))
  )

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full bg-amber-300/25 dark:bg-amber-200/15"
          style={{ width: p.size, height: p.size, left: `${p.x}%`, top: `${p.y}%` }}
          animate={{ y: [0, -40, 0], opacity: [0, 0.7, 0], scale: [0.5, 1, 0.5] }}
          transition={{ repeat: Infinity, duration: p.duration, delay: p.delay, ease: "easeInOut" }}
        />
      ))}
    </div>
  )
}

export function CeilingLights() {
  return (
    <div className="absolute inset-x-0 top-0 h-full pointer-events-none overflow-hidden">
      {/* Warm downlights from ceiling */}
      {[20, 50, 80].map((x) => (
        <div
          key={x}
          className="absolute top-0"
          style={{ left: `${x}%`, transform: "translateX(-50%)" }}
        >
          {/* Light fixture */}
          <div className="w-8 h-1.5 rounded-b-full bg-gradient-to-b from-stone-400/40 to-stone-500/20 dark:from-stone-500/30 dark:to-stone-600/10 mx-auto" />
          {/* Light cone */}
          <div
            className="w-40 h-64 opacity-[0.04] dark:opacity-[0.06]"
            style={{
              background: "radial-gradient(ellipse at top, rgba(251,191,36,0.5) 0%, transparent 70%)",
            }}
          />
        </div>
      ))}
    </div>
  )
}
