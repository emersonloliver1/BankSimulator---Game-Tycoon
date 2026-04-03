"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { ChevronRight, Loader2 } from "lucide-react"

export function ScanlineOverlay() {
  return (
    <div
      className="absolute inset-0 pointer-events-none z-[5] opacity-[0.04]"
      style={{
        background:
          "repeating-linear-gradient(0deg, rgba(0,0,0,0.4) 0px, rgba(0,0,0,0.4) 1px, transparent 1px, transparent 3px)",
      }}
    />
  )
}

export function ScreenVignette({ light = false }: { light?: boolean }) {
  return (
    <motion.div
      className="absolute inset-0 pointer-events-none z-[4]"
      animate={{ opacity: light ? [0.3, 0.28, 0.3] : [1, 0.97, 1, 0.99, 1] }}
      transition={{ repeat: Infinity, duration: 6, ease: "linear" }}
      style={{
        background: light
          ? "radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.06) 100%)"
          : "radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.15) 100%)",
      }}
    />
  )
}

export function TerminalLines({ lines }: { lines: string[] }) {
  const [visible, setVisible] = useState(0)

  useEffect(() => {
    if (visible < lines.length) {
      const t = setTimeout(() => setVisible((v) => v + 1), 500)
      return () => clearTimeout(t)
    }
  }, [visible, lines.length])

  return (
    <div className="font-mono text-[11px] space-y-2">
      {lines.slice(0, visible).map((line, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex items-center gap-2"
        >
          <ChevronRight className="w-3 h-3 text-emerald-600 dark:text-emerald-500/50 shrink-0" />
          <span className="text-emerald-700 dark:text-emerald-300/70">{line}</span>
          {i === visible - 1 && i < lines.length - 1 && (
            <Loader2 className="w-3 h-3 text-emerald-400/60 animate-spin" />
          )}
        </motion.div>
      ))}
      {visible < lines.length && (
        <div className="flex items-center gap-2">
          <ChevronRight className="w-3 h-3 text-emerald-600 dark:text-emerald-500/50" />
          <motion.span
            className="inline-block w-2 h-3.5 bg-emerald-500 dark:bg-emerald-400/70"
            animate={{ opacity: [1, 0, 1] }}
            transition={{ repeat: Infinity, duration: 0.6 }}
          />
        </div>
      )}
    </div>
  )
}
