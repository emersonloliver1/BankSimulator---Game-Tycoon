"use client"

import { useState, useEffect, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Terminal, X, ChevronRight, Loader2,
  CheckCircle2, XCircle, AlertTriangle, ArrowRight,
  DollarSign, Fingerprint, MapPin, BadgeCheck,
  UserPlus, Heart, Activity, TrendingUp,
} from "lucide-react"
import type { Client, DemandType } from "@/lib/types"
import { DEMAND_LABELS } from "@/lib/types"
import { useKeyboardScope } from "@/hooks/useKeyboardScope"
import { formatDocument, getClientDocument, getClientDocumentLabel } from "@/lib/utils"

// ═══════════════════════════════════════════════════════════════════
// Helpers (exported for reuse)
// ═══════════════════════════════════════════════════════════════════

export function formatCPF(cpf: string): string {
  return formatDocument(cpf)
}

export function formatMoney(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

export function getScoreColor(score: number, max: number): string {
  const pct = score / max
  if (pct >= 0.7) return "#10b981"
  if (pct >= 0.4) return "#f59e0b"
  return "#ef4444"
}

export function getGradeLetter(score: number): string {
  if (score >= 800) return "A"
  if (score >= 600) return "B"
  if (score >= 400) return "C"
  if (score >= 200) return "D"
  return "E"
}

export function getInitials(name: string): string {
  return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
}

export function getAvatarGradient(name: string): [string, string] {
  const pairs: [string, string][] = [
    ["#10b981", "#059669"],
    ["#0ea5e9", "#0284c7"],
    ["#8b5cf6", "#7c3aed"],
    ["#f59e0b", "#d97706"],
    ["#ec4899", "#db2777"],
    ["#06b6d4", "#0891b2"],
    ["#f97316", "#ea580c"],
  ]
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return pairs[Math.abs(hash) % pairs.length]
}

export function getRiskConfig(risk: string) {
  if (risk === "low") return { label: "Baixo", color: "#10b981" }
  if (risk === "medium") return { label: "Medio", color: "#f59e0b" }
  return { label: "Alto", color: "#ef4444" }
}

// ═══════════════════════════════════════════════════════════════════
// CRT Effects
// ═══════════════════════════════════════════════════════════════════

export function ScanlineOverlay() {
  return (
    <div
      className="absolute inset-0 pointer-events-none z-[5] opacity-[0.04]"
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
      className="absolute inset-0 pointer-events-none z-[4]"
      animate={{ opacity: light ? [0.3, 0.28, 0.3] : [1, 0.97, 1, 0.99, 1] }}
      transition={{ repeat: Infinity, duration: 6, ease: "linear" }}
      style={{
        background: light
          ? "radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.06) 100%)"
          : "radial-gradient(ellipse at center, transparent 40%, rgba(0,0,0,0.5) 100%)",
      }}
    />
  )
}

export function TerminalLines({ lines }: { lines: string[] }) {
  const [visible, setVisible] = useState(0)

  useEffect(() => {
    if (visible < lines.length) {
      const t = setTimeout(() => setVisible((v) => v + 1), 500)
      return () => clearTimeout(t)
    }
  }, [visible, lines.length])

  return (
    <div className="font-mono text-[11px] space-y-2">
      {lines.slice(0, visible).map((line, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex items-center gap-2"
        >
          <ChevronRight className="w-3 h-3 text-emerald-500/50 shrink-0" />
          <span className="text-emerald-300/70">{line}</span>
          {i === visible - 1 && i < lines.length - 1 && (
            <Loader2 className="w-3 h-3 text-emerald-400/60 animate-spin" />
          )}
        </motion.div>
      ))}
      {visible < lines.length && (
        <div className="flex items-center gap-2">
          <ChevronRight className="w-3 h-3 text-emerald-500/50" />
          <motion.span
            className="inline-block w-2 h-3.5 bg-emerald-400/70"
            animate={{ opacity: [1, 0, 1] }}
            transition={{ repeat: Infinity, duration: 0.6 }}
          />
        </div>
      )}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// Avatar
// ═══════════════════════════════════════════════════════════════════

export function ClientAvatar({
  name,
  riskProfile,
  size = 68,
}: {
  name: string
  riskProfile: string
  size?: number
}) {
  const [c1, c2] = getAvatarGradient(name)
  const risk = getRiskConfig(riskProfile)
  const initials = getInitials(name)

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <motion.div
        className="absolute inset-0 rounded-full"
        style={{
          border: `2px solid ${risk.color}50`,
          boxShadow: `0 0 12px ${risk.color}25`,
        }}
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ repeat: Infinity, duration: 3 }}
      />
      <div
        className="absolute inset-[3px] rounded-full flex items-center justify-center"
        style={{
          background: `linear-gradient(135deg, ${c1}, ${c2})`,
          boxShadow: `0 4px 20px ${c1}50`,
        }}
      >
        <span className="font-mono font-black text-white drop-shadow-sm" style={{ fontSize: size * 0.28 }}>
          {initials}
        </span>
      </div>
      <div
        className="absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-[#080c08]"
        style={{ backgroundColor: risk.color, boxShadow: `0 0 8px ${risk.color}80` }}
      />
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// Micro-components
// ═══════════════════════════════════════════════════════════════════

export function DataCell({
  label,
  value,
  mono = true,
  icon: Icon,
  color,
  span2 = false,
}: {
  label: string
  value: string | number
  mono?: boolean
  icon?: typeof DollarSign
  color?: string
  span2?: boolean
}) {
  return (
    <div className={`p-3 bg-card/80 ${span2 ? "col-span-2" : ""}`}>
      <div className="flex items-center gap-1.5 mb-1">
        {Icon && <Icon className="w-3 h-3" style={{ color: color || "rgba(16,185,129,0.4)" }} />}
        <span className="text-[8px] uppercase tracking-[0.2em] font-bold" style={{ color: "rgba(16,185,129,0.45)" }}>
          {label}
        </span>
      </div>
      <p
        className={`text-[13px] font-bold leading-tight ${mono ? "font-mono tabular-nums" : ""}`}
        style={{ color: color || "#e4e4e7" }}
      >
        {value}
      </p>
    </div>
  )
}

export function ScoreBar({ value, max, height = "h-3" }: { value: number; max: number; height?: string }) {
  const pct = Math.min(100, (value / max) * 100)
  const color = getScoreColor(value, max)

  return (
    <div className="w-full">
      <div className={`relative w-full ${height} rounded-sm bg-card overflow-hidden border border-game-border`}>
        <motion.div
          className="absolute inset-y-0 left-0"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1, ease: "easeOut" as const }}
          style={{
            background: `linear-gradient(90deg, ${color}80, ${color})`,
            boxShadow: `0 0 10px ${color}40`,
          }}
        />
      </div>
      <div className="flex items-center justify-between mt-1">
        <span className="text-[8px] text-muted-foreground/60 font-mono">0</span>
        <span className="text-[8px] text-muted-foreground/60 font-mono">{max}</span>
      </div>
    </div>
  )
}

export function SectionHeader({ label, color = "emerald" }: { label: string; color?: string }) {
  const colorMap: Record<string, string> = {
    emerald: "#10b981",
    cyan: "#06b6d4",
    violet: "#8b5cf6",
    amber: "#f59e0b",
    red: "#ef4444",
    sky: "#0ea5e9",
    rose: "#f43f5e",
  }
  const c = colorMap[color] || colorMap.emerald
  return (
    <div className="flex items-center gap-2 mb-2">
      <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: c, boxShadow: `0 0 6px ${c}60` }} />
      <span className="text-[10px] font-mono font-bold uppercase tracking-[0.15em]" style={{ color: `${c}cc` }}>
        {label}
      </span>
      <div className="flex-1 h-px" style={{ backgroundColor: `${c}15` }} />
    </div>
  )
}

export function ActionButton({
  onClick,
  label,
  icon: Icon = ArrowRight,
  variant = "primary",
  keyboardRole,
  disabled = false,
  loading = false,
}: {
  onClick: () => void
  label: string
  icon?: typeof ArrowRight
  variant?: "primary" | "danger" | "warning" | "ghost"
  keyboardRole?: "primary" | "secondary"
  disabled?: boolean
  loading?: boolean
}) {
  const styles = {
    primary: "bg-emerald-500/10 border-emerald-500/15 text-emerald-400 hover:bg-emerald-500/15 hover:border-emerald-500/25 hover:shadow-[0_0_15px_rgba(16,185,129,0.1)]",
    danger: "bg-red-500/10 border-red-500/15 text-red-400 hover:bg-red-500/15 hover:border-red-500/25",
    warning: "bg-amber-500/10 border-amber-500/15 text-amber-400 hover:bg-amber-500/15 hover:border-amber-500/25",
    ghost: "bg-game-track/40 border-game-border text-secondary-foreground hover:bg-game-track/60",
  }
  const resolvedKeyboardRole = keyboardRole ?? (variant === "primary" || variant === "warning" ? "primary" : undefined)

  return (
    <motion.button
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      onClick={onClick}
      disabled={disabled || loading}
      data-kbd-role={resolvedKeyboardRole}
      className={`w-full flex items-center justify-between px-4 py-3 rounded-lg border
        text-[11px] font-mono font-bold uppercase tracking-[0.12em] transition-all
        disabled:opacity-40 disabled:pointer-events-none ${styles[variant]}`}
    >
      <span className="flex items-center gap-2">
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Icon className="w-3.5 h-3.5" />}
        {label}
      </span>
      {!loading && <ChevronRight className="w-3.5 h-3.5 opacity-40" />}
    </motion.button>
  )
}

// ═══════════════════════════════════════════════════════════════════
// Client Profile Banner
// ═══════════════════════════════════════════════════════════════════

const demandIcons: Record<string, typeof UserPlus> = {
  open_account: UserPlus,
  deposit: DollarSign,
  withdrawal: DollarSign,
  complaint: AlertTriangle,
  loan_request: DollarSign,
  buy_insurance: Activity,
  buy_card: Activity,
  limit_increase: TrendingUp,
  invest_cdb: TrendingUp,
  request_mortgage: DollarSign,
  request_working_capital: DollarSign,
  buy_pension: TrendingUp,
}

const demandColors: Record<string, string> = {
  open_account: "#10b981",
  deposit: "#0ea5e9",
  withdrawal: "#8b5cf6",
  complaint: "#ef4444",
  loan_request: "#f59e0b",
  buy_insurance: "#06b6d4",
  buy_card: "#f43f5e",
  limit_increase: "#f59e0b",
  invest_cdb: "#10b981",
  request_mortgage: "#3b82f6",
  request_working_capital: "#f97316",
  buy_pension: "#8b5cf6",
}

export function ClientProfileBanner({ client }: { client: Client }) {
  const risk = getRiskConfig(client.risk_profile)
  const DemandIcon = demandIcons[client.demand_type] || UserPlus
  const dColor = demandColors[client.demand_type] || "#10b981"

  return (
    <div className="px-5 py-4 border-b border-emerald-500/[0.08] bg-emerald-500/[0.015]">
      <div className="flex items-center gap-4">
        <ClientAvatar name={client.name} riskProfile={client.risk_profile} />

        <div className="flex-1 min-w-0">
          <h2 className="text-[17px] font-black text-foreground font-mono truncate leading-tight">
            {client.name}
          </h2>

          <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono mt-1 mb-2.5">
            <Fingerprint className="w-3 h-3 text-muted-foreground shrink-0" />
            <span>{getClientDocument(client) ? formatDocument(getClientDocument(client)) : `Sem ${getClientDocumentLabel(client)}`}</span>
            <span className="text-muted-foreground/40">|</span>
            <MapPin className="w-3 h-3 text-muted-foreground shrink-0" />
            <span className="truncate">{client.address || "Endereco nao informado"}</span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 text-[9px] font-bold font-mono text-emerald-400 border border-emerald-500/10">
              <DollarSign className="w-2.5 h-2.5" />
              {formatMoney(client.income)}/mes
            </span>

            <span
              className="px-2 py-0.5 rounded text-[9px] font-bold font-mono uppercase tracking-wider border"
              style={{ backgroundColor: `${risk.color}10`, color: risk.color, borderColor: `${risk.color}15` }}
            >
              {risk.label} Risco
            </span>

            {client.is_bank_client ? (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/10 text-[9px] font-bold font-mono text-cyan-400 border border-cyan-500/10">
                <BadgeCheck className="w-2.5 h-2.5" /> Cliente
              </span>
            ) : (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-violet-500/10 text-[9px] font-bold font-mono text-violet-400 border border-violet-500/10">
                <UserPlus className="w-2.5 h-2.5" /> Novo
              </span>
            )}

            <span
              className="flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold font-mono border"
              style={{ backgroundColor: `${dColor}10`, color: dColor, borderColor: `${dColor}15` }}
            >
              <DemandIcon className="w-2.5 h-2.5" />
              {DEMAND_LABELS[client.demand_type]}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// ComputerScreenShell — CRT Monitor Frame
// ═══════════════════════════════════════════════════════════════════

interface ComputerScreenShellProps {
  client: Client
  sessionId: number
  title: string
  onClose: () => void
  children: React.ReactNode
  statusExtra?: string
}

export function ComputerScreenShell({
  client,
  sessionId,
  title,
  onClose,
  children,
  statusExtra,
}: ComputerScreenShellProps) {
  const scopeRef = useRef<HTMLDivElement | null>(null)

  useKeyboardScope({
    rootRef: scopeRef,
    onEscape: onClose,
    enterActivatesPrimary: true,
    autoFocus: "primary",
  })

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      >
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-game-overlay-heavy backdrop-blur-sm"
        />

        {/* CRT Monitor */}
        <motion.div
          initial={{ scaleY: 0.005, opacity: 0.8 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={{
            scaleY: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
            opacity: { duration: 0.1 },
          }}
          className="dark relative w-full max-w-2xl"
          style={{ transformOrigin: "center center" }}
        >
          {/* Monitor bezel */}
          <div
            className="bg-card rounded-2xl p-2.5 border border-border/40"
            style={{
              boxShadow: "0 25px 80px rgba(0,0,0,0.6), 0 0 1px rgba(255,255,255,0.05) inset, 0 0 40px rgba(16,185,129,0.04)",
            }}
          >
            {/* Screen glass */}
            <div
              ref={scopeRef}
              className="relative rounded-xl overflow-hidden bg-card flex flex-col"
              style={{
                height: "85vh",
                maxHeight: "85vh",
                boxShadow: "inset 0 0 80px rgba(0,0,0,0.5), inset 0 0 2px rgba(16,185,129,0.08)",
              }}
            >
              {/* CRT effects */}
              <ScanlineOverlay />
              <ScreenVignette />

              {/* Title bar */}
              <div className="relative z-10 flex items-center justify-between px-4 py-2.5 bg-card border-b border-emerald-500/[0.08]">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={onClose}
                      data-kbd-ignore="true"
                      className="w-3 h-3 rounded-full bg-red-500/70 hover:bg-red-500 transition-colors"
                    />
                    <div className="w-3 h-3 rounded-full bg-amber-500/50" />
                    <div className="w-3 h-3 rounded-full bg-emerald-500/50" />
                  </div>
                  <div className="flex items-center gap-2">
                    <Terminal className="w-3.5 h-3.5 text-emerald-500/50" />
                    <span className="text-[11px] font-mono font-bold text-emerald-400/70 uppercase tracking-[0.1em]">
                      BankSim Terminal — {title}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[9px] font-mono text-muted-foreground/60">
                    SID:{sessionId} PID:{client.id}
                  </span>
                  <button
                    onClick={onClose}
                    data-kbd-ignore="true"
                    className="p-1 rounded hover:bg-game-surface-hover text-muted-foreground hover:text-foreground transition-all"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Client profile banner */}
              <div className="relative z-10">
                <ClientProfileBanner client={client} />
              </div>

              {/* Content area */}
              <div className="relative z-10 flex-1 min-h-0 overflow-y-auto p-5 scrollbar-thin">
                {children}
              </div>

              {/* Status bar */}
              <div className="relative z-10 flex items-center justify-between px-4 py-1.5 bg-card border-t border-emerald-500/[0.05]">
                <span className="text-[8px] font-mono text-muted-foreground/60 tracking-wider">
                  SESSION:{sessionId} | CLIENT:{client.id} | {client.demand_type.toUpperCase()}
                  {statusExtra && ` | ${statusExtra}`}
                </span>
                <div className="flex items-center gap-3">
                  <span className="hidden md:inline text-[8px] font-mono text-muted-foreground/50">
                    ↑/↓/←/→ NAV | ENTER SELECT | ESC CLOSE
                  </span>
                  <span className="flex items-center gap-1 text-[8px] font-mono text-muted-foreground/60">
                    <motion.div
                      className="w-1.5 h-1.5 rounded-full bg-emerald-500"
                      animate={{ opacity: [0.4, 1, 0.4] }}
                      transition={{ repeat: Infinity, duration: 2 }}
                      style={{ boxShadow: "0 0 4px #10b981" }}
                    />
                    ONLINE
                  </span>
                </div>
              </div>
            </div>

            {/* Monitor bottom bezel */}
            <div className="flex items-center justify-between px-4 pt-2 pb-0.5">
              <span className="text-[7px] font-mono text-muted-foreground/60 tracking-[0.2em]">BANKSIM CRT-2100</span>
              <div className="flex items-center gap-1.5">
                <motion.div
                  className="w-1.5 h-1.5 rounded-full bg-emerald-500/70"
                  animate={{ opacity: [0.4, 1, 0.4] }}
                  transition={{ repeat: Infinity, duration: 2.5 }}
                  style={{ boxShadow: "0 0 4px #10b981" }}
                />
                <span className="text-[7px] font-mono text-muted-foreground/60">PWR</span>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
