"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import {
  ArrowDownToLine,
  CheckCircle2,
  DollarSign,
  CreditCard,
  Wallet,
  TrendingUp,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import type { Client } from "@/lib/types"
import {
  SectionHeader,
  DataCell,
  ActionButton,
  formatMoney,
} from "./ComputerScreenShell"

// ═══════════════════════════════════════════════════════════════════
// Props
// ═══════════════════════════════════════════════════════════════════

interface DepositScreenProps {
  client: Client
  sessionId: number
  onClose: () => void
}

// ═══════════════════════════════════════════════════════════════════
// DepositScreen
// ═══════════════════════════════════════════════════════════════════

export function DepositScreen({ client, sessionId, onClose }: DepositScreenProps) {
  const serveClient = useGameStore((s) => s.serveClient)

  const account = client.accounts?.[0]
  const accountType = account?.account_type || "Corrente"
  const accountNumber = account?.account_number || String(account?.id ?? "—")
  const currentBalance = account?.balance ?? 0

  const defaultAmount = Number(client.demand_details?.amount) || 1000
  const [amount, setAmount] = useState<number>(defaultAmount)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isValid = amount >= 1
  const newBalance = currentBalance + (isValid ? amount : 0)

  function handleAmountChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/[^0-9.,]/g, "").replace(",", ".")
    const parsed = parseFloat(raw)
    setAmount(isNaN(parsed) ? 0 : parsed)
  }

  async function handleConfirm() {
    if (!isValid || isSubmitting) return
    setIsSubmitting(true)
    try {
      await serveClient(client.id, { type: "deposit", amount })
      onClose()
    } catch {
      setIsSubmitting(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      {/* ── Header ── */}
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center"
          style={{
            background: "linear-gradient(135deg, #0ea5e920, #0284c720)",
            border: "1px solid #0ea5e915",
          }}
        >
          <ArrowDownToLine className="w-4.5 h-4.5 text-sky-400" />
        </div>
        <div>
          <h3 className="text-sm font-mono font-black text-sky-400 uppercase tracking-wide">
            Deposito
          </h3>
          <p className="text-[10px] font-mono text-muted-foreground/60">
            Operacao de credito em conta
          </p>
        </div>
      </div>

      {/* ── Conta Destino ── */}
      <div>
        <SectionHeader label="Conta Destino" color="sky" />
        <div className="grid grid-cols-3 gap-2">
          <DataCell
            label="Tipo de Conta"
            value={accountType}
            icon={CreditCard}
            color="#0ea5e9"
          />
          <DataCell
            label="Numero da Conta"
            value={String(accountNumber)}
            icon={Wallet}
            color="#0ea5e9"
          />
          <DataCell
            label="Saldo Atual"
            value={formatMoney(currentBalance)}
            icon={DollarSign}
            color="#0ea5e9"
          />
        </div>
      </div>

      {/* ── Valor do Deposito ── */}
      <div>
        <SectionHeader label="Valor do Deposito" color="sky" />
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sky-400/60 font-mono text-lg font-bold pointer-events-none">
            R$
          </span>
          <input
            type="text"
            value={amount || ""}
            onChange={handleAmountChange}
            className="font-mono text-2xl font-black text-sky-400 bg-card/80 border border-sky-500/20 rounded-lg px-4 py-3 w-full text-center focus:outline-none focus:border-sky-500/40 focus:ring-1 focus:ring-sky-500/20"
            style={{ paddingLeft: "3.5rem" }}
            placeholder="0.00"
          />
        </div>
        {!isValid && amount !== 0 && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-[10px] font-mono text-red-400 mt-1.5 ml-1"
          >
            Valor minimo: R$ 1,00
          </motion.p>
        )}
      </div>

      {/* ── Preview ── */}
      <div>
        <SectionHeader label="Preview" color="sky" />
        <motion.div
          key={amount}
          initial={{ opacity: 0.6, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.25 }}
          className="p-4 rounded-lg border border-sky-500/10 bg-sky-500/[0.03]"
        >
          <div className="flex items-center justify-between gap-3">
            {/* Current balance */}
            <div className="flex-1 text-center">
              <p className="text-[9px] font-mono uppercase tracking-[0.15em] text-muted-foreground/50 mb-1">
                Saldo Atual
              </p>
              <p className="text-base font-mono font-black text-sky-400 tabular-nums">
                {formatMoney(currentBalance)}
              </p>
            </div>

            {/* Arrow */}
            <div className="flex flex-col items-center gap-0.5">
              <TrendingUp className="w-4 h-4 text-emerald-400/60" />
              <span className="text-[8px] font-mono text-emerald-400/40">
                +{isValid ? formatMoney(amount) : "R$ 0,00"}
              </span>
            </div>

            {/* New balance */}
            <div className="flex-1 text-center">
              <p className="text-[9px] font-mono uppercase tracking-[0.15em] text-muted-foreground/50 mb-1">
                Saldo Apos Deposito
              </p>
              <motion.p
                key={newBalance}
                initial={{ scale: 1.05, color: "#34d399" }}
                animate={{ scale: 1, color: "#10b981" }}
                transition={{ duration: 0.3 }}
                className="text-base font-mono font-black tabular-nums"
              >
                {formatMoney(newBalance)}
              </motion.p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* ── Actions ── */}
      <div className="space-y-2 pt-1">
        <ActionButton
          onClick={handleConfirm}
          label="Confirmar Deposito"
          icon={CheckCircle2}
          variant="primary"
          disabled={!isValid}
          loading={isSubmitting}
        />
        <ActionButton
          onClick={onClose}
          label="Cancelar"
          variant="ghost"
        />
      </div>
    </motion.div>
  )
}
