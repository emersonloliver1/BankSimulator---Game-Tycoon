"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Briefcase } from "lucide-react"
import { useGameStore } from "@/lib/store"
import { EmployeeAvatar } from "./EmployeeAvatar"
import { EmployeePopover } from "./EmployeePopover"
import type { Employee } from "@/lib/types"

export function CreditDesk() {
  const { employees, session, npcActions } = useGameStore()
  const analysts = employees.filter((e) => e.role === "analyst")
  const [selectedAnalyst, setSelectedAnalyst] = useState<Employee | null>(null)

  const isAnalyst = session?.player_role === "analyst"

  const analystActions = npcActions?.analyst ?? []
  const totalAccounts = analystActions.reduce((s, a) => s + (a.accounts_opened ?? 0), 0)
  const totalPareceres = analystActions.reduce((s, a) => s + (a.pareceres_prepared ?? 0), 0)
  const hasActivity = totalAccounts > 0 || totalPareceres > 0

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.4 }}
      className="relative group"
    >
      <motion.button
        whileHover={{ scale: 1.03, y: -2 }}
        onClick={() => {
          if (analysts.length === 1) setSelectedAnalyst(analysts[0])
          else if (analysts.length > 1) setSelectedAnalyst(analysts[0])
        }}
        className="relative cursor-pointer"
      >
        <div
          className={`relative flex flex-col items-center justify-center w-[130px] h-[110px] rounded-xl border overflow-hidden transition-all duration-300 ${
            isAnalyst
              ? "border-cyan-300/25 dark:border-cyan-700/20 bg-[#f0f8ff] dark:bg-[#0f1620] shadow-sm"
              : "border-[#c4b596]/20 dark:border-[#3a3530]/20 bg-[#f5f0e8] dark:bg-[#15130f] group-hover:border-[#b0a590]/30 dark:group-hover:border-[#4a4030]/25"
          }`}
        >
          <div className="absolute bottom-0 left-3 right-3 h-5 bg-gradient-to-t from-[#c9a87c]/8 to-transparent dark:from-[#5a4530]/8" />

          {analysts.length > 0 ? (
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-0.5">
                {analysts.slice(0, 2).map((a) => (
                  <EmployeeAvatar
                    key={a.id}
                    name={a.name}
                    role={a.role}
                    skill={a.skill}
                    motivation={a.motivation}
                    size={analysts.length > 1 ? "sm" : "md"}
                  />
                ))}
              </div>
              <p className="text-[8px] font-bold text-foreground/80 truncate max-w-[110px]">
                {analysts.length === 1
                  ? analysts[0].name.split(" ")[0]
                  : `${analysts.length} analistas`}
              </p>
            </div>
          ) : (
            <div className={`p-2 rounded-lg mb-1 ${
              isAnalyst
                ? "bg-cyan-100/50 dark:bg-cyan-900/20"
                : "bg-[#ede8df]/60 dark:bg-[#1e1a15]/60"
            }`}>
              <Briefcase className={`w-6 h-6 ${isAnalyst ? "text-cyan-500" : "text-[#a09580]/60 dark:text-[#5a5040]/60"}`} />
            </div>
          )}

          <p className="text-[9px] font-black uppercase tracking-[0.15em] text-[#8b8178]/70 dark:text-[#6a6050]/70 mt-0.5">
            Credito
          </p>

          {isAnalyst && analysts.length === 0 && (
            <motion.p
              className="text-[8px] text-cyan-500 dark:text-cyan-400 mt-0.5 font-bold uppercase tracking-wider"
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ repeat: Infinity, duration: 2 }}
            >
              Seu posto
            </motion.p>
          )}

          {/* Activity indicator */}
          {hasActivity && (
            <motion.div
              className="absolute top-2 right-2 w-2 h-2 rounded-full bg-cyan-400"
              animate={{ scale: [1, 1.3, 1], opacity: [0.7, 1, 0.7] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
            />
          )}

          {/* Activity badge */}
          {hasActivity && (
            <div className="absolute top-1.5 left-1.5 px-1 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/20">
              <span className="text-[7px] font-bold text-cyan-400">
                {totalAccounts > 0 ? `${totalAccounts} contas` : ""}
                {totalAccounts > 0 && totalPareceres > 0 ? " · " : ""}
                {totalPareceres > 0 ? `${totalPareceres} par.` : ""}
              </span>
            </div>
          )}
        </div>
      </motion.button>

      <AnimatePresence>
        {selectedAnalyst && (
          <EmployeePopover
            employee={selectedAnalyst}
            deskIndex={-1}
            onClose={() => setSelectedAnalyst(null)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}
