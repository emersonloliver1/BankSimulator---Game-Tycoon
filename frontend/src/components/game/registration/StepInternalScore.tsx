"use client"

import { motion } from "framer-motion"
import {
  AlertTriangle, ArrowRight, Clock, Activity, BadgeCheck,
} from "lucide-react"
import type { Client } from "@/lib/types"
import { getScoreColor, getRiskConfig } from "./helpers"
import { DataCell, ScoreBar, SectionHeader, ActionButton } from "./SharedComponents"

export function StepInternalScore({ client, onNext }: { client: Client; onNext: () => void }) {
  const isExisting = client.is_bank_client
  const score = isExisting ? client.internal_score : 50
  const scoreColor = getScoreColor(score, 100)

  let relText = "Sem historico"
  if (isExisting && client.relationship_start) {
    const start = new Date(client.relationship_start)
    const now = new Date()
    const months = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 30))
    const years = Math.floor(months / 12)
    const rem = months % 12
    relText = years > 0 ? `${years}a ${rem}m` : `${rem} mes${rem !== 1 ? "es" : ""}`
  }

  const riskLabel =
    client.risk_profile === "low" ? "Baixo" : client.risk_profile === "medium" ? "Medio" : "Alto"

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-4"
    >
      <SectionHeader label="Score Interno do Banco" color="violet" />

      <div className="p-5 rounded-lg bg-muted/60 dark:bg-white/[0.015] border border-border dark:border-game-border">
        {!isExisting ? (
          <div className="text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-game-track/60 border border-game-border flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-amber-400/50" />
            </div>
            <div>
              <p className="text-sm font-bold font-mono text-amber-400 uppercase tracking-wider mb-1">
                Sem Historico Neste Banco
              </p>
              <p className="text-[11px] text-muted-foreground font-mono">
                Cliente novo — score default atribuido
              </p>
            </div>
            <div className="flex items-center justify-center gap-2">
              <span className="text-5xl font-black font-mono tabular-nums text-amber-400">{score}</span>
              <span className="text-lg text-muted-foreground font-mono">/100</span>
            </div>
            <ScoreBar value={score} max={100} height="h-4" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[8px] uppercase tracking-[0.2em] text-muted-foreground font-mono mb-1">Score Interno</p>
                <div className="flex items-baseline gap-2">
                  <motion.span
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-5xl font-black font-mono tabular-nums"
                    style={{ color: scoreColor, textShadow: `0 0 20px ${scoreColor}40` }}
                  >
                    {score}
                  </motion.span>
                  <span className="text-lg text-muted-foreground font-mono">/100</span>
                </div>
              </div>
              <div className="px-3 py-1.5 rounded bg-cyan-500/10 border border-cyan-500/15 text-center">
                <BadgeCheck className="w-4 h-4 text-cyan-400 mx-auto mb-0.5" />
                <p className="text-[8px] font-bold font-mono text-cyan-400 uppercase">Cliente</p>
              </div>
            </div>

            <ScoreBar value={score} max={100} height="h-4" />

            <div className="grid grid-cols-2 gap-px rounded-lg overflow-hidden bg-violet-50 dark:bg-violet-500/[0.04]">
              <DataCell label="Tempo de Relacionamento" value={relText} icon={Clock} color="#8b5cf6" />
              <DataCell
                label="Perfil de Risco"
                value={riskLabel}
                icon={Activity}
                color={getRiskConfig(client.risk_profile).color}
              />
            </div>
          </div>
        )}
      </div>

      <ActionButton onClick={onNext} label="> Prosseguir" icon={ArrowRight} />
    </motion.div>
  )
}
