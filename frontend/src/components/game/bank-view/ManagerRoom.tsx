"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Users2 } from "lucide-react"
import { useGameStore } from "@/lib/store"
import { EmployeeAvatar } from "./EmployeeAvatar"
import { EmployeePopover } from "./EmployeePopover"

export function ManagerRoom() {
  const { employees, session, npcActions } = useGameStore()
  const manager = employees.find((e) => e.role === "manager")
  const [showPopover, setShowPopover] = useState(false)

  const isManager =
    session?.player_role === "manager" ||
    session?.player_role === "director" ||
    session?.player_role === "owner"

  const managerActions = npcActions?.manager?.find(
    (a) => manager && a.employee_id === manager.id
  )
  const complaintsResolved = managerActions?.complaints_resolved ?? 0
  const hasActivity = complaintsResolved > 0

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.5 }}
      className="relative group"
    >
      <motion.button
        whileHover={{ scale: 1.03, y: -2 }}
        onClick={() => manager && setShowPopover(!showPopover)}
        className="relative cursor-pointer"
      >
        <div
          className={`relative flex flex-col items-center justify-center w-[130px] h-[110px] rounded-xl border overflow-hidden transition-all duration-300 ${
            isManager
              ? "border-amber-300/25 dark:border-amber-700/20 bg-[#fdf8f0] dark:bg-[#1a1508] shadow-sm"
              : "border-[#c4b596]/20 dark:border-[#3a3530]/20 bg-[#f5f0e8] dark:bg-[#15130f] group-hover:border-[#b0a590]/30 dark:group-hover:border-[#4a4030]/25"
          }`}
        >
          <div className="absolute inset-y-3 left-1 w-px bg-[#b0c8d8]/10 dark:bg-[#2a3a4a]/15" />
          <div className="absolute inset-y-3 right-1 w-px bg-[#b0c8d8]/10 dark:bg-[#2a3a4a]/15" />

          {manager ? (
            <div className="flex flex-col items-center gap-1">
              <EmployeeAvatar
                name={manager.name}
                role={manager.role}
                skill={manager.skill}
                motivation={manager.motivation}
                size="md"
              />
              <p className="text-[8px] font-bold text-foreground/80 truncate max-w-[100px]">
                {manager.name.split(" ")[0]}
              </p>
            </div>
          ) : (
            <div className={`p-2 rounded-lg mb-1 ${
              isManager
                ? "bg-amber-100/50 dark:bg-amber-900/20"
                : "bg-[#ede8df]/60 dark:bg-[#1e1a15]/60"
            }`}>
              <Users2 className={`w-6 h-6 ${isManager ? "text-amber-500" : "text-[#a09580]/60 dark:text-[#5a5040]/60"}`} />
            </div>
          )}

          <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#8b8178]/70 dark:text-[#6a6050]/70 mt-0.5">
            Gerencia
          </p>

          {isManager && !manager && (
            <motion.p
              className="text-[8px] text-amber-500 dark:text-amber-400 mt-0.5 font-bold uppercase tracking-wider"
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ repeat: Infinity, duration: 2 }}
            >
              Seu posto
            </motion.p>
          )}

          {/* Activity indicator */}
          {hasActivity && (
            <motion.div
              className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-400"
              animate={{ scale: [1, 1.3, 1], opacity: [0.7, 1, 0.7] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
            />
          )}

          {/* Activity badge */}
          {complaintsResolved > 0 && (
            <div className="absolute top-1.5 left-1.5 px-1 py-0.5 rounded bg-amber-500/15 border border-amber-500/20">
              <span className="text-[7px] font-bold text-amber-400">
                {complaintsResolved} resol.
              </span>
            </div>
          )}

          <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-px rounded-sm bg-[#c9a87c]/10 dark:bg-[#5a4530]/15">
            <span className="text-[5px] uppercase tracking-widest text-[#8b6f47]/30 dark:text-[#6a5540]/25 font-bold">Gerente</span>
          </div>
        </div>
      </motion.button>

      <AnimatePresence>
        {showPopover && manager && (
          <EmployeePopover
            employee={manager}
            deskIndex={-1}
            onClose={() => setShowPopover(false)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}
