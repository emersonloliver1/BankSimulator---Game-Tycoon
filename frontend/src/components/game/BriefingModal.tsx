"use client"

import { useState, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Sun,
  Banknote,
  CreditCard,
  RotateCcw,
  ShoppingBag,
  Shield,
  TrendingUp,
  Users,
  AlertTriangle,
  Layers,
  DollarSign,
  Loader2,
} from "lucide-react"
import { api } from "@/lib/api"
import { useGameStore } from "@/lib/store"
import type { BriefingPriority, YesterdaySummary, DailyBriefing } from "@/lib/types"

function fmt(v: number) {
  if (v >= 1e6) return "R$ " + (v / 1e6).toFixed(1) + "M"
  if (v >= 1e3) return "R$ " + (v / 1e3).toFixed(1) + "K"
  return "R$ " + v.toFixed(0)
}

interface BriefingModalProps {
  open: boolean
  onClose: () => void
  day: number
}

interface PriorityConfig {
  key: BriefingPriority
  label: string
  icon: typeof Banknote
  color: string
  borderColor: string
  bgColor: string
  textColor: string
}

const priorities: PriorityConfig[] = [
  {
    key: "captacao",
    label: "Captacao",
    icon: Banknote,
    color: "blue",
    borderColor: "border-blue-500",
    bgColor: "bg-blue-500/15",
    textColor: "text-blue-400",
  },
  {
    key: "credito",
    label: "Credito",
    icon: CreditCard,
    color: "green",
    borderColor: "border-emerald-500",
    bgColor: "bg-emerald-500/15",
    textColor: "text-emerald-400",
  },
  {
    key: "recuperacao",
    label: "Recuperacao",
    icon: RotateCcw,
    color: "orange",
    borderColor: "border-orange-500",
    bgColor: "bg-orange-500/15",
    textColor: "text-orange-400",
  },
  {
    key: "vendas",
    label: "Vendas",
    icon: ShoppingBag,
    color: "purple",
    borderColor: "border-purple-500",
    bgColor: "bg-purple-500/15",
    textColor: "text-purple-400",
  },
  {
    key: "compliance",
    label: "Compliance",
    icon: Shield,
    color: "red",
    borderColor: "border-red-500",
    bgColor: "bg-red-500/15",
    textColor: "text-red-400",
  },
]

interface MetricCardProps {
  icon: typeof DollarSign
  label: string
  value: string
  color: string
}

function MetricCard({ icon: Icon, label, value, color }: MetricCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-3 rounded-xl bg-game-surface border border-game-border"
    >
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-3.5 h-3.5 ${color}`} />
        <span className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold">
          {label}
        </span>
      </div>
      <p className={`text-sm font-black tabular-nums ${color}`}>{value}</p>
    </motion.div>
  )
}

export function BriefingModal({ open, onClose, day }: BriefingModalProps) {
  const session = useGameStore((s) => s.session)
  const [selected, setSelected] = useState<BriefingPriority[]>([])
  const [loading, setLoading] = useState(false)
  const [briefing, setBriefing] = useState<DailyBriefing | null>(null)
  const [error, setError] = useState<string | null>(null)

  const summary: YesterdaySummary | null = briefing?.yesterday_summary ?? null

  const togglePriority = useCallback((p: BriefingPriority) => {
    setSelected((prev) => {
      if (prev.includes(p)) return prev.filter((x) => x !== p)
      if (prev.length >= 2) return prev
      return [...prev, p]
    })
  }, [])

  const handleStart = useCallback(async () => {
    if (!session || selected.length === 0) return
    setLoading(true)
    setError(null)
    try {
      const result = await api.createBriefing(session.id, selected)
      setBriefing(result)
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao iniciar briefing")
    } finally {
      setLoading(false)
    }
  }, [session, selected, onClose])

  // Load briefing data on open for summary display
  const handleLoadBriefing = useCallback(async () => {
    if (!session || day <= 1) return
    try {
      const result = await api.getBriefing(session.id, day)
      setBriefing(result)
    } catch {
      // No previous briefing, that's fine
    }
  }, [session, day])

  // Load when opening
  useState(() => {
    if (open) handleLoadBriefing()
  })

  if (!open) return null

  const isFirstDay = day === 1

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[9999] flex items-center justify-center"
          style={{ background: "rgba(0,0,0,0.5)" }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="w-full max-w-lg mx-4 rounded-2xl border border-game-border bg-card shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="p-5 border-b border-game-border bg-gradient-to-r from-amber-500/10 to-transparent">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/20 flex items-center justify-center">
                  <Sun className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-foreground">
                    Reuniao Matinal
                  </h2>
                  <p className="text-xs text-muted-foreground font-medium">
                    Dia {day}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
              {/* Section 1: Yesterday Summary */}
              <div>
                <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-3">
                  Resumo de Ontem
                </h3>

                {isFirstDay ? (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="p-4 rounded-xl bg-emerald-500/[0.06] border border-emerald-500/15 text-center"
                  >
                    <TrendingUp className="w-6 h-6 text-emerald-400 mx-auto mb-2" />
                    <p className="text-sm font-bold text-emerald-300">
                      Primeiro dia — bom trabalho!
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Defina as prioridades do dia e comece a operar.
                    </p>
                  </motion.div>
                ) : summary ? (
                  <div className="grid grid-cols-3 gap-2">
                    <MetricCard
                      icon={DollarSign}
                      label="Receita"
                      value={fmt(summary.receita_total)}
                      color="text-emerald-400"
                    />
                    <MetricCard
                      icon={TrendingUp}
                      label="Lucro"
                      value={fmt(summary.lucro_liquido)}
                      color={summary.lucro_liquido >= 0 ? "text-emerald-400" : "text-red-400"}
                    />
                    <MetricCard
                      icon={CreditCard}
                      label="Emprestimos"
                      value={String(summary.emprestimos_ativos)}
                      color="text-sky-400"
                    />
                    <MetricCard
                      icon={AlertTriangle}
                      label="Inadimplencia"
                      value={`${(summary.inadimplencia * 100).toFixed(1)}%`}
                      color={summary.inadimplencia > 0.05 ? "text-red-400" : "text-amber-400"}
                    />
                    <MetricCard
                      icon={Layers}
                      label="Provisao"
                      value={fmt(summary.provisao)}
                      color="text-rose-400"
                    />
                    <MetricCard
                      icon={Users}
                      label="Clientes"
                      value={String(summary.clientes_atendidos)}
                      color="text-violet-400"
                    />
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-game-surface border border-game-border text-center">
                    <p className="text-xs text-muted-foreground">
                      Dados de ontem nao disponiveis.
                    </p>
                  </div>
                )}

                {summary?.message && (
                  <p className="text-xs text-muted-foreground mt-2 italic">
                    {summary.message}
                  </p>
                )}
              </div>

              {/* Section 2: Priority Selection */}
              <div>
                <h3 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">
                  Prioridades do Dia
                </h3>
                <p className="text-[11px] text-muted-foreground/70 mb-3">
                  Selecione ate 2 prioridades para focar hoje.
                </p>

                <div className="grid grid-cols-5 gap-2">
                  {priorities.map((p) => {
                    const isSelected = selected.includes(p.key)
                    const Icon = p.icon
                    return (
                      <motion.button
                        key={p.key}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => togglePriority(p.key)}
                        className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all ${
                          isSelected
                            ? `${p.borderColor} ${p.bgColor}`
                            : "border-game-border bg-game-surface hover:bg-game-surface-hover"
                        }`}
                      >
                        <Icon
                          className={`w-5 h-5 ${
                            isSelected ? p.textColor : "text-muted-foreground"
                          }`}
                        />
                        <span
                          className={`text-[9px] font-bold uppercase tracking-wider ${
                            isSelected ? p.textColor : "text-muted-foreground"
                          }`}
                        >
                          {p.label}
                        </span>
                      </motion.button>
                    )
                  })}
                </div>

                {selected.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-2 flex items-center gap-1.5"
                  >
                    <span className="text-[10px] text-muted-foreground">Selecionadas:</span>
                    {selected.map((key) => {
                      const p = priorities.find((x) => x.key === key)!
                      return (
                        <span
                          key={key}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${p.bgColor} ${p.textColor}`}
                        >
                          {p.label}
                        </span>
                      )
                    })}
                  </motion.div>
                )}
              </div>

              {/* Error message */}
              {error && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-xs text-red-400 text-center"
                >
                  {error}
                </motion.p>
              )}

              {/* Section 3: Start Button */}
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                onClick={handleStart}
                disabled={loading || selected.length === 0}
                className={`w-full py-3.5 rounded-xl font-bold text-sm uppercase tracking-wider transition-all ${
                  selected.length > 0 && !loading
                    ? "bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg shadow-emerald-900/20 hover:shadow-emerald-900/30"
                    : "bg-game-surface text-muted-foreground border border-game-border cursor-not-allowed"
                }`}
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Iniciando...
                  </span>
                ) : (
                  "Iniciar o Dia"
                )}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
