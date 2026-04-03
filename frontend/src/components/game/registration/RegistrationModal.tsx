"use client"

import { useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useTheme } from "next-themes"
import {
  Terminal, X, ShieldCheck, Landmark, AlertTriangle, UserRound,
  Wallet, BriefcaseBusiness, Sparkles,
} from "lucide-react"
import type { RegistrationModalProps } from "./types"
import { ScanlineOverlay, ScreenVignette } from "./CRTEffects"
import { ClientProfileBanner } from "./ClientProfileBanner"
import { TabNav } from "./TabNav"
import { StepClientData } from "./StepClientData"
import { StepSerasim } from "./StepSerasim"
import { StepInternalScore } from "./StepInternalScore"
import { StepDecision } from "./StepDecision"
import { useKeyboardScope } from "@/hooks/useKeyboardScope"
import { DEMAND_LABELS } from "@/lib/types"
import { formatMoney, getRiskConfig } from "./helpers"

const STEP_COUNT = 4
const STEP_META = [
  { label: "Triagem cadastral", icon: UserRound },
  { label: "Consulta externa", icon: ShieldCheck },
  { label: "Score interno", icon: BriefcaseBusiness },
  { label: "Parecer e alcada", icon: Landmark },
]

export function RegistrationModal({ client, sessionId, playerRole, onComplete, onClose }: RegistrationModalProps) {
  const { resolvedTheme } = useTheme()
  const isLight = resolvedTheme === "light"
  const [step, setStep] = useState(0)
  const scopeRef = useRef<HTMLDivElement | null>(null)
  const risk = getRiskConfig(client.risk_profile)
  const completionPct = ((step + 1) / STEP_COUNT) * 100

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
        className="fixed inset-0 z-[100] flex items-center justify-center p-1 sm:p-2 lg:p-3"
      >
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-sm"
        />

        {/* CRT Monitor */}
        <motion.div
          initial={{ scaleY: 0.005, opacity: 0.8 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={{
            scaleY: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
            opacity: { duration: 0.1 },
          }}
          className="relative h-full w-full"
          style={{ transformOrigin: "center center" }}
        >
          {/* Monitor bezel */}
          <div
            className="flex h-full flex-col bg-card rounded-2xl p-2 border border-border/40 sm:rounded-[1.75rem] sm:p-2.5"
            style={{
              boxShadow: isLight
                ? "0 25px 60px rgba(0,0,0,0.1), 0 0 1px rgba(0,0,0,0.05) inset"
                : "0 25px 80px rgba(0,0,0,0.2), 0 4px 20px rgba(0,0,0,0.1), 0 0 40px rgba(16,185,129,0.04)",
            }}
          >
            {/* Screen glass */}
            <div
              ref={scopeRef}
              className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[1.1rem] bg-card sm:rounded-xl"
              style={{
                boxShadow: isLight
                  ? "inset 0 0 20px rgba(0,0,0,0.03), inset 0 0 1px rgba(0,0,0,0.05)"
                  : "inset 0 0 40px rgba(0,0,0,0.06), inset 0 0 2px rgba(16,185,129,0.05)",
              }}
            >
              {/* CRT effects */}
              <ScanlineOverlay />
              <ScreenVignette light={isLight} />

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
                    <Terminal className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-500/50" />
                    <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400/70 uppercase tracking-[0.1em]">
                      BankSim Terminal — Mesa de Cadastro e Credito
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="hidden lg:inline text-[9px] font-mono text-emerald-700/70 dark:text-emerald-400/60 uppercase tracking-[0.14em]">
                    Fluxo assistido por politica
                  </span>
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

              {/* Tab navigation */}
              <div className="relative z-10">
                <TabNav step={step} onStepClick={setStep} />
              </div>

              <div className="relative z-10 flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px]">
                <div className="min-h-0 overflow-y-auto p-5 scrollbar-thin">
                  <AnimatePresence mode="wait">
                    {step === 0 && (
                      <StepClientData key="s0" client={client} sessionId={sessionId} onNext={() => setStep(1)} />
                    )}
                    {step === 1 && (
                      <StepSerasim key="s1" client={client} sessionId={sessionId} onNext={() => setStep(2)} />
                    )}
                    {step === 2 && <StepInternalScore key="s2" client={client} onNext={() => setStep(3)} />}
                    {step === 3 && (
                      <StepDecision
                        key="s3"
                        client={client}
                        sessionId={sessionId}
                        playerRole={playerRole}
                        onComplete={(result) => onComplete(result)}
                      />
                    )}
                  </AnimatePresence>
                </div>

                <aside className="hidden xl:flex min-h-0 flex-col border-l border-emerald-500/[0.08] bg-[linear-gradient(180deg,rgba(16,185,129,0.06),rgba(0,0,0,0))]">
                  <div className="border-b border-emerald-500/[0.08] px-5 py-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Sparkles className="w-4 h-4 text-emerald-500/70" />
                      <span className="text-[10px] font-mono font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-400/80">
                        Painel Operacional
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-foreground leading-tight">
                      {DEMAND_LABELS[client.demand_type]}
                    </p>
                    <p className="mt-1 text-[11px] font-mono text-muted-foreground leading-relaxed">
                      Analise do cliente com trilha guiada, validacao de politica e decisao assistida por alcada.
                    </p>
                  </div>

                  <div className="px-5 py-4 border-b border-emerald-500/[0.08]">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground mb-2">
                      <span>Andamento</span>
                      <span>{step + 1}/{STEP_COUNT}</span>
                    </div>
                    <div className="h-2 rounded-full bg-emerald-950/20 overflow-hidden border border-emerald-500/10">
                      <motion.div
                        className="h-full rounded-full bg-[linear-gradient(90deg,#10b981,#34d399)]"
                        animate={{ width: `${completionPct}%` }}
                        transition={{ duration: 0.35 }}
                      />
                    </div>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5 scrollbar-thin">
                    <div className="space-y-2">
                      {STEP_META.map(({ label, icon: Icon }, index) => {
                        const state = index < step ? "done" : index === step ? "active" : "pending"
                        return (
                          <div
                            key={label}
                            className={`rounded-xl border px-3 py-3 transition-all ${
                              state === "done"
                                ? "border-emerald-500/20 bg-emerald-500/[0.08]"
                                : state === "active"
                                  ? "border-amber-500/30 bg-amber-500/[0.08]"
                                  : "border-border/70 bg-card/50"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                                  state === "done"
                                    ? "border-emerald-500/25 bg-emerald-500/15 text-emerald-400"
                                    : state === "active"
                                      ? "border-amber-500/25 bg-amber-500/15 text-amber-400"
                                      : "border-border bg-muted text-muted-foreground"
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[11px] font-mono font-bold uppercase tracking-[0.12em] text-foreground">
                                  {label}
                                </p>
                                <p className="text-[10px] font-mono text-muted-foreground">
                                  {state === "done" ? "Concluido" : state === "active" ? "Em tratamento" : "Pendente"}
                                </p>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    <div className="rounded-2xl border border-cyan-500/15 bg-cyan-500/[0.05] p-4">
                      <div className="mb-3 flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-cyan-400/80" />
                        <span className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-cyan-400">
                          Snapshot do Cliente
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                        <div className="rounded-lg border border-cyan-500/10 bg-card/70 p-3">
                          <p className="text-muted-foreground mb-1">Renda</p>
                          <p className="font-bold text-foreground">{formatMoney(client.income)}</p>
                        </div>
                        <div className="rounded-lg border border-cyan-500/10 bg-card/70 p-3">
                          <p className="text-muted-foreground mb-1">Score interno</p>
                          <p className="font-bold text-foreground">{client.internal_score}/100</p>
                        </div>
                        <div className="rounded-lg border border-cyan-500/10 bg-card/70 p-3">
                          <p className="text-muted-foreground mb-1">Risco</p>
                          <p className="font-bold" style={{ color: risk.color }}>{risk.label}</p>
                        </div>
                        <div className="rounded-lg border border-cyan-500/10 bg-card/70 p-3">
                          <p className="text-muted-foreground mb-1">Relacionamento</p>
                          <p className="font-bold text-foreground">{client.is_bank_client ? "Correntista" : "Novo cliente"}</p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-amber-500/15 bg-amber-500/[0.04] p-4">
                      <div className="mb-2 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400/80" />
                        <span className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-amber-400">
                          Alcada Atual
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-foreground capitalize">{playerRole}</p>
                      <p className="mt-1 text-[11px] font-mono text-muted-foreground leading-relaxed">
                        O fluxo respeita a politica do banco e habilita intervencao manual apenas quando a alcada permite.
                      </p>
                    </div>
                  </div>
                </aside>
              </div>

              {/* Status bar */}
              <div className="relative z-10 flex items-center justify-between px-4 py-1.5 bg-card border-t border-emerald-500/[0.05]">
                <span className="text-[8px] font-mono text-muted-foreground/60 tracking-wider">
                  SESSION:{sessionId} | CLIENT:{client.id} | {client.demand_type.toUpperCase()}
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-[8px] font-mono text-muted-foreground/60">
                    STEP:{step + 1}/{STEP_COUNT}
                  </span>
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
