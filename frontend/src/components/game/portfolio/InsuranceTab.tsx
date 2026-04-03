"use client"

import { useState, useEffect, useMemo } from "react"
import { motion } from "framer-motion"
import { Shield, ShieldCheck, ShieldOff, DollarSign, AlertTriangle, Loader2 } from "lucide-react"
import { api } from "@/lib/api"

function formatMoney(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

interface InsurancePolicy {
  id: number
  client_id: number
  client_name: string
  product_name: string
  monthly_premium: number
  coverage_type: string
  status: string
  started_day: number
  last_charged_day: number
  missed_payments: number
}

const STATUS_CONFIG: Record<string, { label: string; color: string; Icon: typeof Shield }> = {
  active: { label: "Ativa", color: "text-emerald-400", Icon: ShieldCheck },
  suspended: { label: "Suspensa", color: "text-amber-400", Icon: AlertTriangle },
  cancelled: { label: "Cancelada", color: "text-red-400", Icon: ShieldOff },
}

const COVERAGE_LABELS: Record<string, string> = {
  basic: "Basico",
  premium: "Premium",
  family: "Familiar",
}

interface InsuranceTabProps {
  sessionId: number
}

export function InsuranceTab({ sessionId }: InsuranceTabProps) {
  const [policies, setPolicies] = useState<InsurancePolicy[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getInsurancePolicies(sessionId)
      .then((data) => setPolicies(data as unknown as InsurancePolicy[]))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [sessionId])

  const stats = useMemo(() => {
    const active = policies.filter((p) => p.status === "active")
    const monthlyRevenue = active.reduce((s, p) => s + p.monthly_premium, 0)
    return {
      total: policies.length,
      active: active.length,
      suspended: policies.filter((p) => p.status === "suspended").length,
      cancelled: policies.filter((p) => p.status === "cancelled").length,
      monthlyRevenue,
    }
  }, [policies])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
        <span className="ml-2 text-xs text-muted-foreground font-mono">Carregando seguros...</span>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-2">
        {([
          { label: "Total", value: String(stats.total), Icon: Shield, color: "text-cyan-400" },
          { label: "Ativas", value: String(stats.active), Icon: ShieldCheck, color: "text-emerald-400" },
          { label: "Suspensas", value: String(stats.suspended), Icon: AlertTriangle, color: "text-amber-400" },
          { label: "Receita/Ciclo", value: formatMoney(stats.monthlyRevenue), Icon: DollarSign, color: "text-emerald-400" },
        ] as const).map(({ label, value, Icon, color }, i) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
            className="p-2.5 rounded-xl bg-game-surface border border-game-border"
          >
            <div className="flex items-center gap-1 mb-0.5">
              <Icon className={`w-3 h-3 ${color}`} />
              <span className="text-[8px] uppercase tracking-wider text-muted-foreground font-bold">{label}</span>
            </div>
            <p className={`text-[12px] font-black font-mono tabular-nums ${color}`}>{value}</p>
          </motion.div>
        ))}
      </div>

      {/* List */}
      <div className="space-y-2 overflow-y-auto max-h-[calc(100vh-24rem)]">
        {policies.length === 0 ? (
          <p className="text-center text-[11px] text-muted-foreground/60 py-8">Nenhuma apolice encontrada</p>
        ) : (
          policies.map((policy, i) => {
            const config = STATUS_CONFIG[policy.status] || STATUS_CONFIG.active
            const StatusIcon = config.Icon
            return (
              <motion.div
                key={policy.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03, duration: 0.25 }}
                className="p-3 rounded-xl bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-cyan-500/10 border border-cyan-500/15 flex items-center justify-center">
                      <StatusIcon className={`w-3 h-3 ${config.color}`} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-foreground">{policy.client_name}</p>
                      <p className="text-[9px] text-muted-foreground">
                        {COVERAGE_LABELS[policy.coverage_type] || policy.coverage_type} · Dia {policy.started_day}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-black tabular-nums text-emerald-400">
                      {formatMoney(policy.monthly_premium)}<span className="text-[8px] text-muted-foreground">/ciclo</span>
                    </p>
                    <p className={`text-[8px] font-bold ${config.color}`}>{config.label}</p>
                  </div>
                </div>
                {policy.missed_payments > 0 && (
                  <div className="mt-1.5 flex items-center gap-1 text-[9px] text-amber-400">
                    <AlertTriangle className="w-2.5 h-2.5" />
                    <span>{policy.missed_payments} pagamento(s) perdido(s)</span>
                  </div>
                )}
              </motion.div>
            )
          })
        )}
      </div>
    </div>
  )
}
