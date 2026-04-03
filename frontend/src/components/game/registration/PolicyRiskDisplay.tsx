"use client"

import { motion } from "framer-motion"
import {
  AlertTriangle, AlertOctagon, Info, TrendingUp, Landmark,
} from "lucide-react"
import type { RiskFactor, PolicyThresholds, EconomicScenario } from "@/lib/types"
import { SCENARIO_LABELS } from "@/lib/types"
import { formatMoney } from "./helpers"
import { SectionHeader } from "./SharedComponents"

const SEVERITY_CONFIG = {
  positive: { bg: "bg-emerald-500/10", border: "border-emerald-500/15", text: "text-emerald-400", icon: TrendingUp },
  low: { bg: "bg-cyan-500/10", border: "border-cyan-500/15", text: "text-cyan-400", icon: Info },
  medium: { bg: "bg-amber-500/10", border: "border-amber-500/15", text: "text-amber-400", icon: AlertTriangle },
  high: { bg: "bg-red-500/10", border: "border-red-500/15", text: "text-red-400", icon: AlertOctagon },
} as const

export function RiskFactorsSection({ factors }: { factors: RiskFactor[] }) {
  if (factors.length === 0) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.55 }}
      className="p-4 rounded-lg bg-muted/60 dark:bg-white/[0.015] border border-border dark:border-game-border"
    >
      <div className="flex items-center gap-2 mb-3">
        <AlertOctagon className="w-3.5 h-3.5 text-amber-400/60" />
        <p className="text-[9px] font-bold font-mono uppercase tracking-[0.15em] text-muted-foreground">
          Fatores de Risco Analisados
        </p>
      </div>
      <div className="space-y-1.5">
        {factors.map((factor, i) => {
          const config = SEVERITY_CONFIG[factor.severity] || SEVERITY_CONFIG.low
          const SeverityIcon = config.icon
          return (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.6 + i * 0.06 }}
              className={`flex items-start gap-2.5 p-2 rounded-lg ${config.bg} border ${config.border}`}
            >
              <SeverityIcon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${config.text}`} />
              <div className="min-w-0">
                <p className={`text-[10px] font-bold font-mono ${config.text}`}>{factor.label}</p>
                <p className="text-[9px] font-mono text-muted-foreground">{factor.detail}</p>
              </div>
            </motion.div>
          )
        })}
      </div>
    </motion.div>
  )
}

export function PolicyThresholdsSection({ thresholds }: { thresholds: PolicyThresholds }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.6 }}
      className="p-3 rounded-lg bg-violet-50 dark:bg-violet-500/[0.02] border border-violet-200 dark:border-violet-500/10"
    >
      <div className="flex items-center gap-2 mb-2">
        <Landmark className="w-3.5 h-3.5 text-violet-400/60" />
        <span className="text-[9px] font-bold font-mono uppercase tracking-[0.15em] text-violet-400/80">
          Politica do Banco Aplicada
        </span>
        {thresholds.economic_scenario !== "stable" && (
          <span className={`ml-auto text-[8px] font-bold font-mono px-1.5 py-0.5 rounded uppercase tracking-wider border ${
            thresholds.economic_scenario === "crisis"
              ? "bg-red-500/10 text-red-400 border-red-500/15"
              : thresholds.economic_scenario === "recession"
              ? "bg-amber-500/10 text-amber-400 border-amber-500/15"
              : "bg-emerald-500/10 text-emerald-400 border-emerald-500/15"
          }`}>
            {SCENARIO_LABELS[thresholds.economic_scenario as EconomicScenario] || thresholds.economic_scenario}
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2 rounded bg-card/60 border border-game-border">
          <p className="text-[8px] font-mono uppercase text-muted-foreground tracking-wider">Score Minimo</p>
          <p className="text-sm font-black font-mono tabular-nums text-foreground">
            {thresholds.min_score}
          </p>
          {thresholds.min_score !== thresholds.original_min_score && (
            <p className="text-[8px] font-mono text-amber-400">
              base: {thresholds.original_min_score} (ajustado pelo cenario)
            </p>
          )}
        </div>
        <div className="p-2 rounded bg-card/60 border border-game-border">
          <p className="text-[8px] font-mono uppercase text-muted-foreground tracking-wider">Renda Minima</p>
          <p className="text-sm font-black font-mono tabular-nums text-foreground">
            {formatMoney(thresholds.min_income)}
          </p>
          {thresholds.min_income !== thresholds.original_min_income && (
            <p className="text-[8px] font-mono text-amber-400">
              base: {formatMoney(thresholds.original_min_income)}
            </p>
          )}
        </div>
        {thresholds.payroll_margin != null && (
          <div className="p-2 rounded bg-card/60 border border-game-border">
            <p className="text-[8px] font-mono uppercase text-muted-foreground tracking-wider">
              Margem Consignavel (35%)
            </p>
            <p className="text-sm font-black font-mono tabular-nums text-emerald-400">
              {formatMoney(thresholds.payroll_margin)}/mes
            </p>
          </div>
        )}
        {thresholds.max_credit_for_grade != null && !thresholds.payroll_margin && (
          <div className="p-2 rounded bg-card/60 border border-game-border">
            <p className="text-[8px] font-mono uppercase text-muted-foreground tracking-wider">
              Limite Faixa {thresholds.client_grade}
            </p>
            <p className="text-sm font-black font-mono tabular-nums text-foreground">
              {formatMoney(thresholds.max_credit_for_grade)}
            </p>
          </div>
        )}
        <div className="p-2 rounded bg-card/60 border border-game-border">
          <p className="text-[8px] font-mono uppercase text-muted-foreground tracking-wider">Comprovacao Renda</p>
          <p className="text-[11px] font-bold font-mono text-foreground">
            {thresholds.income_proof_policy === "always" ? "Obrigatoria"
              : thresholds.income_proof_policy === "never" ? "Dispensada"
              : `Acima de ${formatMoney(thresholds.income_proof_threshold)}`}
          </p>
        </div>
      </div>
    </motion.div>
  )
}
