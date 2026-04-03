"use client"

import { useEffect, useState } from "react"
import type { ReactNode, RefObject } from "react"
import { motion } from "framer-motion"
import {
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  DollarSign,
  Fingerprint,
  HandCoins,
  Loader2,
  MapPin,
  Terminal,
  UserPlus,
  X,
} from "lucide-react"
import type { Client } from "@/lib/types"
import { formatDocument, getClientDocument, getClientDocumentLabel } from "@/lib/utils"
import { formatMoney, getAvatarGradient, getFinancialContext, getInitials, getRiskConfig } from "./helpers"
import type { ProposalMode } from "./types"

export function ScanlineOverlay() {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-[5] opacity-[0.04]"
      style={{
        background:
          "repeating-linear-gradient(0deg, rgba(0,0,0,0.4) 0px, rgba(0,0,0,0.4) 1px, transparent 1px, transparent 3px)",
      }}
    />
  )
}

export function ScreenVignette({ light = false }: { light?: boolean }) {
  return (
    <motion.div
      className="pointer-events-none absolute inset-0 z-[4]"
      animate={{ opacity: light ? [0.3, 0.28, 0.3] : [1, 0.97, 1] }}
      transition={{ repeat: Infinity, duration: 6, ease: "linear" }}
      style={{
        background: light
          ? "radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.06) 100%)"
          : "radial-gradient(ellipse at center, transparent 35%, rgba(2,6,23,0.65) 100%)",
      }}
    />
  )
}

export function TerminalLines({ lines, onDone }: { lines: string[]; onDone?: () => void }) {
  const [visible, setVisible] = useState(0)

  useEffect(() => {
    if (visible < lines.length) {
      const timer = setTimeout(() => setVisible((value) => value + 1), 450)
      return () => clearTimeout(timer)
    }
    if (onDone) {
      const timer = setTimeout(onDone, 300)
      return () => clearTimeout(timer)
    }
  }, [visible, lines, onDone])

  return (
    <div className="space-y-2 font-mono text-[11px]">
      {lines.slice(0, visible).map((line, index) => (
        <motion.div key={`${line}-${index}`} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-2">
          <ChevronRight className="h-3 w-3 shrink-0 text-emerald-500/50" />
          <span className="text-emerald-300/70">{line}</span>
          {index === visible - 1 && index < lines.length - 1 && <Loader2 className="h-3 w-3 animate-spin text-emerald-400/60" />}
        </motion.div>
      ))}
    </div>
  )
}

export function SectionHeader({ label, color = "emerald" }: { label: string; color?: string }) {
  const colorMap: Record<string, string> = {
    emerald: "#10b981",
    cyan: "#06b6d4",
    amber: "#f59e0b",
    red: "#ef4444",
    slate: "#94a3b8",
  }
  const tone = colorMap[color] || colorMap.emerald
  return (
    <div className="mb-2 flex items-center gap-2">
      <div className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tone, boxShadow: `0 0 8px ${tone}66` }} />
      <span className="text-[10px] font-mono font-bold uppercase tracking-[0.16em]" style={{ color: tone }}>
        {label}
      </span>
      <div className="h-px flex-1" style={{ backgroundColor: `${tone}30` }} />
    </div>
  )
}

export function ActionButton({
  onClick,
  label,
  icon: Icon = ArrowRight,
  variant = "primary",
  disabled = false,
  loading = false,
}: {
  onClick: () => void
  label: string
  icon?: typeof ArrowRight
  variant?: "primary" | "warning" | "danger" | "ghost"
  disabled?: boolean
  loading?: boolean
}) {
  const styles = {
    primary: "border-emerald-500/30 bg-emerald-500/12 text-emerald-400 hover:bg-emerald-500/18",
    warning: "border-amber-500/30 bg-amber-500/12 text-amber-400 hover:bg-amber-500/18",
    danger: "border-red-500/30 bg-red-500/12 text-red-400 hover:bg-red-500/18",
    ghost: "border-border bg-muted/50 text-foreground hover:bg-muted",
  }

  return (
    <motion.button
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      onClick={onClick}
      disabled={disabled || loading}
      data-kbd-role={variant === "primary" || variant === "warning" ? "primary" : undefined}
      className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-[11px] font-mono font-bold uppercase tracking-[0.14em] transition-all disabled:pointer-events-none disabled:opacity-40 ${styles[variant]}`}
    >
      <span className="flex items-center gap-2">
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />}
        {label}
      </span>
      {!loading && <ChevronRight className="h-3.5 w-3.5 opacity-40" />}
    </motion.button>
  )
}

function LoanClientBanner({ client }: { client: Client }) {
  const risk = getRiskConfig(client.risk_profile)
  const { base } = getFinancialContext(client)
  const initials = getInitials(client.name)
  const [c1, c2] = getAvatarGradient(client.name)

  return (
    <div className="border-b border-emerald-500/[0.08] bg-[linear-gradient(180deg,rgba(16,185,129,0.08),rgba(15,23,42,0))] px-5 py-4">
      <div className="flex items-center gap-4">
        <div className="relative h-[68px] w-[68px] shrink-0 rounded-full border border-white/10 p-1" style={{ boxShadow: `0 0 18px ${risk.color}30` }}>
          <div className="flex h-full w-full items-center justify-center rounded-full font-mono text-lg font-black text-white" style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}>
            {initials}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="truncate font-mono text-[17px] font-black text-foreground">{client.name}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-mono text-muted-foreground">
                <span className="flex items-center gap-1">
                  <Fingerprint className="h-3 w-3" />
                  {getClientDocument(client) ? formatDocument(getClientDocument(client)) : `Sem ${getClientDocumentLabel(client)}`}
                </span>
                <span className="text-muted-foreground/40">|</span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {client.address || "Endereco nao informado"}
                </span>
              </div>
            </div>
            <div className="hidden rounded-xl border border-cyan-500/20 bg-cyan-500/[0.06] px-3 py-2 font-mono text-[10px] text-cyan-300 lg:block">
              <p className="uppercase tracking-[0.18em] text-cyan-400/80">Base Financeira</p>
              <p className="mt-1 text-sm font-black text-white">{formatMoney(base)}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[9px] font-mono font-bold uppercase tracking-[0.14em] text-emerald-300">
              <DollarSign className="mr-1 inline h-3 w-3" />
              Base ativa
            </span>
            <span className="rounded-full border px-2.5 py-1 text-[9px] font-mono font-bold uppercase tracking-[0.14em]" style={{ borderColor: `${risk.color}40`, color: risk.color, backgroundColor: `${risk.color}14` }}>
              Risco {risk.label}
            </span>
            {client.is_bank_client ? (
              <span className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-1 text-[9px] font-mono font-bold uppercase tracking-[0.14em] text-cyan-300">
                <BadgeCheck className="mr-1 inline h-3 w-3" />
                Relacionamento ativo
              </span>
            ) : (
              <span className="rounded-full border border-violet-500/20 bg-violet-500/10 px-2.5 py-1 text-[9px] font-mono font-bold uppercase tracking-[0.14em] text-violet-300">
                <UserPlus className="mr-1 inline h-3 w-3" />
                Novo cliente
              </span>
            )}
            <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-[9px] font-mono font-bold uppercase tracking-[0.14em] text-amber-300">
              <HandCoins className="mr-1 inline h-3 w-3" />
              Mesa de credito
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

const MODE_TABS: { key: ProposalMode; label: string }[] = [
  { key: "auto", label: "Auto" },
  { key: "manual", label: "Manual" },
  { key: "packages", label: "Pacotes" },
]

function ModeTabNav({ mode, onModeChange }: { mode: ProposalMode; onModeChange: (value: ProposalMode) => void }) {
  return (
    <div className="flex border-b border-emerald-500/[0.08] bg-slate-950/40">
      {MODE_TABS.map((tab) => (
        <button
          key={tab.key}
          onClick={() => onModeChange(tab.key)}
          className={`relative flex-1 px-3 py-2.5 text-[10px] font-mono font-bold uppercase tracking-[0.14em] transition-all ${
            mode === tab.key ? "bg-emerald-500/[0.08] text-emerald-300" : "text-muted-foreground hover:bg-white/[0.03] hover:text-foreground"
          }`}
        >
          {tab.label}
          {mode === tab.key && <motion.div layoutId="loan-proposal-mode" className="absolute inset-x-0 bottom-0 h-[2px] bg-emerald-400" />}
        </button>
      ))}
    </div>
  )
}

export function LoanProposalShell({
  client,
  sessionId,
  phaseLabel,
  scopeRef,
  mode,
  showModes,
  onModeChange,
  onClose,
  children,
}: {
  client: Client
  sessionId: number
  phaseLabel: string
  scopeRef: RefObject<HTMLDivElement | null>
  mode: ProposalMode
  showModes: boolean
  onModeChange: (value: ProposalMode) => void
  onClose: () => void
  children: ReactNode
}) {
  return (
    <motion.div
      initial={{ scaleY: 0.005, opacity: 0.8 }}
      animate={{ scaleY: 1, opacity: 1 }}
      transition={{ scaleY: { duration: 0.35, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 0.1 } }}
      className="dark relative w-full max-w-3xl"
      style={{ transformOrigin: "center center" }}
    >
      <div className="rounded-3xl border border-border/40 bg-card p-2.5" style={{ boxShadow: "0 25px 80px rgba(2,6,23,0.65), 0 0 40px rgba(16,185,129,0.05)" }}>
        <div ref={scopeRef} className="relative flex max-h-[88vh] min-h-[88vh] flex-col overflow-hidden rounded-[1.2rem] bg-card">
          <ScanlineOverlay />
          <ScreenVignette />

          <div className="relative z-10 flex items-center justify-between border-b border-emerald-500/[0.08] bg-card px-4 py-2.5">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <button onClick={onClose} data-kbd-ignore="true" className="h-3 w-3 rounded-full bg-red-500/70 transition-colors hover:bg-red-500" />
                <div className="h-3 w-3 rounded-full bg-amber-500/50" />
                <div className="h-3 w-3 rounded-full bg-emerald-500/50" />
              </div>
              <div className="flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-emerald-500/60" />
                <span className="text-[11px] font-mono font-bold uppercase tracking-[0.1em] text-emerald-400/80">
                  BankSim Terminal — Proposta de Emprestimo
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-[9px] font-mono uppercase tracking-[0.16em] text-muted-foreground/70 md:inline">
                Mesa operacional {phaseLabel}
              </span>
              <span className="text-[9px] font-mono text-muted-foreground/60">SID:{sessionId} PID:{client.id}</span>
              <button onClick={onClose} data-kbd-ignore="true" className="rounded p-1 text-muted-foreground transition-all hover:bg-white/[0.04] hover:text-foreground">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="relative z-10">
            <LoanClientBanner client={client} />
          </div>

          {showModes && (
            <div className="relative z-10">
              <ModeTabNav mode={mode} onModeChange={onModeChange} />
            </div>
          )}

          <div className="relative z-10 flex-1 overflow-y-auto p-5 scrollbar-thin">
            {children}
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-emerald-500/[0.05] bg-card px-4 py-1.5">
            <span className="text-[8px] font-mono tracking-wider text-muted-foreground/60">SESSION:{sessionId} | CLIENT:{client.id} | LOAN_DESK</span>
            <span className="text-[8px] font-mono tracking-wider text-muted-foreground/60">
              PHASE:{phaseLabel.toUpperCase()} {showModes ? `| MODE:${mode.toUpperCase()}` : ""}
            </span>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
