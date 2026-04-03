"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import {
  ArrowUpFromLine,
  CheckCircle2,
  AlertTriangle,
  DollarSign,
  Wallet,
  TrendingDown,
} from "lucide-react"
import { useGameStore } from "@/lib/store"
import type { Client } from "@/lib/types"
import {
  SectionHeader,
  DataCell,
  ActionButton,
  formatMoney,
} from "./ComputerScreenShell"

interface WithdrawalScreenProps {
  client: Client
  sessionId: number
  onClose: () => void
}

export function WithdrawalScreen({ client, sessionId, onClose }: WithdrawalScreenProps) {
  const { serveClient, bank } = useGameStore()

  const account = client.accounts?.[0]
  const currentBalance = account?.balance ?? 0

  const [amount, setAmount] = useState<number>(
    Number(client.demand_details?.amount) || 500
  )
  const [isProcessing, setIsProcessing] = useState(false)

  // Derived values
  const newBalance = currentBalance - amount
  const isOverEighty = amount > currentBalance * 0.8
  const isInsufficient = amount > currentBalance
  const isBankCapitalInsufficient = bank ? amount > bank.capital : false
  const isInvalidAmount = amount < 1

  // Color for new balance
  function getNewBalanceColor(): string {
    if (newBalance < 0) return "#ef4444"
    if (newBalance < currentBalance * 0.2) return "#f59e0b"
    return "#10b981"
  }

  async function handleConfirm() {
    setIsProcessing(true)
    try {
      await serveClient(client.id, { type: "withdrawal", amount })
      onClose()
    } catch {
      setIsProcessing(false)
    }
  }

  function handleSuggestAvailable() {
    setAmount(currentBalance)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5"
    >
      {/* Header */}
      <div className="flex items-center gap-3 mb-1">
        <div className="p-2 rounded-lg bg-violet-500/10 border border-violet-500/15">
          <ArrowUpFromLine className="w-5 h-5 text-violet-400" />
        </div>
        <div>
          <h3 className="text-[15px] font-mono font-black text-violet-300 tracking-wide">
            Saque
          </h3>
          <p className="text-[10px] font-mono text-muted-foreground/60">
            Retirada de valor da conta do cliente
          </p>
        </div>
      </div>

      {/* Conta Origem */}
      <div>
        <SectionHeader label="Conta Origem" color="violet" />
        <div className="grid grid-cols-3 gap-1 rounded-lg overflow-hidden border border-violet-500/10">
          <DataCell
            label="Tipo de Conta"
            value={account?.account_type || "Corrente"}
            icon={Wallet}
            color="#8b5cf6"
          />
          <DataCell
            label="Numero da Conta"
            value={account?.id ? String(account.id).padStart(6, "0") : "------"}
            icon={DollarSign}
            color="#8b5cf6"
          />
          <DataCell
            label="Saldo Atual"
            value={formatMoney(currentBalance)}
            icon={DollarSign}
            color="#10b981"
          />
        </div>
      </div>

      {/* Valor do Saque */}
      <div>
        <SectionHeader label="Valor do Saque" color="violet" />
        <div className="relative">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-violet-400/60 font-mono text-lg font-bold">
            R$
          </span>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value) || 0)}
            className="font-mono text-2xl font-black text-violet-400 bg-card/80 border border-violet-500/20 rounded-lg px-4 py-3 w-full text-center focus:outline-none focus:border-violet-500/40"
            min={0}
            step={50}
          />
        </div>
      </div>

      {/* Preview */}
      <div>
        <SectionHeader label="Preview" color="violet" />
        <div className="flex items-center justify-between gap-3 p-4 bg-card/80 rounded-lg border border-violet-500/10">
          {/* Saldo Atual */}
          <div className="text-center flex-1">
            <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/50 mb-1">
              Saldo Atual
            </p>
            <p className="text-lg font-mono font-black text-emerald-400">
              {formatMoney(currentBalance)}
            </p>
          </div>

          {/* Arrow */}
          <div className="flex flex-col items-center gap-1 px-2">
            <TrendingDown className="w-5 h-5 text-violet-400/60" />
            <span className="text-[9px] font-mono text-violet-400/40">
              -{formatMoney(amount)}
            </span>
          </div>

          {/* Saldo Apos Saque */}
          <div className="text-center flex-1">
            <p className="text-[9px] font-mono uppercase tracking-widest text-muted-foreground/50 mb-1">
              Saldo Apos Saque
            </p>
            <p
              className="text-lg font-mono font-black"
              style={{ color: getNewBalanceColor() }}
            >
              {formatMoney(newBalance)}
            </p>
          </div>
        </div>
      </div>

      {/* Validation Alerts */}
      <div className="space-y-2">
        {isOverEighty && !isInsufficient && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20"
          >
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-[11px] font-mono text-amber-300">
              Valor superior a 80% do saldo disponivel
            </span>
          </motion.div>
        )}

        {isInsufficient && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center gap-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20"
          >
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span className="text-[11px] font-mono text-red-300">
              Saldo insuficiente para esta operacao
            </span>
          </motion.div>
        )}

        {isBankCapitalInsufficient && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center gap-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20"
          >
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span className="text-[11px] font-mono text-red-300">
              Capital do banco insuficiente
            </span>
          </motion.div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="space-y-2 pt-2">
        <ActionButton
          onClick={handleConfirm}
          label="Confirmar Saque"
          icon={CheckCircle2}
          variant="primary"
          disabled={isInsufficient || isInvalidAmount || isBankCapitalInsufficient}
          loading={isProcessing}
        />

        {isInsufficient && (
          <ActionButton
            onClick={handleSuggestAvailable}
            label="Sugerir Valor Disponivel"
            variant="warning"
          />
        )}

        <ActionButton
          onClick={onClose}
          label="Cancelar"
          variant="ghost"
        />
      </div>
    </motion.div>
  )
}
