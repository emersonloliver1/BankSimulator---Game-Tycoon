"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import {
  XCircle, ArrowRight, Clock, Search, Building2,
} from "lucide-react"
import { api } from "@/lib/api"
import type { Client, SerasimConsultResponse } from "@/lib/types"
import { SERASIM_GRADE_COLORS } from "@/lib/types"
import { formatDocument, getClientDocument, getClientDocumentLabel, getClientFinancialValue } from "@/lib/utils"
import { formatMoney, getGradeLetter } from "./helpers"
import { ScoreBar, SectionHeader, ActionButton } from "./SharedComponents"
import { TerminalLines } from "./CRTEffects"

export function StepSerasim({
  client,
  sessionId,
  onNext,
}: {
  client: Client
  sessionId: number
  onNext: () => void
}) {
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState<SerasimConsultResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const result = await api.consultSerasim(sessionId, client.id)
        if (!cancelled) setData(result)
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Erro na consulta")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 2200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [sessionId, client.id])

  const grade = data?.grade || getGradeLetter(data?.score || 0)
  const gradeColor = SERASIM_GRADE_COLORS[grade] || "#f59e0b"
  const historyYears = data ? Math.floor(data.credit_history_months / 12) : 0
  const historyMonths = data ? data.credit_history_months % 12 : 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="space-y-4"
    >
      <SectionHeader label="Consulta SeraSim Bureau" color="cyan" />

      {loading && (
        <div className="py-10">
          <TerminalLines
            lines={[
              "Conectando ao SeraSim Bureau Nacional...",
              `Transmitindo ${getClientDocumentLabel(client)}: ${getClientDocument(client) ? formatDocument(getClientDocument(client)) : "N/A"}...`,
              "Aguardando resposta do servidor externo...",
              "Recebendo dados de historico de credito...",
              "Processando resultado da consulta...",
            ]}
          />
        </div>
      )}

      {error && !loading && (
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-500/[0.06] border border-red-200 dark:border-red-500/15 text-center">
          <XCircle className="w-6 h-6 text-red-400 mx-auto mb-2" />
          <p className="text-sm text-red-400 font-mono font-bold">{error}</p>
        </div>
      )}

      {data && !loading && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          {data.consultation_meta && (
            <div className="rounded-2xl border border-cyan-500/15 bg-cyan-500/[0.05] p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[9px] font-mono font-bold uppercase tracking-[0.16em] text-cyan-400">
                    Dossie do Bureau
                  </p>
                  <p className="mt-1 text-[10px] font-mono text-muted-foreground">
                    {data.consultation_meta.provider_label}
                  </p>
                </div>
                <div className="text-right text-[9px] font-mono text-muted-foreground">
                  <p>Protocolo {data.consultation_meta.protocol}</p>
                  <p>{new Date(data.consultation_meta.queried_at).toLocaleString("pt-BR")}</p>
                </div>
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                {data.consultation_meta.alert_summary.map((alert) => (
                  <div key={alert} className="rounded-xl border border-cyan-500/10 bg-card/70 px-3 py-2">
                    <p className="text-[10px] font-mono text-secondary-foreground">{alert}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Score principal */}
          <div className="p-5 rounded-lg bg-muted/60 dark:bg-white/[0.015] border border-border dark:border-game-border">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-[8px] uppercase tracking-[0.2em] text-muted-foreground font-mono mb-1">Score de Credito</p>
                <div className="flex items-baseline gap-3">
                  <motion.span
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-4xl font-black font-mono tabular-nums"
                    style={{ color: gradeColor, textShadow: `0 0 20px ${gradeColor}40` }}
                  >
                    {data.score}
                  </motion.span>
                  <motion.span
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 }}
                    className="text-2xl font-black font-mono px-2.5 py-0.5 rounded"
                    style={{
                      color: gradeColor,
                      backgroundColor: `${gradeColor}12`,
                      border: `1px solid ${gradeColor}25`,
                    }}
                  >
                    {grade}
                  </motion.span>
                </div>
              </div>
              <div>
                {data.is_negative ? (
                  <motion.div
                    animate={{ opacity: [1, 0.5, 1] }}
                    transition={{ repeat: Infinity, duration: 1 }}
                    className="px-3 py-1.5 rounded bg-red-500/12 border border-red-500/25"
                  >
                    <span className="text-[10px] font-black font-mono text-red-400 uppercase tracking-wider">
                      Negativado
                    </span>
                  </motion.div>
                ) : (
                  <div className="px-3 py-1.5 rounded bg-emerald-500/12 border border-emerald-500/25">
                    <span className="text-[10px] font-black font-mono text-emerald-400 uppercase tracking-wider">
                      Limpo
                    </span>
                  </div>
                )}
              </div>
            </div>
            <ScoreBar value={data.score} max={1000} />
          </div>

          {/* Info grid with risk indicators */}
          <div className="grid grid-cols-3 gap-px rounded-lg overflow-hidden bg-cyan-50 dark:bg-cyan-500/[0.04]">
            <div className="bg-card p-3 relative">
              <div className="flex items-center gap-1.5 mb-1">
                <Clock className="w-3 h-3 text-cyan-600 dark:text-cyan-400/60" />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-cyan-600 dark:text-cyan-400/60">
                  Historico
                </span>
              </div>
              <p className="text-[13px] font-bold font-mono text-foreground">{`${historyYears}a ${historyMonths}m`}</p>
              {data.credit_history_months < 12 && (
                <span className="absolute top-1.5 right-1.5 text-[7px] font-bold font-mono px-1 py-0.5 rounded bg-red-500/12 text-red-400 border border-red-500/15 uppercase">
                  Curto
                </span>
              )}
              {data.credit_history_months >= 60 && (
                <span className="absolute top-1.5 right-1.5 text-[7px] font-bold font-mono px-1 py-0.5 rounded bg-emerald-500/12 text-emerald-400 border border-emerald-500/15 uppercase">
                  Solido
                </span>
              )}
            </div>
            <div className="bg-card p-3 relative">
              <div className="flex items-center gap-1.5 mb-1">
                <Search className="w-3 h-3 text-cyan-600 dark:text-cyan-400/60" />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold text-cyan-600 dark:text-cyan-400/60">
                  Consultas
                </span>
              </div>
              <p className="text-[13px] font-bold font-mono text-foreground">{data.recent_queries}</p>
              {data.recent_queries > 5 && (
                <span className="absolute top-1.5 right-1.5 text-[7px] font-bold font-mono px-1 py-0.5 rounded bg-red-500/12 text-red-400 border border-red-500/15 uppercase">
                  Alerta
                </span>
              )}
              {data.recent_queries <= 2 && (
                <span className="absolute top-1.5 right-1.5 text-[7px] font-bold font-mono px-1 py-0.5 rounded bg-emerald-500/12 text-emerald-400 border border-emerald-500/15 uppercase">
                  Ok
                </span>
              )}
            </div>
            <div className="bg-card p-3 relative">
              <div className="flex items-center gap-1.5 mb-1">
                <Building2 className="w-3 h-3" style={{ color: data.debts.length > 0 ? "#ef4444" : "#10b981" }} />
                <span className="text-[8px] uppercase tracking-[0.2em] font-bold" style={{ color: data.debts.length > 0 ? "#ef4444" : "#10b981" }}>
                  Dividas
                </span>
              </div>
              <p className="text-[13px] font-bold font-mono text-foreground">{data.debts.length}</p>
              {data.debts.length > 0 && (() => {
                const totalDebt = data.debts.reduce((sum, d) => sum + d.amount, 0)
                const ratio = getClientFinancialValue(client) > 0 ? Math.round(totalDebt / getClientFinancialValue(client) * 100) : 0
                return ratio > 25 ? (
                  <span className="absolute top-1.5 right-1.5 text-[7px] font-bold font-mono px-1 py-0.5 rounded bg-red-500/12 text-red-400 border border-red-500/15 uppercase">
                    {ratio}%
                  </span>
                ) : null
              })()}
            </div>
          </div>

          {/* Risk summary when debts exist */}
          {data.debts.length > 0 && (() => {
            const totalDebt = data.debts.reduce((sum, d) => sum + d.amount, 0)
            const overdueCount = data.debts.filter(d => d.status === "overdue").length
            const ratio = getClientFinancialValue(client) > 0 ? Math.round(totalDebt / getClientFinancialValue(client) * 100) : 0
            return (
              <div className={`px-3 py-2 rounded-lg border text-[10px] font-mono ${
                ratio > 50 ? "bg-red-50 dark:bg-red-500/[0.03] border-red-200 dark:border-red-500/10 text-red-500"
                : ratio > 25 ? "bg-amber-50 dark:bg-amber-500/[0.03] border-amber-200 dark:border-amber-500/10 text-amber-500"
                : "bg-cyan-50 dark:bg-cyan-500/[0.03] border-cyan-200 dark:border-cyan-500/10 text-cyan-500"
              }`}>
                <span className="font-bold uppercase tracking-wider">Endividamento: {ratio}% {client.person_type === "pj" ? "do faturamento" : "da renda"}</span>
                <span className="text-muted-foreground"> | Total: {formatMoney(totalDebt)}</span>
                {overdueCount > 0 && (
                  <span className="text-red-400 font-bold"> | {overdueCount} em atraso</span>
                )}
              </div>
            )
          })()}

          {/* Debts list */}
          {data.debts.length > 0 && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-500/[0.03] border border-red-200 dark:border-red-500/10">
              <p className="text-[9px] font-bold font-mono uppercase tracking-[0.15em] text-red-400/70 mb-2">
                Dividas Registradas
              </p>
              <div className="space-y-1.5">
                {data.debts.map((debt, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className="flex items-center justify-between py-1.5 border-b border-red-500/[0.06] last:border-0"
                  >
                    <div className="flex items-center gap-2">
                      <Building2 className="w-3 h-3 text-red-400/40" />
                      <span className="text-[11px] font-mono text-secondary-foreground">{debt.bank}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono font-bold text-red-400">{formatMoney(debt.amount)}</span>
                      <span
                        className={`text-[8px] font-bold font-mono uppercase px-1.5 py-0.5 rounded ${
                          debt.status === "active" || debt.status === "ativa"
                            ? "bg-red-500/12 text-red-400"
                            : "bg-game-track text-muted-foreground"
                        }`}
                      >
                        {debt.status}
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Cost */}
          <div className="flex items-center justify-between px-3 py-2 rounded bg-card/60 border border-game-border">
            <span className="text-[9px] font-mono text-muted-foreground uppercase tracking-wider">Custo da Consulta</span>
            <span className="text-[11px] font-mono font-bold text-amber-400">
              {formatMoney(data.consultation_cost)} debitado
            </span>
          </div>

          <ActionButton onClick={onNext} label="> Prosseguir" icon={ArrowRight} />
        </motion.div>
      )}
    </motion.div>
  )
}
