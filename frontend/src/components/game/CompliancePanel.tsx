"use client"

import { useState, useEffect, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Shield, AlertTriangle, FileSearch, ChevronRight,
  CheckCircle2, Clock, Send, Archive, Activity,
  TrendingUp, AlertCircle, Landmark,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import { api } from "@/lib/api"
import type {
  BaselIndicators, BaselStatus,
  SuspiciousActivity, SuspiciousActivityListResponse,
  AuditHistoryResponse, AuditFinding, AuditPenalty,
} from "@/lib/types"

type TabId = "basel" | "pld" | "audits"

const TABS = [
  { id: "basel" as const, label: "Basileia", icon: Shield },
  { id: "pld" as const, label: "PLD/COAF", icon: AlertTriangle },
  { id: "audits" as const, label: "Auditorias", icon: FileSearch },
]

function formatMoney(v: number): string {
  if (v == null) return "R$ 0"
  if (Math.abs(v) >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(2)}M`
  if (Math.abs(v) >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(0)}`
}

// ─── Basel Status Colors ─────────────────────────────────────────
const statusConfig: Record<BaselStatus, { color: string; bg: string; border: string; label: string }> = {
  adequate:     { color: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20", label: "Adequado" },
  warning:      { color: "text-yellow-400",  bg: "bg-yellow-500/10",  border: "border-yellow-500/20",  label: "Atenção" },
  critical:     { color: "text-orange-400",  bg: "bg-orange-500/10",  border: "border-orange-500/20",  label: "Crítico" },
  intervention: { color: "text-red-400",     bg: "bg-red-500/10",     border: "border-red-500/20",     label: "Intervenção" },
}

// ─── Basel Tab ───────────────────────────────────────────────────
function BaselTab() {
  const { session } = useGameStore()
  const [data, setData] = useState<BaselIndicators | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!session) return
    let cancelled = false
    const load = async () => {
      try {
        const result = await api.getBasel(session.id)
        if (!cancelled) setData(result)
      } catch { /* silent */ }
      finally { if (!cancelled) setLoading(false) }
    }
    load()
    return () => { cancelled = true }
  }, [session])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-5 h-5 border-2 border-emerald-500/30 border-t-emerald-400 rounded-full animate-spin" />
      </div>
    )
  }

  if (!data) {
    return <p className="text-xs text-muted-foreground/60 text-center py-8">Dados indisponíveis</p>
  }

  const cfg = statusConfig[data.status]
  const ratioPercent = data.basel_ratio * 100
  const isIntervention = data.status === "intervention"

  return (
    <div className="space-y-4">
      {/* Main Ratio Display */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`relative p-6 rounded-2xl border ${cfg.bg} ${cfg.border} overflow-hidden`}
      >
        {/* Background glow */}
        <div className={`absolute -top-12 -right-12 w-40 h-40 rounded-full blur-3xl opacity-20 ${
          data.status === "adequate" ? "bg-emerald-500" :
          data.status === "warning" ? "bg-yellow-500" :
          data.status === "critical" ? "bg-orange-500" : "bg-red-500"
        }`} />

        <div className="relative flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground mb-1">
              Índice de Basileia
            </p>
            <div className="flex items-baseline gap-2">
              <span className={`text-5xl font-black tabular-nums ${cfg.color} ${isIntervention ? "animate-pulse" : ""}`}>
                {ratioPercent.toFixed(1)}
              </span>
              <span className={`text-lg font-bold ${cfg.color}`}>%</span>
            </div>
          </div>

          <div className={`px-3 py-1.5 rounded-lg ${cfg.bg} border ${cfg.border}`}>
            <span className={`text-[11px] font-black uppercase tracking-wider ${cfg.color}`}>
              {cfg.label}
            </span>
          </div>
        </div>

        {/* Ratio bar */}
        <div className="relative mt-4">
          <div className="h-2 rounded-full bg-game-track overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, (ratioPercent / 20) * 100)}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
              style={{
                background: data.status === "adequate" ? "linear-gradient(90deg, #10b981, #34d399)" :
                  data.status === "warning" ? "linear-gradient(90deg, #eab308, #facc15)" :
                  data.status === "critical" ? "linear-gradient(90deg, #f97316, #fb923c)" :
                  "linear-gradient(90deg, #ef4444, #f87171)",
              }}
            />
          </div>
          {/* Minimum marker */}
          <div
            className="absolute top-0 h-2 border-r-2 border-white/40"
            style={{ left: `${(data.minimum_required * 100 / 20) * 100}%` }}
          />
          <div className="flex justify-between mt-1">
            <span className="text-[9px] text-muted-foreground/50">0%</span>
            <span className="text-[9px] text-muted-foreground/70 font-mono">
              Mín: {(data.minimum_required * 100).toFixed(1)}%
            </span>
            <span className="text-[9px] text-muted-foreground/50">20%</span>
          </div>
        </div>
      </motion.div>

      {/* Capital Grid */}
      <div className="grid grid-cols-2 gap-2">
        <CapitalCard label="Tier 1" value={data.tier1_capital} icon={<Shield className="w-3.5 h-3.5" />} color="sky" />
        <CapitalCard label="Tier 2" value={data.tier2_capital} icon={<Shield className="w-3.5 h-3.5" />} color="violet" />
        <CapitalCard label="Capital Total" value={data.total_capital} icon={<TrendingUp className="w-3.5 h-3.5" />} color="emerald" />
        <CapitalCard label="RWA" value={data.risk_weighted_assets} icon={<Activity className="w-3.5 h-3.5" />} color="amber" />
      </div>

      {/* Minimum Required */}
      <div className="p-3 rounded-xl bg-game-surface border border-game-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Landmark className="w-4 h-4 text-muted-foreground" />
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Mínimo Regulatório</span>
        </div>
        <span className="text-sm font-black tabular-nums text-secondary-foreground">
          {(data.minimum_required * 100).toFixed(1)}%
        </span>
      </div>
    </div>
  )
}

function CapitalCard({ label, value, icon, color }: { label: string; value: number; icon: React.ReactNode; color: string }) {
  const colorClasses: Record<string, string> = {
    sky: "text-sky-400 bg-sky-500/10 border-sky-500/15",
    violet: "text-violet-400 bg-violet-500/10 border-violet-500/15",
    emerald: "text-emerald-400 bg-emerald-500/10 border-emerald-500/15",
    amber: "text-amber-400 bg-amber-500/10 border-amber-500/15",
  }
  const cls = colorClasses[color] || colorClasses.sky
  const [textCls] = cls.split(" ")

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-3 rounded-xl bg-game-surface border border-game-border"
    >
      <div className="flex items-center gap-1.5 mb-1">
        <div className={`w-5 h-5 rounded flex items-center justify-center ${cls}`}>
          {icon}
        </div>
        <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold">{label}</span>
      </div>
      <p className={`text-base font-black tabular-nums ${textCls}`}>{formatMoney(value)}</p>
    </motion.div>
  )
}

// ─── PLD/COAF Tab ────────────────────────────────────────────────
function PLDTab() {
  const { session, addNotification } = useGameStore()
  const [data, setData] = useState<SuspiciousActivityListResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState<number | null>(null)

  const fetchAlerts = useCallback(async () => {
    if (!session) return
    try {
      const res = await api.getPLDAlerts(session.id)
      setData(res)
    } catch { /* silent */ }
    finally { setLoading(false) }
  }, [session])

  useEffect(() => { fetchAlerts() }, [fetchAlerts])

  const handleReport = async (alertId: number) => {
    if (!session) return
    setActing(alertId)
    try {
      const res = await api.reportPLD(session.id, alertId)
      addNotification(
        res.success ? "success" : "warning",
        res.was_real
          ? "Alerta reportado corretamente ao COAF"
          : "Alerta reportado, mas era falso positivo"
      )
      await fetchAlerts()
    } catch (e) {
      addNotification("error", `Erro: ${e instanceof Error ? e.message : "Erro"}`)
    } finally { setActing(null) }
  }

  const handleArchive = async (alertId: number) => {
    if (!session) return
    setActing(alertId)
    try {
      const res = await api.archivePLD(session.id, alertId)
      addNotification(
        res.risk ? "warning" : "info",
        res.risk
          ? "Alerta arquivado, mas havia risco real!"
          : "Alerta arquivado com sucesso"
      )
      await fetchAlerts()
    } catch (e) {
      addNotification("error", `Erro: ${e instanceof Error ? e.message : "Erro"}`)
    } finally { setActing(null) }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-5 h-5 border-2 border-emerald-500/30 border-t-emerald-400 rounded-full animate-spin" />
      </div>
    )
  }

  if (!data) {
    return <p className="text-xs text-muted-foreground/60 text-center py-8">Dados indisponíveis</p>
  }

  const pendingAlerts = data.alerts.filter(a => a.status === "pending")
  const resolvedAlerts = data.alerts.filter(a => a.status !== "pending")

  return (
    <div className="space-y-3">
      {/* Summary Header */}
      <div className="flex items-center gap-3">
        {data.pending_count > 0 && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
            <Clock className="w-3.5 h-3.5 text-yellow-400" />
            <span className="text-[11px] font-bold text-yellow-400">
              {data.pending_count} pendente{data.pending_count > 1 ? "s" : ""}
            </span>
          </div>
        )}
        {data.overdue_count > 0 && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/20">
            <AlertCircle className="w-3.5 h-3.5 text-red-400" />
            <span className="text-[11px] font-bold text-red-400">
              {data.overdue_count} vencido{data.overdue_count > 1 ? "s" : ""}
            </span>
          </div>
        )}
        {data.pending_count === 0 && data.overdue_count === 0 && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-[11px] font-bold text-emerald-400">Tudo em dia</span>
          </div>
        )}
      </div>

      {/* Pending Alerts */}
      {pendingAlerts.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
            Alertas Pendentes
          </p>
          <AnimatePresence mode="popLayout">
            {pendingAlerts.map((alert) => (
              <PLDAlertCard
                key={alert.id}
                alert={alert}
                onReport={handleReport}
                onArchive={handleArchive}
                isActing={acting === alert.id}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Resolved Alerts */}
      {resolvedAlerts.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground/60">
            Histórico
          </p>
          {resolvedAlerts.map((alert) => (
            <PLDAlertCard key={alert.id} alert={alert} resolved />
          ))}
        </div>
      )}

      {data.alerts.length === 0 && (
        <p className="text-xs text-muted-foreground/60 text-center py-8">
          Nenhum alerta de atividade suspeita
        </p>
      )}
    </div>
  )
}

function PLDAlertCard({
  alert, onReport, onArchive, isActing, resolved,
}: {
  alert: SuspiciousActivity
  onReport?: (id: number) => void
  onArchive?: (id: number) => void
  isActing?: boolean
  resolved?: boolean
}) {
  const typeLabels: Record<string, string> = {
    structured_deposits: "Depósitos Estruturados",
    income_mismatch: "Incompatibilidade de Renda",
    rapid_movement: "Movimentação Rápida",
    large_cash: "Operação em Espécie",
    third_party_pattern: "Padrão de Terceiros",
  }

  const statusBadge: Record<string, { color: string; label: string }> = {
    pending:  { color: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20", label: "Pendente" },
    reported: { color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20", label: "Reportado" },
    archived: { color: "text-zinc-400 bg-zinc-500/10 border-zinc-500/20", label: "Arquivado" },
    missed:   { color: "text-red-400 bg-red-500/10 border-red-500/20", label: "Perdido" },
  }

  const badge = statusBadge[alert.status] || statusBadge.pending

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className={`p-3 rounded-xl border transition-all ${
        resolved
          ? "bg-game-surface/50 border-game-border/50 opacity-60"
          : "bg-game-surface border-game-border"
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${badge.color}`}>
              {badge.label}
            </span>
            <span className="text-[9px] text-muted-foreground/50 font-mono">
              #{alert.id}
            </span>
          </div>
          <p className="text-[11px] font-semibold text-secondary-foreground leading-relaxed">
            {alert.description}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-sm font-black tabular-nums text-amber-400">{formatMoney(alert.amount)}</p>
          <p className="text-[9px] text-muted-foreground/60">{typeLabels[alert.type] || alert.type}</p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-[9px] text-muted-foreground font-mono">
          Prazo: dia {alert.deadline_day}
          {alert.penalty_amount ? ` | Multa: ${formatMoney(alert.penalty_amount)}` : ""}
        </span>

        {!resolved && onReport && onArchive && (
          <div className="flex gap-1.5">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              disabled={isActing}
              onClick={() => onReport(alert.id)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 transition-all text-[10px] font-bold disabled:opacity-50"
            >
              <Send className="w-3 h-3" />
              Reportar
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              disabled={isActing}
              onClick={() => onArchive(alert.id)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-500/10 border border-zinc-500/20 text-zinc-400 hover:bg-zinc-500/20 transition-all text-[10px] font-bold disabled:opacity-50"
            >
              <Archive className="w-3 h-3" />
              Arquivar
            </motion.button>
          </div>
        )}
      </div>
    </motion.div>
  )
}

// ─── Audits Tab ──────────────────────────────────────────────────
function AuditsTab() {
  const { session } = useGameStore()
  const [data, setData] = useState<AuditHistoryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState<number | null>(null)

  useEffect(() => {
    if (!session) return
    let cancelled = false
    const load = async () => {
      try {
        const result = await api.getAudits(session.id)
        if (!cancelled) setData(result)
      } catch { /* silent */ }
      finally { if (!cancelled) setLoading(false) }
    }
    load()
    return () => { cancelled = true }
  }, [session])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-5 h-5 border-2 border-emerald-500/30 border-t-emerald-400 rounded-full animate-spin" />
      </div>
    )
  }

  if (!data || data.audits.length === 0) {
    return <p className="text-xs text-muted-foreground/60 text-center py-8">Nenhuma auditoria realizada</p>
  }

  const typeBadge: Record<string, { color: string; label: string }> = {
    internal: { color: "text-sky-400 bg-sky-500/10 border-sky-500/20", label: "Interna" },
    external: { color: "text-violet-400 bg-violet-500/10 border-violet-500/20", label: "Externa" },
    bacen:    { color: "text-amber-400 bg-amber-500/10 border-amber-500/20", label: "BACEN" },
  }

  const resultBadge: Record<string, { color: string; label: string }> = {
    approved:  { color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20", label: "Aprovado" },
    qualified: { color: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20", label: "Ressalvas" },
    failed:    { color: "text-red-400 bg-red-500/10 border-red-500/20", label: "Reprovado" },
  }

  return (
    <div className="space-y-2">
      {data.audits.map((audit) => {
        const isOpen = expanded === audit.id
        const tBadge = typeBadge[audit.type] || typeBadge.internal
        const rBadge = resultBadge[audit.result] || resultBadge.approved

        return (
          <motion.div
            key={audit.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl bg-game-surface border border-game-border overflow-hidden"
          >
            {/* Header */}
            <button
              onClick={() => setExpanded(isOpen ? null : audit.id)}
              className="w-full flex items-center gap-3 p-3 hover:bg-game-surface-hover transition-colors"
            >
              <motion.div animate={{ rotate: isOpen ? 90 : 0 }} transition={{ duration: 0.2 }}>
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
              </motion.div>

              <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${tBadge.color}`}>
                {tBadge.label}
              </span>

              <span className="text-[11px] font-semibold text-secondary-foreground flex-1 text-left">
                Semana {audit.week}
              </span>

              <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${rBadge.color}`}>
                {rBadge.label}
              </span>
            </button>

            {/* Expanded Details */}
            <AnimatePresence>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="px-3 pb-3 space-y-2 border-t border-game-border pt-2">
                    {/* Findings */}
                    {audit.findings.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                          Achados
                        </p>
                        {audit.findings.map((f, idx) => (
                          <FindingItem key={idx} finding={f} />
                        ))}
                      </div>
                    )}

                    {/* Penalties */}
                    {audit.penalties.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-red-400/80">
                          Penalidades
                        </p>
                        {audit.penalties.map((p, idx) => (
                          <PenaltyItem key={idx} penalty={p} />
                        ))}
                      </div>
                    )}

                    {audit.findings.length === 0 && audit.penalties.length === 0 && (
                      <p className="text-[10px] text-muted-foreground/60 text-center py-2">
                        Auditoria sem achados ou penalidades
                      </p>
                    )}

                    {audit.response_deadline && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <Clock className="w-3 h-3 text-yellow-400/70" />
                        <span className="text-[9px] text-yellow-400/70 font-mono">
                          Prazo de resposta: dia {audit.response_deadline}
                        </span>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )
      })}
    </div>
  )
}

function FindingItem({ finding }: { finding: AuditFinding }) {
  const severityConfig: Record<string, { color: string; label: string }> = {
    low:      { color: "text-sky-400 bg-sky-500/10 border-sky-500/20", label: "Baixa" },
    medium:   { color: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20", label: "Média" },
    high:     { color: "text-orange-400 bg-orange-500/10 border-orange-500/20", label: "Alta" },
    critical: { color: "text-red-400 bg-red-500/10 border-red-500/20", label: "Crítica" },
  }
  const sev = severityConfig[finding.severity] || severityConfig.low

  return (
    <div className="p-2 rounded-lg bg-game-overlay/30 border border-game-border/50">
      <div className="flex items-center gap-2 mb-1">
        <span className={`text-[8px] font-bold uppercase tracking-wider px-1 py-0.5 rounded border ${sev.color}`}>
          {sev.label}
        </span>
        <span className="text-[9px] text-muted-foreground/70 capitalize">{finding.area}</span>
      </div>
      <p className="text-[10px] text-secondary-foreground leading-relaxed">{finding.description}</p>
      {finding.recommendation && (
        <p className="text-[9px] text-muted-foreground/60 mt-1 italic">
          Rec: {finding.recommendation}
        </p>
      )}
    </div>
  )
}

function PenaltyItem({ penalty }: { penalty: AuditPenalty }) {
  return (
    <div className="flex items-center justify-between p-2 rounded-lg bg-red-500/5 border border-red-500/10">
      <span className="text-[10px] text-red-300/80 capitalize">{penalty.type}</span>
      <span className="text-[11px] font-black tabular-nums text-red-400">
        -{formatMoney(penalty.amount)}
      </span>
    </div>
  )
}

// ─── Main Panel ──────────────────────────────────────────────────
export function CompliancePanel() {
  const [activeTab, setActiveTab] = useState<TabId>("basel")

  return (
    <div className="space-y-3">
      {/* Tab bar */}
      <div className="flex gap-1 p-1 rounded-xl bg-game-surface border border-game-border">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-all ${
                isActive
                  ? "text-emerald-400"
                  : "text-muted-foreground hover:text-secondary-foreground"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="compliance-tab-bg"
                  className="absolute inset-0 rounded-lg bg-emerald-500/10 border border-emerald-500/20"
                  transition={{ type: "spring", bounce: 0.15, duration: 0.5 }}
                />
              )}
              <Icon className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      {activeTab === "basel" && <BaselTab />}
      {activeTab === "pld" && <PLDTab />}
      {activeTab === "audits" && <AuditsTab />}
    </div>
  )
}

export default CompliancePanel
