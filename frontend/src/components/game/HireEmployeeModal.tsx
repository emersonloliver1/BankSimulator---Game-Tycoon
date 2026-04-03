"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, UserPlus, Briefcase, DollarSign, AlertTriangle } from "lucide-react"
import { useGameStore } from "@/lib/store"

const ROLES = [
  { value: "teller", label: "Atendente", salary: 3200, desc: "Atende clientes nos guichês" },
  { value: "analyst", label: "Analista", salary: 5200, desc: "Análise de crédito e risco" },
  { value: "manager", label: "Gerente", salary: 7800, desc: "Gestão de equipe e resolução de conflitos" },
  { value: "director", label: "Diretor", salary: 12000, desc: "Revisão de compliance e decisões estratégicas" },
] as const

function formatMoney(v: number): string {
  return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 0 })}`
}

interface HireEmployeeModalProps {
  open: boolean
  onClose: () => void
}

export function HireEmployeeModal({ open, onClose }: HireEmployeeModalProps) {
  const { hireEmployee, bank, employees, agency } = useGameStore()
  const [role, setRole] = useState<string>("teller")
  const [loading, setLoading] = useState(false)

  const selectedRole = ROLES.find((r) => r.value === role) ?? ROLES[0]
  const hiringCost = selectedRole.salary * 0.6
  const canAfford = (bank?.capital ?? 0) >= hiringCost
  const maxTellers = agency?.max_tellers ?? 3
  const currentTellers = employees.filter((e) => e.role === "teller").length
  const tellersFull = role === "teller" && currentTellers >= maxTellers

  const handleHire = async () => {
    if (!canAfford || tellersFull) return
    setLoading(true)
    const ok = await hireEmployee(role)
    setLoading(false)
    if (ok) onClose()
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[10000] flex items-center justify-center"
          style={{ background: "rgba(0,0,0,0.4)" }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            transition={{ type: "spring", damping: 28, stiffness: 340 }}
            className="w-[420px] max-w-[92vw] bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/15 flex items-center justify-center">
                  <UserPlus className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <p className="text-sm font-black uppercase tracking-wider text-foreground">Contratar</p>
                  <p className="text-[10px] text-muted-foreground">Novo funcionário</p>
                </div>
              </div>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Role selector */}
            <div className="p-5 space-y-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2.5">Cargo</p>
                <div className="grid grid-cols-4 gap-2">
                  {ROLES.map((r) => {
                    const isSelected = role === r.value
                    const isTellerFull = r.value === "teller" && currentTellers >= maxTellers
                    return (
                      <motion.button
                        key={r.value}
                        whileHover={{ scale: isTellerFull ? 1 : 1.03 }}
                        whileTap={{ scale: isTellerFull ? 1 : 0.97 }}
                        onClick={() => !isTellerFull && setRole(r.value)}
                        disabled={isTellerFull}
                        className={`relative flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all ${
                          isTellerFull
                            ? "opacity-40 cursor-not-allowed border-game-border bg-game-surface"
                            : isSelected
                              ? "border-emerald-500/30 bg-emerald-500/[0.06] shadow-lg shadow-emerald-900/10"
                              : "border-game-border bg-game-surface hover:bg-game-surface-hover hover:border-game-border"
                        }`}
                      >
                        <Briefcase className={`w-4 h-4 ${isSelected ? "text-emerald-400" : "text-muted-foreground"}`} />
                        <span className={`text-[11px] font-bold ${isSelected ? "text-emerald-300" : "text-secondary-foreground"}`}>
                          {r.label}
                        </span>
                        <span className="text-[9px] text-muted-foreground font-mono">{formatMoney(r.salary)}/mês</span>
                        {isTellerFull && (
                          <span className="text-[8px] text-amber-400 font-bold">LOTADO</span>
                        )}
                      </motion.button>
                    )
                  })}
                </div>
              </div>

              {/* Info card */}
              <div className="p-3 rounded-xl bg-game-surface border border-game-border">
                <p className="text-[11px] text-muted-foreground leading-relaxed mb-3">{selectedRole.desc}</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-400/60" />
                    <div>
                      <p className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold">Salário</p>
                      <p className="text-xs font-bold text-foreground">{formatMoney(selectedRole.salary)}/mês</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-3.5 h-3.5 text-amber-400/60" />
                    <div>
                      <p className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold">Custo contratação</p>
                      <p className="text-xs font-bold text-amber-300">{formatMoney(hiringCost)}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Stats preview */}
              <div className="flex gap-4 px-1">
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-cyan-400/60" />
                  <span className="text-[9px] text-muted-foreground">Habilidade: <span className="text-cyan-400 font-bold">55</span></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-rose-400/60" />
                  <span className="text-[9px] text-muted-foreground">Motivação: <span className="text-rose-400 font-bold">72</span></span>
                </div>
              </div>

              {/* Warning */}
              {!canAfford && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/15">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                  <p className="text-[10px] text-red-300">Capital insuficiente para contratação</p>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 pb-5">
              <motion.button
                whileHover={{ scale: canAfford && !tellersFull ? 1.02 : 1 }}
                whileTap={{ scale: canAfford && !tellersFull ? 0.98 : 1 }}
                onClick={handleHire}
                disabled={!canAfford || tellersFull || loading}
                className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm transition-all ${
                  canAfford && !tellersFull
                    ? "bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20"
                    : "bg-game-surface border border-game-border text-muted-foreground/40 cursor-not-allowed"
                }`}
              >
                <UserPlus className="w-4 h-4" />
                {loading ? "Contratando..." : `Contratar — ${formatMoney(hiringCost)}`}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
