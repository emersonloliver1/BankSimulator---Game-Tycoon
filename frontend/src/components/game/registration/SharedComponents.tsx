"use client"

import { motion } from "framer-motion"
import { ArrowRight, ChevronRight, Loader2 } from "lucide-react"
import type { DollarSign } from "lucide-react"
import { getScoreColor } from "./helpers"

export function DataCell({
  label,
  value,
  mono = true,
  icon: Icon,
  color,
  span2 = false,
}: {
  label: string
  value: string | number
  mono?: boolean
  icon?: typeof DollarSign
  color?: string
  span2?: boolean
}) {
  return (
    <div className={`p-3 bg-card ${span2 ? "col-span-2" : ""}`}>
      <div className="flex items-center gap-1.5 mb-1">
        {Icon && <Icon className="w-3 h-3" style={{ color: color || "rgba(16,185,129,0.7)" }} />}
        <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-emerald-600 dark:text-emerald-400/60">
          {label}
        </span>
      </div>
      <p
        className={`text-[13px] font-bold leading-tight ${mono ? "font-mono tabular-nums" : ""}`}
        style={color ? { color } : undefined}
      >
        {value || <span className="text-muted-foreground/50">—</span>}
      </p>
    </div>
  )
}

export function ScoreBar({ value, max, height = "h-3" }: { value: number; max: number; height?: string }) {
  const pct = Math.min(100, (value / max) * 100)
  const color = getScoreColor(value, max)

  return (
    <div className="w-full">
      <div className={`relative w-full ${height} rounded-sm bg-card overflow-hidden border border-game-border`}>
        <motion.div
          className="absolute inset-y-0 left-0"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1, ease: "easeOut" as const }}
          style={{
            background: `linear-gradient(90deg, ${color}80, ${color})`,
            boxShadow: `0 0 10px ${color}40`,
          }}
        />
      </div>
      <div className="flex items-center justify-between mt-1">
        <span className="text-[8px] text-muted-foreground/60 font-mono">0</span>
        <span className="text-[8px] text-muted-foreground/60 font-mono">{max}</span>
      </div>
    </div>
  )
}

export function SectionHeader({ label, color = "emerald" }: { label: string; color?: string }) {
  const colorMap: Record<string, string> = {
    emerald: "#10b981",
    cyan: "#06b6d4",
    violet: "#8b5cf6",
    amber: "#f59e0b",
    red: "#ef4444",
  }
  const c = colorMap[color] || colorMap.emerald
  return (
    <div className="flex items-center gap-2 mb-2">
      <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: c, boxShadow: `0 0 6px ${c}60` }} />
      <span className="text-[10px] font-mono font-bold uppercase tracking-[0.15em]" style={{ color: c }}>
        {label}
      </span>
      <div className="flex-1 h-px" style={{ backgroundColor: `${c}40` }} />
    </div>
  )
}

export function ActionButton({
  onClick,
  label,
  icon: Icon = ArrowRight,
  variant = "primary",
  keyboardRole,
  disabled = false,
  loading = false,
}: {
  onClick: () => void
  label: string
  icon?: typeof ArrowRight
  variant?: "primary" | "danger" | "warning" | "ghost"
  keyboardRole?: "primary" | "secondary"
  disabled?: boolean
  loading?: boolean
}) {
  const styles = {
    primary: "bg-emerald-500/15 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/25 hover:border-emerald-500/40",
    danger: "bg-red-500/15 border-red-500/30 text-red-700 dark:text-red-400 hover:bg-red-500/25 hover:border-red-500/40",
    warning: "bg-amber-500/15 border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/25 hover:border-amber-500/40",
    ghost: "bg-muted border-border text-secondary-foreground hover:bg-accent",
  }
  const resolvedKeyboardRole = keyboardRole ?? (variant === "primary" || variant === "warning" ? "primary" : undefined)

  return (
    <motion.button
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      onClick={onClick}
      disabled={disabled || loading}
      data-kbd-role={resolvedKeyboardRole}
      className={`w-full flex items-center justify-between px-4 py-3 rounded-lg border
        text-[11px] font-mono font-bold uppercase tracking-[0.12em] transition-all
        disabled:opacity-40 disabled:pointer-events-none ${styles[variant]}`}
    >
      <span className="flex items-center gap-2">
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Icon className="w-3.5 h-3.5" />}
        {label}
      </span>
      {!loading && <ChevronRight className="w-3.5 h-3.5 opacity-40" />}
    </motion.button>
  )
}
