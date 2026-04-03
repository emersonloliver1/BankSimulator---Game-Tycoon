'use client'

import { motion } from 'framer-motion'
import { Users } from 'lucide-react'

interface TerminalStatusBarProps {
  status: string
  timer: number
  clientsServedToday: number
  showKeyboardHints?: boolean
}

export function TerminalStatusBar({ status, timer, clientsServedToday, showKeyboardHints = false }: TerminalStatusBarProps) {
  const minutes = Math.floor(timer / 60)
  const seconds = timer % 60
  const timerFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  return (
    <div className="flex items-center justify-between px-4 py-1.5 bg-card border-t border-emerald-500/[0.05]">
      {/* Left: status */}
      <span className="flex items-center gap-2 text-[8px] font-mono text-emerald-400/70 tracking-wider uppercase">
        <motion.div
          className="w-1.5 h-1.5 rounded-full bg-emerald-500"
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ repeat: Infinity, duration: 2 }}
          style={{ boxShadow: '0 0 4px #10b981' }}
        />
        {status}
      </span>

      {/* Center: timer */}
      <span className="text-[9px] font-mono font-bold text-emerald-400/60 tabular-nums tracking-wider">
        TEMPO: {timerFormatted}
      </span>

      {/* Right: clients served + keyboard hints */}
      <div className="flex items-center gap-3">
        {showKeyboardHints && (
          <span className="hidden md:inline text-[8px] font-mono text-muted-foreground/50">
            ↑/↓/←/→ NAV | ENTER SELECT | ESC CLOSE
          </span>
        )}
        <span className="flex items-center gap-1.5 text-[8px] font-mono text-muted-foreground/60 tracking-wider">
          <Users className="w-3 h-3 text-emerald-500/40" />
          {clientsServedToday} ATENDIDOS
        </span>
      </div>
    </div>
  )
}
