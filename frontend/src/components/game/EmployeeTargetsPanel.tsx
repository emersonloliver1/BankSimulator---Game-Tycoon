"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import {
  Trophy,
  CheckCircle2,
  Target,
  DollarSign,
  Loader2,
} from "lucide-react"
import { api } from "@/lib/api"
import { useGameStore } from "@/lib/store"
import type { EmployeeTarget, Employee } from "@/lib/types"

function fmt(v: number) {
  if (v >= 1e6) return "R$ " + (v / 1e6).toFixed(1) + "M"
  if (v >= 1e3) return "R$ " + (v / 1e3).toFixed(1) + "K"
  return "R$ " + v.toFixed(0)
}

const TARGET_LABELS: Record<string, string> = {
  accounts_opened: "Contas Abertas",
  loans_prepared: "Pareceres",
  products_sold: "Produtos Vendidos",
  collections: "Cobrancas",
  complaints_resolved: "Reclamacoes",
  audits_reviewed: "Auditorias",
}

const ROLE_COLORS: Record<string, string> = {
  teller: "bg-sky-500/15 text-sky-400 border-sky-500/20",
  analyst: "bg-violet-500/15 text-violet-400 border-violet-500/20",
  manager: "bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
  director: "bg-amber-500/15 text-amber-400 border-amber-500/20",
}

const ROLE_LABELS: Record<string, string> = {
  teller: "Caixa",
  analyst: "Analista",
  manager: "Gerente",
  director: "Diretor",
}

interface EmployeeGroup {
  employee: Employee
  targets: EmployeeTarget[]
}

function ProgressBar({ current, target }: { current: number; target: number }) {
  const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0
  const color =
    pct >= 100
      ? "from-emerald-500 to-emerald-400"
      : pct >= 50
        ? "from-amber-500 to-amber-400"
        : "from-red-500 to-red-400"

  return (
    <div className="flex items-center gap-2 w-full">
      <div className="flex-1 h-2 rounded-full bg-game-track overflow-hidden">
        <motion.div
          className={`h-full rounded-full bg-gradient-to-r ${color}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </div>
      <span className="text-[9px] font-mono font-bold tabular-nums text-muted-foreground min-w-[4rem] text-right">
        {current}/{target} ({Math.round(pct)}%)
      </span>
    </div>
  )
}

function MotivationGauge({ value }: { value: number }) {
  const color =
    value > 60
      ? "from-emerald-500 to-emerald-400"
      : value > 30
        ? "from-amber-500 to-amber-400"
        : "from-red-500 to-red-400"

  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[8px] uppercase tracking-wider text-muted-foreground">Moral</span>
      <div className="w-16 h-1.5 rounded-full bg-game-track overflow-hidden">
        <motion.div
          className={`h-full rounded-full bg-gradient-to-r ${color}`}
          animate={{ width: `${value}%` }}
        />
      </div>
      <span className="text-[9px] font-bold tabular-nums text-muted-foreground">{value}</span>
    </div>
  )
}

function EmployeeCard({ group, index }: { group: EmployeeGroup; index: number }) {
  const { employee, targets } = group
  const roleColor = ROLE_COLORS[employee.role] ?? "bg-zinc-500/15 text-zinc-400 border-zinc-500/20"
  const roleLabel = ROLE_LABELS[employee.role] ?? employee.role

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="p-4 rounded-xl bg-game-surface border border-game-border"
    >
      {/* Employee Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-foreground">{employee.name}</span>
          <span
            className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border ${roleColor}`}
          >
            {roleLabel}
          </span>
        </div>
        <MotivationGauge value={employee.motivation} />
      </div>

      {/* Targets */}
      {targets.length > 0 ? (
        <div className="space-y-2.5">
          {targets.map((t) => {
            const pct = t.target_value > 0 ? (t.current_progress / t.target_value) * 100 : 0
            const achieved = pct >= 100
            return (
              <div key={t.id}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    {achieved ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Target className="w-3 h-3 text-muted-foreground/60" />
                    )}
                    <span
                      className={`text-[11px] font-semibold ${
                        achieved ? "text-emerald-300" : "text-secondary-foreground"
                      }`}
                    >
                      {TARGET_LABELS[t.target_type] ?? t.target_type}
                    </span>
                  </div>
                  {t.bonus_amount > 0 && (
                    <span
                      className={`text-[9px] font-bold tabular-nums ${
                        achieved ? "text-emerald-400" : "text-muted-foreground/50"
                      }`}
                    >
                      +{fmt(t.bonus_amount)}
                    </span>
                  )}
                </div>
                <ProgressBar current={t.current_progress} target={t.target_value} />
              </div>
            )
          })}
        </div>
      ) : (
        <p className="text-[11px] text-muted-foreground/50 text-center py-2">
          Sem metas atribuidas
        </p>
      )}
    </motion.div>
  )
}

export function EmployeeTargetsPanel() {
  const session = useGameStore((s) => s.session)
  const employees = useGameStore((s) => s.employees)
  const [targets, setTargets] = useState<EmployeeTarget[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session) return
    let cancelled = false
    const load = async () => {
      try {
        const res = await api.getEmployeeTargets(session.id)
        if (!cancelled) setTargets(res.targets ?? [])
      } catch {
        if (!cancelled) setTargets([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [session])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40 text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin mr-2" />
        Carregando metas...
      </div>
    )
  }

  // Group targets by employee
  const groups: EmployeeGroup[] = employees.map((emp) => ({
    employee: emp,
    targets: targets.filter((t) => t.employee_id === emp.id),
  }))
  // Only show employees that have targets, or all if there are targets
  const filteredGroups = targets.length > 0
    ? groups.filter((g) => g.targets.length > 0)
    : groups

  // Summary
  const totalTargets = targets.length
  const achieved = targets.filter(
    (t) => t.target_value > 0 && t.current_progress >= t.target_value,
  ).length
  const totalBonus = targets
    .filter((t) => t.target_value > 0 && t.current_progress >= t.target_value)
    .reduce((acc, t) => acc + t.bonus_amount, 0)

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-2">
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-xl bg-game-surface border border-game-border text-center"
        >
          <Target className="w-4 h-4 text-sky-400 mx-auto mb-1" />
          <p className="text-lg font-black text-foreground tabular-nums">{totalTargets}</p>
          <p className="text-[9px] text-muted-foreground uppercase font-bold">Total Metas</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="p-3 rounded-xl bg-game-surface border border-game-border text-center"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
          <p className="text-lg font-black text-emerald-400 tabular-nums">{achieved}</p>
          <p className="text-[9px] text-muted-foreground uppercase font-bold">Alcancadas</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="p-3 rounded-xl bg-game-surface border border-game-border text-center"
        >
          <DollarSign className="w-4 h-4 text-amber-400 mx-auto mb-1" />
          <p className="text-lg font-black text-amber-400 tabular-nums">{fmt(totalBonus)}</p>
          <p className="text-[9px] text-muted-foreground uppercase font-bold">Bonus Total</p>
        </motion.div>
      </div>

      {/* Employee Groups */}
      {filteredGroups.length > 0 ? (
        filteredGroups.map((group, i) => (
          <EmployeeCard key={group.employee.id} group={group} index={i} />
        ))
      ) : (
        <div className="p-6 rounded-xl bg-game-surface border border-game-border text-center">
          <Trophy className="w-8 h-8 text-lime-400 mx-auto mb-2 opacity-40" />
          <p className="text-xs text-muted-foreground">
            Nenhuma meta atribuida. As metas sao criadas automaticamente a cada semana.
          </p>
        </div>
      )}
    </div>
  )
}
