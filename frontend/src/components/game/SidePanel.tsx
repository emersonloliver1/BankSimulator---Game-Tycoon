"use client"

import { createPortal } from "react-dom"
import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import {
  X, DollarSign, Users, Package, Zap, Target,
  UserMinus, GraduationCap, CheckCircle2, Circle,
  TrendingUp, Wallet, Settings, Briefcase, FileBarChart,
  UserPlus, Monitor, BarChart3, PieChart, Star,
  Landmark, ShieldCheck, Layers, Megaphone, Trophy,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import type { GameSidePanel } from "@/lib/types"
import { ProductManagement } from "./ProductManagement"
import PolicySettings from "./PolicySettings"
import { PortfolioModal } from "./portfolio/PortfolioModal"
import { FinancialReportPanel } from "./FinancialReportPanel"
import { HireEmployeeModal } from "./HireEmployeeModal"
import MarketPanel from "./MarketPanel"
import ShareholdersPanel from "./ShareholdersPanel"
import PrestigePanel from "./PrestigePanel"
import { TreasuryPanel } from "./TreasuryPanel"
import { ProvisionPanel } from "./ProvisionPanel"
import { CompliancePanel } from "./CompliancePanel"
import { CampaignPanel } from "./CampaignPanel"
import { EmployeeTargetsPanel } from "./EmployeeTargetsPanel"

function formatMoney(v: number): string {
  if (v == null) return "R$ 0"
  if (v >= 1_000_000) return `R$ ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `R$ ${(v / 1_000).toFixed(1)}K`
  return `R$ ${v.toFixed(0)}`
}

type PanelConfig = { icon: typeof DollarSign; label: string; color: string }

const panels: Record<Exclude<GameSidePanel, "policy">, PanelConfig> = {
  finances: { icon: DollarSign, label: "Financas", color: "emerald" },
  team: { icon: Users, label: "Equipe", color: "sky" },
  products: { icon: Package, label: "Produtos", color: "violet" },
  portfolio: { icon: Briefcase, label: "Carteira", color: "cyan" },
  market: { icon: BarChart3, label: "Mercado", color: "orange" },
  shareholders: { icon: PieChart, label: "Acionistas", color: "purple" },
  prestige: { icon: Star, label: "Prestige", color: "amber" },
  events: { icon: Zap, label: "Eventos", color: "amber" },
  goals: { icon: Target, label: "Metas", color: "emerald" },
  reports: { icon: FileBarChart, label: "Relatorios", color: "indigo" },
  treasury: { icon: Landmark, label: "Tesouraria", color: "teal" },
  compliance: { icon: ShieldCheck, label: "Compliance", color: "red" },
  provision: { icon: Layers, label: "Provisao", color: "rose" },
  campaigns: { icon: Megaphone, label: "Campanhas", color: "pink" },
  "employee-targets": { icon: Trophy, label: "Metas Equipe", color: "lime" },
}

function FinancesPanel() {
  const { bank, session } = useGameStore()
  if (!bank) return null

  return (
    <div className="space-y-3">
      <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-transparent border border-emerald-500/10">
        <div className="flex items-center gap-2 mb-2">
          <Wallet className="w-4 h-4 text-emerald-400" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400/80">Capital</span>
        </div>
        <p className="text-2xl font-black text-emerald-300">{formatMoney(bank.capital)}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="p-3 rounded-xl bg-game-surface border border-game-border">
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-1">Valuation</p>
          <p className="text-base font-black text-sky-400">{formatMoney(bank.valuation)}</p>
        </div>
        <div className="p-3 rounded-xl bg-game-surface border border-game-border">
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-1">Reputacao</p>
          <div className="flex items-center gap-2">
            <p className="text-base font-black text-foreground">{bank.reputation}%</p>
            <TrendingUp className={`w-3 h-3 ${bank.reputation > 50 ? "text-emerald-400" : "text-red-400"}`} />
          </div>
        </div>
      </div>

      {session && (
        <div className="p-3 rounded-xl bg-game-surface border border-game-border">
          <p className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold mb-2">Indicadores</p>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Selic</span>
              <span className="font-bold text-secondary-foreground">{session.selic_rate}%</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Inflacao</span>
              <span className="font-bold text-secondary-foreground">{session.inflation}%</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SkillRing({ value, color, size = 28 }: { value: number; color: string; size?: number }) {
  const r = (size - 4) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - value / 100)
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--timer-stroke)" strokeWidth="3" />
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth="3"
        strokeLinecap="round" strokeDasharray={c} strokeDashoffset={offset}
        style={{ transition: "stroke-dashoffset 0.6s ease" }}
      />
    </svg>
  )
}

function TeamPanel() {
  const { employees, trainEmployee, fireEmployee, session } = useGameStore()
  const [hireOpen, setHireOpen] = useState(false)

  return (
    <div className="space-y-2">
      {/* Hire button */}
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => setHireOpen(true)}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-emerald-500/25 bg-emerald-500/[0.04] text-emerald-400 hover:bg-emerald-500/[0.08] hover:border-emerald-500/40 transition-all"
      >
        <UserPlus className="w-3.5 h-3.5" />
        <span className="text-[11px] font-bold uppercase tracking-wider">Contratar</span>
      </motion.button>
      <HireEmployeeModal open={hireOpen} onClose={() => setHireOpen(false)} />

      {employees.map((emp) => (
        <motion.div
          key={emp.id}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-xl bg-game-surface border border-game-border hover:bg-game-surface-hover transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="relative">
              <SkillRing value={emp.skill} color="#0ea5e9" />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-[8px] font-black text-secondary-foreground">{emp.skill}</span>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-foreground truncate">{emp.name}</p>
              <p className="text-[10px] text-muted-foreground capitalize">{emp.role} · {formatMoney(emp.salary)}/mes</p>
            </div>
            {session && (
              <div className="flex gap-1">
                <motion.button
                  whileHover={{ scale: 1.15 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => trainEmployee(session!.id, emp.id)}
                  className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-muted-foreground hover:text-emerald-400 transition-all"
                  title="Treinar"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.15 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => fireEmployee(session!.id, emp.id)}
                  className="p-1.5 rounded-lg hover:bg-red-500/15 text-muted-foreground hover:text-red-400 transition-all"
                  title="Demitir"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            )}
          </div>
          {/* Motivation bar */}
          <div className="mt-2 flex items-center gap-2">
            <span className="text-[8px] uppercase tracking-wider text-muted-foreground w-14">Moral</span>
            <div className="flex-1 h-1 rounded-full bg-game-track overflow-hidden">
              <motion.div
                className="h-full rounded-full"
                animate={{ width: `${emp.motivation}%` }}
                style={{
                  background: emp.motivation > 60 ? "linear-gradient(90deg, #10b981, #34d399)" :
                    emp.motivation > 30 ? "linear-gradient(90deg, #f59e0b, #fbbf24)" :
                    "linear-gradient(90deg, #ef4444, #f87171)",
                }}
              />
            </div>
            <span className="text-[9px] font-bold tabular-nums text-muted-foreground">{emp.motivation}</span>
          </div>
        </motion.div>
      ))}
      {employees.length === 0 && (
        <p className="text-xs text-muted-foreground/60 text-center py-8">Nenhum funcionario</p>
      )}
    </div>
  )
}

function ProductsPanel() {
  const { products, session, refreshProducts } = useGameStore()

  if (session) {
    return <ProductManagement sessionId={session.id} products={products} onProductsChange={refreshProducts} />
  }

  return (
    <div className="space-y-2">
      {products.map((p) => (
        <div key={p.id} className={`flex items-center justify-between p-3 rounded-xl bg-game-surface border border-game-border ${!p.is_active ? "opacity-40" : ""}`}>
          <div>
            <p className="text-sm font-bold text-foreground">{p.name}</p>
            <p className="text-[10px] text-muted-foreground capitalize">{p.product_type.replace(/_/g, " ")}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-black text-emerald-400 tabular-nums">{p.interest_rate}%</p>
            <p className="text-[9px] text-muted-foreground">a.a.</p>
          </div>
        </div>
      ))}
    </div>
  )
}

function EventsPanel() {
  const { events } = useGameStore()
  return (
    <div className="space-y-2">
      {events.length === 0 && (
        <p className="text-xs text-muted-foreground/60 text-center py-8">Nenhum evento ainda</p>
      )}
      {[...events].reverse().map((ev, i) => (
        <motion.div
          key={ev.id}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.05 }}
          className="p-3 rounded-xl bg-game-surface border border-game-border"
        >
          <div className="flex items-center gap-2 mb-1">
            <div className="w-5 h-5 rounded bg-amber-500/15 flex items-center justify-center">
              <Zap className="w-3 h-3 text-amber-400" />
            </div>
            <p className="text-sm font-bold text-foreground">{ev.title}</p>
          </div>
          <p className="text-[11px] text-muted-foreground leading-relaxed">{ev.description}</p>
          <p className="text-[9px] text-muted-foreground/60 mt-1 font-mono">Dia {ev.day}</p>
        </motion.div>
      ))}
    </div>
  )
}

function GoalsPanel() {
  const { goals } = useGameStore()
  return (
    <div className="space-y-2">
      {goals.map((g, i) => {
        const pct = Math.min(100, (g.current_value / g.target_value) * 100)
        return (
          <motion.div
            key={g.id}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`p-3 rounded-xl border transition-all ${
              g.is_completed
                ? "bg-emerald-500/[0.06] border-emerald-500/15"
                : "bg-game-surface border-game-border"
            }`}
          >
            <div className="flex items-center gap-2 mb-2">
              {g.is_completed ? (
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }}>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                </motion.div>
              ) : (
                <Circle className="w-4 h-4 text-muted-foreground/60" />
              )}
              <p className={`text-sm font-semibold flex-1 ${g.is_completed ? "text-emerald-300" : "text-secondary-foreground"}`}>
                {g.description}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-2 rounded-full bg-game-track overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  style={{
                    background: g.is_completed
                      ? "linear-gradient(90deg, #10b981, #34d399)"
                      : `linear-gradient(90deg, #0ea5e9, #38bdf8)`,
                  }}
                />
              </div>
              <span className="text-[10px] font-mono font-bold tabular-nums text-muted-foreground min-w-[3rem] text-right">
                {Math.round(g.current_value)}/{g.target_value}
              </span>
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}

function PolicyPanel() {
  const { session } = useGameStore()
  if (!session) return null
  return <PolicySettings sessionId={session.id} />
}

function PortfolioPanel() {
  const { session } = useGameStore()
  if (!session) return null
  return <PortfolioModal sessionId={session.id} />
}

function ReportsPanel() {
  return <FinancialReportPanel />
}

const panelComponents: Record<GameSidePanel, () => React.ReactNode> = {
  finances: FinancesPanel,
  team: TeamPanel,
  products: ProductsPanel,
  events: EventsPanel,
  goals: GoalsPanel,
  policy: PolicyPanel,
  portfolio: PortfolioPanel,
  reports: ReportsPanel,
  market: MarketPanel,
  shareholders: ShareholdersPanel,
  prestige: PrestigePanel,
  treasury: TreasuryPanel,
  compliance: CompliancePanel,
  provision: ProvisionPanel,
  campaigns: CampaignPanel,
  "employee-targets": EmployeeTargetsPanel,
}

export function SidePanel() {
  const { sidePanel, togglePanel, openBankingTerminal } = useGameStore()

  const visiblePanels: Record<GameSidePanel, PanelConfig> = {
    ...panels,
    policy: { icon: Settings, label: "Politicas", color: "cyan" },
  }

  const activeConfig = sidePanel ? visiblePanels[sidePanel] : null
  const ActiveIcon = activeConfig?.icon

  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])

  return (
    <>
      {/* Tab rail */}
      <div className="flex flex-col gap-1.5 p-2 border-l border-game-border bg-game-overlay/30">
        {/* Banking Terminal button */}
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => openBankingTerminal()}
          className="relative flex items-center justify-center w-10 h-10 rounded-xl transition-all group text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 shadow-lg shadow-emerald-900/10"
          title="Computador"
        >
          <Monitor className="w-4 h-4" />
          <div className="absolute right-full mr-2 px-2 py-1 rounded-lg bg-card border border-border text-[10px] font-bold text-secondary-foreground opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap">
            Computador
          </div>
        </motion.button>

        <div className="w-6 mx-auto border-t border-game-border/50" />

        {Object.entries(visiblePanels).map(([key, { icon: Icon, label }]) => (
          <motion.button
            key={key}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => togglePanel(key as GameSidePanel)}
            className={`relative flex items-center justify-center w-10 h-10 rounded-xl transition-all group ${
              sidePanel === key
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 shadow-lg shadow-emerald-900/10"
                : "text-muted-foreground hover:text-secondary-foreground hover:bg-game-surface-hover border border-transparent"
            }`}
            title={label}
          >
            <Icon className="w-4 h-4" />

            {/* Tooltip */}
            <div className="absolute right-full mr-2 px-2 py-1 rounded-lg bg-card border border-border text-[10px] font-bold text-secondary-foreground opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap">
              {label}
            </div>
          </motion.button>
        ))}
      </div>

      {/* Modal via Portal — escapes parent overflow/transform/contain */}
      {mounted && sidePanel && activeConfig && ActiveIcon && createPortal(
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(0,0,0,0.25)",
          }}
          onClick={() => togglePanel(sidePanel)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(900px, 95vw)",
              maxHeight: "85vh",
              display: "flex",
              flexDirection: "column",
              borderRadius: "16px",
              border: "1px solid var(--border)",
              background: "var(--card)",
              boxShadow: "0 25px 60px rgba(0,0,0,0.3), 0 4px 16px rgba(0,0,0,0.15)",
              overflow: "hidden",
            }}
          >
            {/* Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "14px 20px",
                borderBottom: "1px solid var(--border)",
                flexShrink: 0,
              }}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/15 flex items-center justify-center">
                  <ActiveIcon className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <span className="text-xs font-black uppercase tracking-[0.15em] text-muted-foreground">
                  {activeConfig.label}
                </span>
              </div>
              <button
                onClick={() => togglePanel(sidePanel)}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content */}
            <div style={{ flex: 1, overflowY: "auto", padding: "16px" }}>
              {(() => {
                const Panel = panelComponents[sidePanel]
                return Panel ? <Panel /> : null
              })()}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
