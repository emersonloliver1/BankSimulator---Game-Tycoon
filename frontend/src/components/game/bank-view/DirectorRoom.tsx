"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Crown } from "lucide-react"
import { useGameStore } from "@/lib/store"
import { EmployeeAvatar } from "./EmployeeAvatar"
import { EmployeePopover } from "./EmployeePopover"

export function DirectorRoom() {
  const { employees, session, npcActions } = useGameStore()
  const director = employees.find((e) => e.role === "director")
  const [showPopover, setShowPopover] = useState(false)

  const isDirector =
    session?.player_role === "director" || session?.player_role === "owner"

  const directorActions = npcActions?.director?.find(
    (a) => director && a.employee_id === director.id
  )
  const hasActivity = (directorActions?.pld_reviewed ?? 0) > 0

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.35 }}
      className="relative group"
    >
      <motion.button
        whileHover={{ scale: 1.03, y: -2 }}
        onClick={() => director && setShowPopover(!showPopover)}
        className="relative cursor-pointer"
      >
        <div
          className={`relative flex flex-col items-center justify-center w-[130px] h-[110px] rounded-xl border overflow-hidden transition-all duration-300 ${
            isDirector
              ? "border-violet-300/25 dark:border-violet-700/20 bg-[#f8f0ff] dark:bg-[#140f1a] shadow-sm"
              : "border-[#c4b596]/20 dark:border-[#3a3530]/20 bg-[#f5f0e8] dark:bg-[#15130f]"
          }`}
        >
          <div className="absolute inset-y-3 left-1 w-px bg-[#b0a8d8]/10 dark:bg-[#2a2a4a]/15" />
          <div className="absolute inset-y-3 right-1 w-px bg-[#b0a8d8]/10 dark:bg-[#2a2a4a]/15" />

          {director ? (
            <div className="flex flex-col items-center gap-1">
              <EmployeeAvatar
                name={director.name}
                role={director.role}
                skill={director.skill}
                motivation={director.motivation}
                size="md"
              />
              <p className="text-[8px] font-bold text-foreground/80 truncate max-w-[100px]">
                {director.name.split(" ")[0]}
              </p>
            </div>
          ) : (
            <div className={`p-2 rounded-lg mb-1 ${
              isDirector
                ? "bg-violet-100/50 dark:bg-violet-900/20"
                : "bg-[#ede8df]/60 dark:bg-[#1e1a15]/60"
            }`}>
              <Crown className={`w-6 h-6 ${isDirector ? "text-violet-500" : "text-[#a09580]/60 dark:text-[#5a5040]/60"}`} />
            </div>
          )}

          <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#8b8178]/70 dark:text-[#6a6050]/70 mt-0.5">
            Diretoria
          </p>

          {/* Activity indicator */}
          {hasActivity && (
            <motion.div
              className="absolute top-2 right-2 w-2 h-2 rounded-full bg-violet-400"
              animate={{ scale: [1, 1.3, 1], opacity: [0.7, 1, 0.7] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
            />
          )}

          {/* Activity badge */}
          {directorActions && (directorActions.pld_reviewed ?? 0) > 0 && (
            <div className="absolute top-1.5 left-1.5 px-1 py-0.5 rounded bg-violet-500/15 border border-violet-500/20">
              <span className="text-[7px] font-bold text-violet-400">
                {directorActions.pld_reviewed} PLD
              </span>
            </div>
          )}

          <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-px rounded-sm bg-violet-500/8 dark:bg-violet-500/10">
            <span className="text-[5px] uppercase tracking-widest text-violet-500/40 dark:text-violet-400/30 font-bold">
              Diretor
            </span>
          </div>
        </div>
      </motion.button>

      <AnimatePresence>
        {showPopover && director && (
          <EmployeePopover
            employee={director}
            deskIndex={-1}
            onClose={() => setShowPopover(false)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}
