"use client"

import { motion } from "framer-motion"
import { CheckCircle2 } from "lucide-react"

export const TABS = ["Dados", "SeraSim", "Score", "Decisao"]

export function TabNav({ step, onStepClick }: { step: number; onStepClick: (i: number) => void }) {
  return (
    <div className="flex border-b border-border bg-muted/50 dark:bg-game-overlay/20">
      {TABS.map((tab, i) => (
        <button
          key={i}
          onClick={() => i < step && onStepClick(i)}
          disabled={i > step}
          className={`relative flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5
            text-[10px] font-mono font-bold uppercase tracking-[0.12em] transition-all ${
              i === step
                ? "text-emerald-400 bg-emerald-500/[0.06]"
                : i < step
                  ? "text-muted-foreground hover:text-foreground hover:bg-muted dark:hover:bg-white/[0.02] cursor-pointer"
                  : "text-muted-foreground/60 cursor-not-allowed"
            }`}
        >
          {i < step && <CheckCircle2 className="w-3 h-3 text-emerald-500/40" />}
          <span>
            {i + 1}.{tab}
          </span>
          {i === step && (
            <motion.div
              layoutId="regTab"
              className="absolute bottom-0 left-0 right-0 h-[2px] bg-emerald-400"
              style={{ boxShadow: "0 0 8px rgba(16,185,129,0.5)" }}
            />
          )}
        </button>
      ))}
    </div>
  )
}
