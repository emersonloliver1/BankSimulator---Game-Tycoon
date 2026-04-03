"use client"

import { motion } from "framer-motion"
import { DoorOpen } from "lucide-react"
import { useGameStore } from "@/lib/store"

export function BankEntrance() {
  const { queue } = useGameStore()
  const waitingCount = queue.filter((c) => c.status === "waiting").length

  return (
    <motion.div
      initial={{ y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.6 }}
      className="relative z-10 mb-4"
    >
      {/* Floor mat */}
      <div className="absolute -inset-x-3 -bottom-0.5 h-2 rounded bg-[#8b8178]/5 dark:bg-[#4a4030]/8" />

      {/* Glass doors */}
      <div className="flex items-center gap-px mb-2 justify-center">
        <div className="w-12 h-8 rounded-t border border-[#c4b596]/15 dark:border-[#3a3530]/15 bg-[#e8f0f4]/20 dark:bg-[#151a1e]/20">
          <div className="absolute right-0.5 top-1/2 -translate-y-1/2 w-px h-2.5 rounded-full bg-[#8b8178]/20" />
        </div>
        <div className="w-px h-8 bg-[#8b8178]/15" />
        <div className="w-12 h-8 rounded-t border border-[#c4b596]/15 dark:border-[#3a3530]/15 bg-[#e8f0f4]/20 dark:bg-[#151a1e]/20">
          <div className="absolute left-0.5 top-1/2 -translate-y-1/2 w-px h-2.5 rounded-full bg-[#8b8178]/20" />
        </div>
      </div>

      {/* Label */}
      <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#f5f0e8]/80 dark:bg-[#1a1815]/60 border border-[#d4c5a9]/20 dark:border-[#3a3530]/20">
        <DoorOpen className="w-3.5 h-3.5 text-[#8b8178]/50" />
        <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#8b8178]/60 dark:text-[#6a6050]/50">
          Entrada
        </span>

        {waitingCount > 0 && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: "auto", opacity: 1 }}
            className="flex items-center gap-1.5 pl-2.5 border-l border-[#c4b596]/15 dark:border-[#3a3530]/15"
          >
            <motion.div
              className="w-1.5 h-1.5 rounded-full bg-emerald-500"
              animate={{ scale: [1, 1.4, 1] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
            />
            <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-bold">
              {waitingCount} aguardando
            </span>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}
