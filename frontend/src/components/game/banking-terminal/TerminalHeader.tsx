'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Terminal, X } from 'lucide-react'
import { useGameStore } from '@/lib/store'

interface TerminalHeaderProps {
  agencyName?: string
}

export function TerminalHeader({ agencyName }: TerminalHeaderProps) {
  const closeBankingTerminal = useGameStore((s) => s.closeBankingTerminal)
  const [clock, setClock] = useState(() => formatClock())

  useEffect(() => {
    const interval = setInterval(() => setClock(formatClock()), 1000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="flex items-center justify-between px-4 py-2.5 bg-card border-b border-emerald-500/[0.08]">
      {/* Left: traffic lights + title */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1.5">
          <button
            onClick={closeBankingTerminal}
            data-kbd-ignore="true"
            className="w-3 h-3 rounded-full bg-red-500/70 hover:bg-red-500 transition-colors"
          />
          <div className="w-3 h-3 rounded-full bg-amber-500/50" />
          <div className="w-3 h-3 rounded-full bg-emerald-500/50" />
        </div>
        <div className="flex items-center gap-2">
          <Terminal className="w-3.5 h-3.5 text-emerald-500/50" />
          <span className="text-[11px] font-mono font-bold text-emerald-400/70 uppercase tracking-[0.1em]">
            BANKSIM TERMINAL v2.1
          </span>
        </div>
      </div>

      {/* Center: agency name */}
      {agencyName && (
        <span className="text-[10px] font-mono text-muted-foreground/50 uppercase tracking-wider hidden md:block">
          {agencyName}
        </span>
      )}

      {/* Right: clock + close */}
      <div className="flex items-center gap-3">
        <motion.span
          className="text-[11px] font-mono font-bold text-emerald-400/60 tabular-nums tracking-wider"
          animate={{ opacity: [0.6, 1, 0.6] }}
          transition={{ repeat: Infinity, duration: 2, ease: 'linear' }}
        >
          {clock}
        </motion.span>
        <button
          onClick={closeBankingTerminal}
          data-kbd-ignore="true"
          className="p-1 rounded hover:bg-game-surface-hover text-muted-foreground hover:text-foreground transition-all"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

function formatClock(): string {
  const now = new Date()
  return [now.getHours(), now.getMinutes(), now.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}
