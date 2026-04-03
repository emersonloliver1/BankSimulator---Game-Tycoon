"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, GraduationCap, UserMinus, Zap, Heart, Star, DollarSign, ChevronDown } from "lucide-react"
import { useGameStore } from "@/lib/store"
import { api } from "@/lib/api"
import type { Employee, TrainingType } from "@/lib/types"
import { EmployeeAvatar } from "./EmployeeAvatar"

const TRAINING_OPTIONS: { value: TrainingType; label: string; cost: number; desc: string }[] = [
  { value: "general", label: "Geral", cost: 2000, desc: "+3 skill" },
  { value: "credit_analysis", label: "Credito", cost: 5000, desc: "+5 skill credito" },
  { value: "customer_service", label: "Atendimento", cost: 5000, desc: "+5 skill atendimento" },
  { value: "compliance_training", label: "Compliance", cost: 5000, desc: "+5 skill compliance" },
  { value: "commercial", label: "Comercial", cost: 5000, desc: "+5 skill vendas" },
]

const SPECIALIZATION_LABELS: Record<string, { label: string; color: string }> = {
  credit: { label: "Credito", color: "text-green-400 bg-green-500/10 border-green-500/20" },
  service: { label: "Atendimento", color: "text-sky-400 bg-sky-500/10 border-sky-500/20" },
  compliance: { label: "Compliance", color: "text-red-400 bg-red-500/10 border-red-500/20" },
  commercial: { label: "Comercial", color: "text-purple-400 bg-purple-500/10 border-purple-500/20" },
}

interface EmployeePopoverProps {
  employee: Employee
  deskIndex: number
  onClose: () => void
}

function StatBar({ label, value, max, color, icon: Icon }: {
  label: string
  value: number
  max: number
  color: string
  icon: React.ElementType
}) {
  const pct = Math.min((value / max) * 100, 100)
  return (
    <div className="flex items-center gap-2">
      <Icon className={`w-3.5 h-3.5 ${color} shrink-0`} />
      <div className="flex-1">
        <div className="flex justify-between mb-0.5">
          <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold">{label}</span>
          <span className={`text-[10px] font-mono font-bold ${color}`}>{value}</span>
        </div>
        <div className="h-1.5 rounded-full bg-white/[0.04] overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{ backgroundColor: `currentColor` }}
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
            <div className={`h-full rounded-full ${color.replace("text-", "bg-")}`} />
          </motion.div>
        </div>
      </div>
    </div>
  )
}

export function EmployeePopover({ employee, deskIndex, onClose }: EmployeePopoverProps) {
  const { session, fireEmployee, addNotification } = useGameStore()
  const [showTrainingMenu, setShowTrainingMenu] = useState(false)
  const [training, setTraining] = useState(false)

  const handleSpecializedTrain = async (type: TrainingType) => {
    if (!session || training) return
    setTraining(true)
    try {
      const result = await api.trainEmployeeSpecialized(session.id, employee.id, type)
      addNotification("success", `${employee.name} treinado em ${type}! Skill: ${result.new_skill}`)
      onClose()
    } catch (e) {
      addNotification("error", e instanceof Error ? e.message : "Erro no treinamento")
    } finally {
      setTraining(false)
    }
  }

  const spec = employee.specialization ? SPECIALIZATION_LABELS[employee.specialization] : null

  const handleFire = async () => {
    if (!session) return
    await fireEmployee(session.id, employee.id)
    onClose()
  }

  return (
    <>
      {/* Backdrop */}
      <motion.div
        className="fixed inset-0 z-40"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />

      {/* Panel */}
      <motion.div
        initial={{ opacity: 0, y: 10, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.95 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="absolute z-50 w-56 -top-4 left-1/2 -translate-x-1/2 -translate-y-full"
      >
        <div className="relative bg-card border border-emerald-500/20 rounded-2xl p-4 shadow-2xl shadow-emerald-900/20 backdrop-blur-xl">
          {/* Top accent line */}
          <div className="absolute top-0 left-4 right-4 h-px bg-gradient-to-r from-transparent via-emerald-500/40 to-transparent" />

          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-2 right-2 p-1 rounded-lg hover:bg-game-surface-hover transition-colors"
          >
            <X className="w-3 h-3 text-muted-foreground" />
          </button>

          {/* Header */}
          <div className="flex items-center gap-3 mb-4">
            <EmployeeAvatar
              name={employee.name}
              role={employee.role}
              skill={employee.skill}
              motivation={employee.motivation}
              size="lg"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground truncate">{employee.name}</p>
              <div className="flex items-center gap-1">
                <p className="text-[9px] uppercase tracking-widest text-emerald-500/70 font-bold">
                  Guichê {deskIndex + 1}
                </p>
                {spec && (
                  <span className={`px-1.5 py-0.5 rounded text-[7px] font-bold uppercase border ${spec.color}`}>
                    {spec.label}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="space-y-2.5 mb-4">
            <StatBar label="Habilidade" value={employee.skill} max={100} color="text-cyan-400" icon={Zap} />
            <StatBar label="Motivação" value={employee.motivation} max={100} color="text-rose-400" icon={Heart} />
            <StatBar label="Experiência" value={employee.experience} max={100} color="text-amber-400" icon={Star} />
          </div>

          {/* Salary */}
          <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-game-surface border border-game-border mb-4">
            <DollarSign className="w-3.5 h-3.5 text-emerald-500/60" />
            <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">Salário</span>
            <span className="ml-auto text-xs font-mono font-bold text-emerald-400/80">
              R$ {employee.salary.toLocaleString("pt-BR")}
            </span>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setShowTrainingMenu(!showTrainingMenu)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 hover:bg-cyan-500/15 transition-colors"
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span className="text-[10px] font-bold uppercase tracking-wider">Treinar</span>
              <ChevronDown className={`w-3 h-3 transition-transform ${showTrainingMenu ? 'rotate-180' : ''}`} />
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={handleFire}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/15 transition-colors"
            >
              <UserMinus className="w-3.5 h-3.5" />
              <span className="text-[10px] font-bold uppercase tracking-wider">Demitir</span>
            </motion.button>
          </div>

          {/* Training Menu */}
          <AnimatePresence>
            {showTrainingMenu && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden mt-2"
              >
                <div className="space-y-1">
                  {TRAINING_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => handleSpecializedTrain(opt.value)}
                      disabled={training}
                      className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors disabled:opacity-50"
                    >
                      <span className="text-[9px] font-bold text-foreground">{opt.label}</span>
                      <span className="text-[8px] text-muted-foreground">{opt.desc} • R$ {opt.cost.toLocaleString("pt-BR")}</span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Arrow */}
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 rotate-45 bg-card border-r border-b border-emerald-500/20" />
        </div>
      </motion.div>
    </>
  )
}
