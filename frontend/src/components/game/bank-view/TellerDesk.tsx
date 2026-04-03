"use client"

import { useState, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Monitor, ArrowDownToLine, ArrowUpFromLine, Clock, MessageSquareWarning } from "lucide-react"
import type { Employee, GuicheState, GuicheTickResult } from "@/lib/types"
import { EmployeeAvatar } from "./EmployeeAvatar"
import { EmployeePopover } from "./EmployeePopover"

interface TellerDeskProps {
  index: number
  employee?: Employee
  guicheState?: GuicheState
  lastResult?: GuicheTickResult
  isLast?: boolean
}

/* ── NPC client avatar (simple generated face for the person being served) ── */

const NPC_SKINS = ["#f0c9a0", "#e8b88a", "#d4a574", "#c49060", "#a0785c"]
const NPC_HAIR = ["#1a1a2e", "#2c1810", "#4a3020", "#8b6f47", "#3d2b1f", "#6b4423"]
const NPC_SHIRTS = ["#64748b", "#6b7280", "#78716c", "#7c7267", "#5b6abf", "#bf5b5b"]

function hashStr(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

function NpcAvatar({ name, angry }: { name: string; angry?: boolean }) {
  const h = useMemo(() => hashStr(name), [name])
  const skin = NPC_SKINS[h % NPC_SKINS.length]
  const hair = NPC_HAIR[h % NPC_HAIR.length]
  const shirt = NPC_SHIRTS[h % NPC_SHIRTS.length]

  return (
    <svg viewBox="0 0 24 24" width={28} height={28} className="drop-shadow-sm">
      {/* Body */}
      <ellipse cx="12" cy="22" rx="7" ry="3" fill={shirt} opacity={0.85} />
      <rect x="8" y="17" width="8" height="5" rx="2.5" fill={shirt} />
      {/* Neck */}
      <rect x="10.5" y="15.5" width="3" height="2.5" rx="1" fill={skin} />
      {/* Head */}
      <ellipse cx="12" cy="10.5" rx="5.5" ry="6.5" fill={skin} />
      {/* Hair */}
      <path d="M7 7C7 3.5 9 2 12 2C15 2 17 3.5 17 7L17 9L7 9Z" fill={hair} />
      {/* Eyebrows (angry) */}
      {angry && (
        <>
          <line x1="8" y1="8.5" x2="11" y2="9.5" stroke="#5a3a1f" strokeWidth="0.6" strokeLinecap="round" />
          <line x1="16" y1="8.5" x2="13" y2="9.5" stroke="#5a3a1f" strokeWidth="0.6" strokeLinecap="round" />
        </>
      )}
      {/* Eyes */}
      <circle cx="10" cy="11" r="1" fill="#1a1a2e" />
      <circle cx="14" cy="11" r="1" fill="#1a1a2e" />
      {/* Mouth */}
      {angry ? (
        <path d="M10 15 Q12 13.5 14 15" stroke="#8b5e3c" strokeWidth="0.5" fill="none" strokeLinecap="round" />
      ) : (
        <path d="M10 14 Q12 15.5 14 14" stroke="#8b5e3c" strokeWidth="0.5" fill="none" strokeLinecap="round" />
      )}
    </svg>
  )
}

/* ── Serving indicator bubble (appears above desk when serving) ── */

function ServingBubble({ result }: { result: GuicheTickResult }) {
  const isDeposit = result.action_type === "deposit"
  const isComplaint = result.action_type === "complaint"
  const Icon = isComplaint ? MessageSquareWarning : isDeposit ? ArrowDownToLine : ArrowUpFromLine

  const bubbleStyle = isComplaint
    ? "bg-red-50 dark:bg-red-950/80 border-red-300/30 dark:border-red-700/30 shadow-red-200/20 dark:shadow-red-900/30"
    : isDeposit
      ? "bg-emerald-50 dark:bg-emerald-950/80 border-emerald-300/30 dark:border-emerald-700/30 shadow-emerald-200/20 dark:shadow-emerald-900/30"
      : "bg-violet-50 dark:bg-violet-950/80 border-violet-300/30 dark:border-violet-700/30 shadow-violet-200/20 dark:shadow-violet-900/30"

  const iconColor = isComplaint ? "text-red-500" : isDeposit ? "text-emerald-500" : "text-violet-500"
  const label = isComplaint ? "Reclamacao" : result.client_name.split(" ")[0]

  const arrowStyle = isComplaint
    ? "bg-red-50 dark:bg-red-950/80 border-red-300/30 dark:border-red-700/30"
    : isDeposit
      ? "bg-emerald-50 dark:bg-emerald-950/80 border-emerald-300/30 dark:border-emerald-700/30"
      : "bg-violet-50 dark:bg-violet-950/80 border-violet-300/30 dark:border-violet-700/30"

  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.9 }}
      transition={{ type: "spring", damping: 20, stiffness: 300 }}
      className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-20"
    >
      <div className={`px-2.5 py-1 rounded-lg border shadow-lg whitespace-nowrap ${bubbleStyle}`}>
        <div className="flex items-center gap-1.5">
          <Icon className={`w-2.5 h-2.5 ${iconColor}`} />
          <span className="text-[9px] font-bold text-foreground/80 truncate max-w-[70px]">
            {label}
          </span>
        </div>
        {isComplaint ? (
          <p className="text-[7px] font-mono text-red-500 dark:text-red-400 text-center mt-0.5">
            {result.client_name.split(" ")[0]}
          </p>
        ) : result.revenue > 0 ? (
          <p className="text-[7px] font-mono text-emerald-600 dark:text-emerald-400 text-center mt-0.5">
            +R$ {result.revenue.toFixed(2)}
          </p>
        ) : null}
      </div>
      {/* Arrow */}
      <div className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 rotate-45 border-r border-b ${arrowStyle}`} />
    </motion.div>
  )
}

/* ── Cooldown overlay ── */

function CooldownOverlay({ remaining }: { remaining: number }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 rounded-xl bg-black/15 dark:bg-black/25 flex flex-col items-center justify-center z-10 pointer-events-none"
    >
      <Clock className="w-3.5 h-3.5 text-muted-foreground/60 mb-0.5" />
      <span className="text-[8px] font-mono font-bold text-muted-foreground/60">{Math.ceil(remaining)}s</span>
    </motion.div>
  )
}

/* ── Activity ripple around active desks ── */

function ActivityRipple({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <div className="absolute inset-0 pointer-events-none">
      {[0, 1].map((i) => (
        <motion.div
          key={i}
          className="absolute inset-0 rounded-xl border border-emerald-400/15 dark:border-emerald-500/10"
          initial={{ scale: 1, opacity: 0.3 }}
          animate={{ scale: 1.15 + i * 0.1, opacity: 0 }}
          transition={{ repeat: Infinity, duration: 2.5, delay: i * 0.6, ease: "easeOut" }}
        />
      ))}
    </div>
  )
}

/* ── Main TellerDesk component ── */

export function TellerDesk({ index, employee, guicheState, lastResult, isLast }: TellerDeskProps) {
  const [showPopover, setShowPopover] = useState(false)
  const isOccupied = !!employee
  const isServing = guicheState?.status === "served"
  const isCooldown = guicheState?.status === "cooldown"
  const showNpc = (isServing || isCooldown) && !!lastResult

  const handleClick = () => {
    if (isOccupied) setShowPopover((v) => !v)
  }

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.1 + index * 0.08 }}
      className="relative"
    >
      {/* Serving indicator bubble (visible during served + cooldown) */}
      <AnimatePresence>
        {showNpc && lastResult && <ServingBubble result={lastResult} />}
      </AnimatePresence>

      <motion.div
        whileHover={{ scale: 1.03, y: -2 }}
        onClick={handleClick}
        className="relative group cursor-pointer"
      >
        <ActivityRipple active={isOccupied && !isCooldown} />

        <div
          className={`relative flex flex-col items-center justify-center w-[148px] h-[130px] rounded-xl border transition-all duration-300 ${
            isServing
              ? "border-sky-300/30 dark:border-sky-600/20 bg-[#f0f7ff] dark:bg-[#0f1a2a] shadow-md shadow-sky-200/20 dark:shadow-sky-900/20"
              : isCooldown && lastResult
                ? "border-amber-300/20 dark:border-amber-700/15 bg-[#fdf8f0] dark:bg-[#1a1508] shadow-sm"
                : isOccupied
                  ? "border-emerald-300/25 dark:border-emerald-700/15 bg-[#f0faf4] dark:bg-[#0f1a14] shadow-sm"
                  : "border-[#d4c5a9]/25 dark:border-[#3a3530]/20 bg-[#faf7f2] dark:bg-[#15130f]"
          }`}
        >
          {/* Cooldown overlay */}
          <AnimatePresence>
            {isCooldown && guicheState && (
              <CooldownOverlay remaining={guicheState.cooldown_remaining} />
            )}
          </AnimatePresence>

          {/* Guiche number */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2">
            <div className={`px-2 py-0.5 rounded text-[7px] font-black tracking-[0.15em] ${
              isServing
                ? "bg-sky-100 dark:bg-sky-900/40 text-sky-600 dark:text-sky-400"
                : isOccupied
                  ? "bg-emerald-100/60 dark:bg-emerald-900/30 text-emerald-600/70 dark:text-emerald-400/60"
                  : "bg-[#ede8df] dark:bg-[#252018] text-[#a09580] dark:text-[#5a5040]"
            }`}>
              {String(index + 1).padStart(2, "0")}
            </div>
          </div>

          {/* Status LED */}
          <div className="absolute top-2.5 right-2.5">
            <motion.div
              className={`w-1.5 h-1.5 rounded-full ${
                isServing ? "bg-sky-400" : isOccupied ? "bg-emerald-400" : "bg-[#c4b596]/40 dark:bg-[#3a3530]/60"
              }`}
              animate={
                isServing
                  ? { boxShadow: ["0 0 0px #38bdf8", "0 0 5px #38bdf8", "0 0 0px #38bdf8"] }
                  : isOccupied
                    ? { boxShadow: ["0 0 0px #10b981", "0 0 5px #10b981", "0 0 0px #10b981"] }
                    : {}
              }
              transition={{ repeat: Infinity, duration: 2 }}
            />
          </div>

          {/* Content area: employee + NPC client */}
          <div className="mt-5 flex flex-col items-center">
            {isOccupied && employee ? (
              <div className="flex flex-col items-center">
                {/* Employee + NPC side by side when serving */}
                <div className="flex items-end gap-1.5">
                  {/* NPC client (shown during served + cooldown) */}
                  <AnimatePresence>
                    {showNpc && lastResult && (
                      <motion.div
                        initial={{ x: -20, opacity: 0, scale: 0.7 }}
                        animate={{ x: 0, opacity: isCooldown ? 0.5 : 1, scale: 1 }}
                        exit={{ x: 20, opacity: 0, scale: 0.7 }}
                        transition={{ type: "spring", damping: 15, stiffness: 200 }}
                        className="flex flex-col items-center"
                      >
                        <NpcAvatar name={lastResult.client_name} angry={lastResult.action_type === "complaint"} />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Employee avatar */}
                  <div className={`${isCooldown ? "opacity-50" : ""} transition-opacity`}>
                    <EmployeeAvatar
                      name={employee.name}
                      role={employee.role}
                      skill={employee.skill}
                      motivation={employee.motivation}
                      size="md"
                    />
                  </div>
                </div>

                {/* Employee name */}
                <p className="text-[9px] text-emerald-600/80 dark:text-emerald-400/70 truncate max-w-[110px] font-semibold mt-1">
                  {employee.name.split(" ")[0]}
                </p>

                {/* Stats */}
                <div className="flex items-center gap-1.5 mt-1">
                  <div className="flex items-center gap-0.5" title="Habilidade">
                    <div className="w-1 h-1 rounded-full bg-cyan-400/60" />
                    <span className="text-[7px] font-mono text-cyan-500/60 dark:text-cyan-400/50">{employee.skill}</span>
                  </div>
                  <div className="flex items-center gap-0.5" title="Motivacao">
                    <div className="w-1 h-1 rounded-full bg-rose-400/60" />
                    <span className="text-[7px] font-mono text-rose-500/60 dark:text-rose-400/50">{employee.motivation}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1 mt-2">
                <div className="w-8 h-6 rounded bg-[#e8e0d0]/60 dark:bg-[#252018]/60 flex items-center justify-center">
                  <Monitor className="w-4 h-4 text-[#b0a590]/60 dark:text-[#4a4030]/60" />
                </div>
                <p className="text-[8px] font-bold uppercase tracking-wider text-[#b0a590]/60 dark:text-[#4a4030]/60">
                  Vazio
                </p>
              </div>
            )}
          </div>

          {/* Hover glow */}
          <div className="absolute -inset-1 rounded-2xl bg-emerald-400/5 opacity-0 group-hover:opacity-100 blur-md transition-opacity -z-10" />
        </div>
      </motion.div>

      {/* Glass divider between desks */}
      {!isLast && (
        <div className="absolute -right-[2px] top-2 bottom-2 w-px z-10 pointer-events-none bg-[#c4b596]/15 dark:bg-[#3a3530]/15" />
      )}

      {/* Popover */}
      <AnimatePresence>
        {showPopover && employee && (
          <EmployeePopover
            employee={employee}
            deskIndex={index}
            onClose={() => setShowPopover(false)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}
