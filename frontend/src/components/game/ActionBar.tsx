"use client"

import { useEffect, useEffectEvent, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  CreditCard, Shield, HandCoins, X, Check,
  ArrowDownToLine, ArrowUpFromLine,
  Zap, Users, TrendingUp, Activity, Sparkles, ArrowUpCircle,
} from "lucide-react"
import { ClipboardCheck } from "lucide-react"
import { useGameStore } from "@/lib/store"
import { REGISTRATION_DEMANDS } from "@/lib/types"
import type { Client, DemandType } from "@/lib/types"

const personalityTips: Record<string, { label: string; color: string; tip: string }> = {
  receptivo: { label: "Receptivo", color: "text-emerald-400", tip: "Aberto a ofertas e upsell" },
  cauteloso: { label: "Cauteloso", color: "text-sky-400", tip: "Analisa antes de decidir, seja paciente" },
  impaciente: { label: "Impaciente", color: "text-red-400", tip: "Atenda rapido, propenso a sair irritado" },
  desconfiado: { label: "Desconfiado", color: "text-amber-400", tip: "Dificil de convencer, evite pressao" },
  fiel: { label: "Fiel", color: "text-violet-400", tip: "Cliente leal, bom para produtos premium" },
}

const actionsByDemand: Record<DemandType, Array<{ action: string; label: string; icon: typeof Check; hotkey: string }>> = {
  open_account: [
    { action: "open_account", label: "Abrir Conta", icon: Check, hotkey: "1" },
  ],
  deposit: [{ action: "deposit", label: "Processar Deposito", icon: ArrowDownToLine, hotkey: "1" }],
  withdrawal: [{ action: "withdrawal", label: "Processar Saque", icon: ArrowUpFromLine, hotkey: "1" }],
  complaint: [{ action: "complaint", label: "Resolver", icon: Check, hotkey: "1" }],
  loan_request: [
    { action: "approve_loan", label: "Aprovar Credito", icon: HandCoins, hotkey: "1" },
    { action: "deny_loan", label: "Negar", icon: X, hotkey: "2" },
  ],
  buy_insurance: [{ action: "sell_product", label: "Vender Seguro", icon: Shield, hotkey: "1" }],
  buy_card: [{ action: "sell_product", label: "Vender Cartao", icon: CreditCard, hotkey: "1" }],
  limit_increase: [{ action: "increase_limit", label: "Analisar Aumento", icon: ArrowUpCircle, hotkey: "1" }],
  invest_cdb: [
    { action: "invest_cdb", label: "Realizar Investimento", icon: TrendingUp, hotkey: "1" },
  ],
  request_mortgage: [
    { action: "approve_loan", label: "Avaliar Financiamento", icon: HandCoins, hotkey: "1" },
    { action: "deny_loan", label: "Negar", icon: X, hotkey: "2" },
  ],
  request_working_capital: [
    { action: "approve_loan", label: "Avaliar Capital de Giro", icon: HandCoins, hotkey: "1" },
    { action: "deny_loan", label: "Negar", icon: X, hotkey: "2" },
  ],
  buy_pension: [
    { action: "sell_product", label: "Vender Previdência", icon: Check, hotkey: "1" },
  ],
}

const upsellActions = [
  { action: "sell_product", label: "Seguro", icon: Shield, hotkey: "Q" },
  { action: "sell_product", label: "Cartao", icon: CreditCard, hotkey: "W" },
]

function formatMoney(v: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v)
}

function getInitials(name: string): string {
  return name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
}

function isActionableClient(client: Client): boolean {
  return client.status === "waiting" || client.status === "being_served"
}

function ScoreGauge({ score }: { score: number }) {
  const pct = Math.min(100, score / 10)
  const color = score > 600 ? "#10b981" : score > 300 ? "#f59e0b" : "#ef4444"
  return (
    <div className="flex items-center gap-1.5">
      <div className="w-12 h-1.5 rounded-full bg-game-track overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          style={{ backgroundColor: color }}
        />
      </div>
      <span className="text-[10px] font-mono font-bold tabular-nums" style={{ color }}>{score}</span>
    </div>
  )
}

function ActionButton({ act, onClick }: { act: { action: string; label: string; icon: typeof Check; hotkey: string }; onClick: () => void }) {
  const [flash, setFlash] = useState(false)
  const Icon = act.icon

  const handleClick = () => {
    setFlash(true)
    onClick()
    setTimeout(() => setFlash(false), 400)
  }

  return (
    <motion.button
      whileHover={{ scale: 1.04, y: -1 }}
      whileTap={{ scale: 0.96 }}
      onClick={handleClick}
      className="relative flex flex-col items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/20 hover:bg-emerald-500/25 hover:border-emerald-500/40 transition-all group"
    >
      <div className="relative">
        <Icon className="w-5 h-5 text-emerald-400 group-hover:text-emerald-300 transition-colors" />
        {flash && (
          <motion.div
            initial={{ scale: 0, opacity: 1 }}
            animate={{ scale: 3, opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0 rounded-full bg-emerald-400"
          />
        )}
      </div>
      <span className="text-[10px] font-bold text-emerald-300 group-hover:text-emerald-200">{act.label}</span>
      <span className="absolute top-1 right-1.5 text-[8px] font-mono font-bold text-emerald-600/60 bg-emerald-900/30 px-1 rounded">
        {act.hotkey}
      </span>

      <div className="absolute -inset-1 rounded-2xl bg-emerald-500/10 opacity-0 group-hover:opacity-100 blur-md transition-opacity -z-10" />
    </motion.button>
  )
}

function UpsellButton({ act, onClick }: { act: typeof upsellActions[0]; onClick: () => void }) {
  const Icon = act.icon
  return (
    <motion.button
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      onClick={onClick}
      className="relative flex items-center gap-2 px-3 py-2 rounded-lg border border-cyan-500/15 bg-cyan-500/[0.06] hover:bg-cyan-500/[0.12] hover:border-cyan-500/30 transition-all group"
    >
      <Icon className="w-3.5 h-3.5 text-cyan-400/70 group-hover:text-cyan-300" />
      <span className="text-[10px] font-bold text-cyan-400/70 group-hover:text-cyan-300">+ {act.label}</span>
      <span className="text-[8px] font-mono text-cyan-600/40 bg-cyan-900/20 px-1 rounded">{act.hotkey}</span>
    </motion.button>
  )
}

interface ActionBarProps {
  hotkeysEnabled?: boolean
}

export function ActionBar({ hotkeysEnabled = true }: ActionBarProps) {
  const {
    selectedClient,
    selectClient,
    serveClient,
    openRegistration,
    openComputerScreen,
    session,
    daySummary,
    queue,
    products,
    addNotification,
  } = useGameStore()

  const actionableClients = queue.filter(isActionableClient)

  const triggerPrimaryAction = useEffectEvent(() => {
    if (!selectedClient) return

    if (REGISTRATION_DEMANDS.includes(selectedClient.demand_type) && !selectedClient.is_bank_client) {
      openRegistration(selectedClient)
      return
    }

    openComputerScreen(selectedClient)
  })

  const triggerUpsellAction = useEffectEvent((productType: "insurance" | "credit_card", label: string) => {
    if (!selectedClient) return

    const product = products.find((p) => p.product_type === productType && p.is_active)
    if (!product) {
      addNotification("error", `Nenhum produto do tipo ${label} disponivel`)
      return
    }

    serveClient(selectedClient.id, { type: "sell_product", product_id: product.id })
  })

  const moveSelection = useEffectEvent((direction: 1 | -1) => {
    if (actionableClients.length === 0) return

    if (!selectedClient) {
      selectClient(direction > 0 ? actionableClients[0] : actionableClients[actionableClients.length - 1])
      return
    }

    const currentIndex = actionableClients.findIndex((client) => client.id === selectedClient.id)
    if (currentIndex === -1) {
      selectClient(actionableClients[0])
      return
    }

    const nextIndex = (currentIndex + direction + actionableClients.length) % actionableClients.length
    selectClient(actionableClients[nextIndex])
  })

  useEffect(() => {
    if (!hotkeysEnabled) return

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable
        )
      ) {
        return
      }

      const key = event.key.toLowerCase()

      if (event.key === "ArrowDown") {
        event.preventDefault()
        moveSelection(1)
        return
      }

      if (event.key === "ArrowUp") {
        event.preventDefault()
        moveSelection(-1)
        return
      }

      if (event.key === "Escape") {
        if (!selectedClient) return
        event.preventDefault()
        selectClient(null)
        return
      }

      if (!selectedClient) return

      if (event.key === "Enter" || key === "1") {
        event.preventDefault()
        triggerPrimaryAction()
        return
      }

      if (key === "q") {
        event.preventDefault()
        triggerUpsellAction("insurance", "Seguro")
        return
      }

      if (key === "w") {
        event.preventDefault()
        triggerUpsellAction("credit_card", "Cartao")
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [hotkeysEnabled, moveSelection, selectClient, selectedClient, triggerPrimaryAction, triggerUpsellAction])

  if (!session) return null

  const served = daySummary?.clients_served ?? 0
  const waiting = queue.filter((c) => c.status === "waiting").length

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="relative z-40 border-t border-game-border bg-game-overlay backdrop-blur-xl"
    >
      <AnimatePresence mode="wait">
        {selectedClient ? (
          <motion.div
            key="client-action"
            initial={{ y: 15, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 15, opacity: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className="flex items-center gap-5 px-5 py-3"
          >
            <div className="flex items-center gap-3 min-w-[220px] px-3 py-2 rounded-xl bg-game-surface border border-game-border">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center shadow-lg shrink-0">
                <span className="text-xs font-black text-white">{getInitials(selectedClient.name)}</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-foreground truncate">{selectedClient.name}</p>
                  {selectedClient.personality && personalityTips[selectedClient.personality] && (
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-game-surface border border-game-border ${personalityTips[selectedClient.personality].color}`}>
                      {personalityTips[selectedClient.personality].label}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="text-[10px] text-muted-foreground">{formatMoney(selectedClient.income)}/mes</span>
                  <ScoreGauge score={selectedClient.credit_score} />
                  {selectedClient.personality && personalityTips[selectedClient.personality] && (
                    <span className="text-[9px] italic text-muted-foreground/70">{personalityTips[selectedClient.personality].tip}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="w-px h-12 bg-gradient-to-b from-transparent via-white/[0.08] to-transparent" />

            <div className="flex items-center gap-2">
              {REGISTRATION_DEMANDS.includes(selectedClient.demand_type) && !selectedClient.is_bank_client ? (
                <ActionButton
                  act={{ action: "register", label: "Iniciar Cadastro", icon: ClipboardCheck, hotkey: "1" }}
                  onClick={() => triggerPrimaryAction()}
                />
              ) : (
                <ActionButton
                  act={{
                    action: "open_screen",
                    label: actionsByDemand[selectedClient.demand_type]?.[0]?.label || "Atender",
                    icon: actionsByDemand[selectedClient.demand_type]?.[0]?.icon || Check,
                    hotkey: "1",
                  }}
                  onClick={() => triggerPrimaryAction()}
                />
              )}
            </div>

            <div className="flex items-center gap-1 px-2">
              <div className="w-px h-8 bg-white/[0.05]" />
              <Zap className="w-3 h-3 text-cyan-500/30" />
              <div className="w-px h-8 bg-white/[0.05]" />
            </div>

            <div className="flex items-center gap-2">
              {upsellActions.map((act) => (
                <UpsellButton
                  key={act.hotkey}
                  act={act}
                  onClick={() => {
                    const productType = act.label === "Seguro" ? "insurance" : "credit_card"
                    triggerUpsellAction(productType, act.label)
                  }}
                />
              ))}
            </div>

            <div className="flex-1" />

            <div className="hidden xl:flex items-center gap-2 rounded-xl border border-game-border bg-game-surface px-3 py-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Atalhos</span>
              <span className="text-[10px] font-mono text-emerald-300">1/Enter</span>
              <span className="text-[10px] text-muted-foreground">acao</span>
              <span className="text-[10px] font-mono text-cyan-300">Q/W</span>
              <span className="text-[10px] text-muted-foreground">upsell</span>
              <span className="text-[10px] font-mono text-muted-foreground">Esc</span>
            </div>

            <motion.button
              whileHover={{ scale: 1.1, rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => selectClient(null)}
              className="p-2.5 rounded-xl bg-game-surface border border-game-border hover:bg-red-500/10 hover:border-red-500/20 text-muted-foreground hover:text-red-400 transition-all"
            >
              <X className="w-4 h-4" />
            </motion.button>
          </motion.div>
        ) : (
          <motion.div
            key="dashboard"
            initial={{ y: 15, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 15, opacity: 0 }}
            className="flex items-center justify-between px-5 py-3"
          >
            <div className="flex items-center gap-5">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-game-surface border border-game-border">
                <Users className="w-3.5 h-3.5 text-emerald-400/60" />
                <div>
                  <p className="text-[8px] uppercase tracking-wider text-muted-foreground font-semibold">Atendidos</p>
                  <p className="text-sm font-black text-foreground tabular-nums leading-none">{served}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-game-surface border border-game-border">
                <Activity className="w-3.5 h-3.5 text-amber-400/60" />
                <div>
                  <p className="text-[8px] uppercase tracking-wider text-muted-foreground font-semibold">Na fila</p>
                  <p className="text-sm font-black text-foreground tabular-nums leading-none">{waiting}</p>
                </div>
              </div>
              {daySummary && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-game-surface border border-game-border">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400/60" />
                  <div>
                    <p className="text-[8px] uppercase tracking-wider text-muted-foreground font-semibold">Receita</p>
                    <p className="text-sm font-black text-emerald-400 tabular-nums leading-none">{formatMoney(daySummary.revenue)}</p>
                  </div>
                </div>
              )}
            </div>

            <motion.div
              animate={{ opacity: [0.4, 0.7, 0.4] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="flex items-center gap-2 text-muted-foreground"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="text-xs font-semibold">
                Use ↑/↓ para navegar na fila e Enter para atender
              </span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
