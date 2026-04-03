"use client"

import { useState } from "react"
import { createPortal } from "react-dom"
import { motion } from "framer-motion"
import {
  UserPlus, CheckCircle2, Wallet, Building2,
  PiggyBank, Briefcase, DollarSign, CreditCard,
  HandCoins, Hash, ArrowRight,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import type { Client, DemandType } from "@/lib/types"
import { getFollowUpLabel, resolveClientFollowUpDemandType } from "@/lib/credit-flow"
import {
  SectionHeader, DataCell, ActionButton, formatMoney,
} from "./ComputerScreenShell"
import { CrossSellPanel } from "./CrossSellPanel"
import { LoanProposalModal } from "@/components/game/LoanProposalModal"
import { ComputerScreen } from "@/components/game/computer-screen"

// ═══════════════════════════════════════════════════════════════════
// Types & Constants
// ═══════════════════════════════════════════════════════════════════

type Step = "select" | "confirmation" | "cross-sell"

interface AccountOpeningScreenProps {
  client: Client
  sessionId: number
  onClose: () => void
  onOpenLoanProposal: (client: Client) => void
}

const ACCOUNT_TYPES = [
  {
    value: "checking",
    label: "Conta Corrente",
    description: "Movimentacao diaria, cartao de debito, transferencias",
    icon: Building2,
    color: "#10b981",
  },
  {
    value: "savings",
    label: "Poupanca",
    description: "Rendimento mensal, sem taxa de manutencao",
    icon: PiggyBank,
    color: "#0ea5e9",
  },
  {
    value: "salary",
    label: "Conta Salario",
    description: "Recebimento de salario, isenta de tarifas",
    icon: Briefcase,
    color: "#8b5cf6",
  },
] as const

// ═══════════════════════════════════════════════════════════════════
// AccountTypeSelector
// ═══════════════════════════════════════════════════════════════════

function AccountTypeSelector({
  selected,
  onSelect,
  existingTypes,
}: {
  selected: string
  onSelect: (type: string) => void
  existingTypes: Set<string>
}) {
  return (
    <div className="space-y-2">
      {ACCOUNT_TYPES.map((type, i) => {
        const Icon = type.icon
        const isExisting = existingTypes.has(type.value)
        const isSelected = selected === type.value

        return (
          <motion.button
            key={type.value}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.08, duration: 0.25 }}
            onClick={() => !isExisting && onSelect(type.value)}
            disabled={isExisting}
            className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-all ${
              isExisting
                ? "bg-card/30 border-game-border/20 opacity-40 cursor-not-allowed"
                : isSelected
                  ? "border-emerald-500/30 bg-emerald-500/[0.06]"
                  : "border-game-border/40 bg-card/50 hover:bg-card/80 hover:border-game-border"
            }`}
          >
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
              style={{
                background: `linear-gradient(135deg, ${type.color}15, ${type.color}08)`,
                border: `1px solid ${isSelected ? `${type.color}40` : `${type.color}12`}`,
              }}
            >
              <Icon className="w-5 h-5" style={{ color: type.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-mono font-bold text-foreground/90">
                  {type.label}
                </span>
                {isExisting && (
                  <span className="text-[8px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/15">
                    JA POSSUI
                  </span>
                )}
              </div>
              <p className="text-[9px] font-mono text-muted-foreground/50 mt-0.5">
                {type.description}
              </p>
            </div>
            {isSelected && !isExisting && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0"
              >
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              </motion.div>
            )}
          </motion.button>
        )
      })}
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// ExistingAccountsBadge
// ═══════════════════════════════════════════════════════════════════

function ExistingAccountsBadge({ client }: { client: Client }) {
  if (!client.accounts || client.accounts.length === 0) return null

  return (
    <div className="p-3 rounded-lg bg-cyan-500/[0.04] border border-cyan-500/10">
      <div className="flex items-center gap-1.5 mb-2">
        <CreditCard className="w-3 h-3 text-cyan-400/60" />
        <span className="text-[9px] font-mono font-bold uppercase tracking-[0.15em] text-cyan-400/60">
          Contas Existentes
        </span>
      </div>
      <div className="space-y-1.5">
        {client.accounts.map((acc) => (
          <div key={acc.id} className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-cyan-300/80">
              {acc.account_number || `#${acc.id}`} ({acc.account_type})
            </span>
            <span className="text-cyan-400/60 tabular-nums">
              {formatMoney(acc.balance)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════
// AccountOpeningScreen
// ═══════════════════════════════════════════════════════════════════

export function AccountOpeningScreen({
  client,
  sessionId,
  onClose,
  onOpenLoanProposal,
}: AccountOpeningScreenProps) {
  const { serveClient, addNotification, refreshQueue, refreshPortfolio } = useGameStore()

  const defaultType = (client.demand_details?.account_type as string) || "checking"
  const defaultDeposit = Number(client.demand_details?.initial_deposit) || 150
  const nextCreditDemandType = resolveClientFollowUpDemandType(client)
  const isLoanFlow = nextCreditDemandType !== null
  const nextCreditLabel = getFollowUpLabel(nextCreditDemandType)

  const existingTypes = new Set(client.accounts?.map((a) => a.account_type) || [])

  const [step, setStep] = useState<Step>("select")
  const [accountType, setAccountType] = useState(() => {
    // Se o tipo padrao ja existe, selecionar o primeiro disponivel
    if (existingTypes.has(defaultType)) {
      const available = ACCOUNT_TYPES.find((t) => !existingTypes.has(t.value))
      return available?.value || defaultType
    }
    return defaultType
  })
  const [deposit, setDeposit] = useState(defaultDeposit)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [createdAccountNumber, setCreatedAccountNumber] = useState<string | null>(null)
  const [showFollowUpFlow, setShowFollowUpFlow] = useState(false)
  const [followUpDone, setFollowUpDone] = useState(false)

  function handleDepositChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/[^0-9.,]/g, "").replace(",", ".")
    setDeposit(parseFloat(raw) || 0)
  }

  async function handleOpenAccount() {
    if (isSubmitting) return
    setIsSubmitting(true)
    try {
      const result = await serveClient(client.id, {
        type: "open_account",
        account_type: accountType,
        initial_deposit: deposit,
      })
      const accountNumber = (result as Record<string, unknown>)?.account_number as string | undefined
      setCreatedAccountNumber(accountNumber || null)
      addNotification("success", `Conta aberta: ${accountNumber || ""}`)
      setStep("confirmation")
    } catch {
      addNotification("error", "Erro ao abrir conta")
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleDone() {
    refreshQueue()
    refreshPortfolio()
    onClose()
  }

  function handleOpenFollowUpFlow() {
    if (!nextCreditDemandType) {
      handleDone()
      return
    }
    refreshQueue()
    refreshPortfolio()
    setShowFollowUpFlow(true)
  }

  const followUpClient: Client | null = nextCreditDemandType ? {
    ...client,
    demand_type: nextCreditDemandType as DemandType,
    demand_details: {
      ...client.demand_details,
      follow_up_demand_type: nextCreditDemandType,
    },
  } : null

  const selectedConfig = ACCOUNT_TYPES.find((t) => t.value === accountType)
  const followUpOverlay = showFollowUpFlow && followUpClient && createPortal(
    followUpClient.demand_type === "loan_request" ? (
      <LoanProposalModal
        client={followUpClient}
        sessionId={sessionId}
        productId={Number(followUpClient.demand_details?.product_id) || undefined}
        onComplete={() => {
          setShowFollowUpFlow(false)
          setFollowUpDone(true)
        }}
        onClose={() => setShowFollowUpFlow(false)}
      />
    ) : (
      <ComputerScreen
        client={followUpClient}
        sessionId={sessionId}
        onClose={() => setShowFollowUpFlow(false)}
        onOpenLoanProposal={onOpenLoanProposal}
      />
    ),
    document.body,
  )

  // ── Step: Select ──
  if (step === "select") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="space-y-5"
      >
        {/* Header */}
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center"
            style={{
              background: "linear-gradient(135deg, #10b98120, #05966920)",
              border: "1px solid #10b98115",
            }}
          >
            <UserPlus className="w-4.5 h-4.5 text-emerald-400" />
          </div>
          <div>
            <h3 className="text-sm font-mono font-black text-emerald-400 uppercase tracking-wide">
              Abertura de Conta
            </h3>
            <p className="text-[10px] font-mono text-muted-foreground/60">
              {isLoanFlow
                ? `Abrir conta para prosseguir com ${nextCreditLabel.toLowerCase()}`
                : "Selecione o tipo de conta e deposito inicial"}
            </p>
          </div>
        </div>

        {/* Contas existentes */}
        <ExistingAccountsBadge client={client} />

        {/* Tipo de conta */}
        <div>
          <SectionHeader label="Tipo de Conta" color="emerald" />
          <AccountTypeSelector
            selected={accountType}
            onSelect={setAccountType}
            existingTypes={existingTypes}
          />
        </div>

        {/* Deposito inicial */}
        <div>
          <SectionHeader label="Deposito Inicial" color="emerald" />
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-400/60 font-mono text-lg font-bold pointer-events-none">
              R$
            </span>
            <input
              type="text"
              value={deposit || ""}
              onChange={handleDepositChange}
              className="font-mono text-2xl font-black text-emerald-400 bg-card/80 border border-emerald-500/20 rounded-lg px-4 py-3 w-full text-center focus:outline-none focus:border-emerald-500/40 focus:ring-1 focus:ring-emerald-500/20"
              style={{ paddingLeft: "3.5rem" }}
              placeholder="0.00"
            />
          </div>
          {deposit < 1 && deposit !== 0 && (
            <p className="text-[10px] font-mono text-red-400 mt-1.5 ml-1">
              Deposito minimo: R$ 1,00
            </p>
          )}
        </div>

        {/* Resumo */}
        <div>
          <SectionHeader label="Resumo" color="emerald" />
          <div className="grid grid-cols-2 gap-1 rounded-lg overflow-hidden border border-emerald-500/10">
            <DataCell
              label="Tipo de Conta"
              value={selectedConfig?.label || accountType}
              icon={selectedConfig?.icon || Wallet}
              color="#10b981"
            />
            <DataCell
              label="Deposito Inicial"
              value={formatMoney(deposit)}
              icon={DollarSign}
              color="#10b981"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2 pt-1">
          <ActionButton
            onClick={handleOpenAccount}
            label="Confirmar Abertura de Conta"
            icon={CheckCircle2}
            variant="primary"
            disabled={deposit < 1 || existingTypes.has(accountType)}
            loading={isSubmitting}
          />
          <ActionButton onClick={onClose} label="Cancelar" variant="ghost" />
        </div>
      </motion.div>
    )
  }

  // ── Step: Confirmation ──
  if (step === "confirmation") {
    return (
      <>
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="space-y-5"
        >
        {/* Success animation */}
        <div className="flex flex-col items-center py-6">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.1 }}
            className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center mb-4"
            style={{ boxShadow: "0 0 30px rgba(16,185,129,0.15)" }}
          >
            <CheckCircle2 className="w-8 h-8 text-emerald-400" />
          </motion.div>

          <motion.h3
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="text-base font-mono font-black text-emerald-400 uppercase tracking-wide"
          >
            Conta Aberta com Sucesso
          </motion.h3>

          {createdAccountNumber && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="flex items-center gap-2 mt-3 px-4 py-2 rounded-lg bg-card/80 border border-emerald-500/15"
            >
              <Hash className="w-4 h-4 text-emerald-400/60" />
              <span className="text-lg font-mono font-black text-emerald-300 tabular-nums tracking-wider">
                {createdAccountNumber}
              </span>
            </motion.div>
          )}
        </div>

        {/* Account details */}
        <div>
          <SectionHeader label="Detalhes da Conta" color="emerald" />
          <div className="grid grid-cols-3 gap-1 rounded-lg overflow-hidden border border-emerald-500/10">
            <DataCell
              label="Tipo"
              value={selectedConfig?.label || accountType}
              icon={Wallet}
              color="#10b981"
            />
            <DataCell
              label="Numero"
              value={createdAccountNumber || "—"}
              icon={Hash}
              color="#10b981"
            />
            <DataCell
              label="Saldo"
              value={formatMoney(deposit)}
              icon={DollarSign}
              color="#10b981"
            />
          </div>
        </div>

        {/* Actions */}
          <div className="space-y-2 pt-2">
          {isLoanFlow ? (
            <>
              {followUpDone ? (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-500/[0.04] border border-emerald-200 dark:border-emerald-500/15">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-[11px] font-mono font-bold text-emerald-400">{nextCreditLabel} configurado</span>
                </div>
              ) : (
                <ActionButton
                  onClick={handleOpenFollowUpFlow}
                  label={`> Configurar ${nextCreditLabel}`}
                  icon={HandCoins}
                  variant="primary"
                />
              )}
            </>
          ) : (
            <ActionButton
              onClick={() => setStep("cross-sell")}
              label="Ofertar Produtos"
              icon={UserPlus}
              variant="primary"
            />
          )}
          <ActionButton onClick={handleDone} label="Concluir Atendimento" variant="ghost" />
          </div>
        </motion.div>
        {followUpOverlay}
      </>
    )
  }

  // ── Step: Cross-sell ──
  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="space-y-5"
      >
        {/* Header */}
        <div className="flex items-center gap-3">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center"
            style={{
              background: "linear-gradient(135deg, #06b6d420, #0891b220)",
              border: "1px solid #06b6d415",
            }}
          >
            <Wallet className="w-4.5 h-4.5 text-cyan-400" />
          </div>
          <div>
            <h3 className="text-sm font-mono font-black text-cyan-400 uppercase tracking-wide">
              Oferta de Produtos
            </h3>
            <p className="text-[10px] font-mono text-muted-foreground/60">
              Produtos recomendados para {client.name}
            </p>
          </div>
        </div>

        <CrossSellPanel
          sessionId={sessionId}
          clientId={client.id}
          onDone={handleDone}
        />
      </motion.div>

      {followUpOverlay}
    </>
  )
}
