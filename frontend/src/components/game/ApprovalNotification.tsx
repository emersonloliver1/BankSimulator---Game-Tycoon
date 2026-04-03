"use client"

import { motion } from "framer-motion"
import {
  HandCoins, Briefcase, CheckCircle2, Settings, X,
  DollarSign, Clock, Percent, Loader2, BadgeCheck, ShieldCheck, ClipboardList,
} from "lucide-react"
import { useState } from "react"

function fmtMoney(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

interface ApprovalNotificationProps {
  notification: {
    id: string
    message: string
    action: {
      label: string
      clientId: number
      clientName: string
      productId: number
      preApproved: {
        product_type: string
        product_name: string
        amount: number
        term_months: number
        interest_rate: number
        monthly_payment: number
      }
    }
  }
  sessionId: number
  onApprove: (clientId: number, productId: number) => void
  onConfigure: (clientId: number, productId: number) => void
  onDismiss: (id: string) => void
}

export function ApprovalNotification({
  notification,
  sessionId,
  onApprove,
  onConfigure,
  onDismiss,
}: ApprovalNotificationProps) {
  const [approving, setApproving] = useState(false)
  const { action } = notification
  const { preApproved } = action

  const isConsignado = preApproved.product_type === "payroll_loan"
  const BadgeIcon = isConsignado ? Briefcase : HandCoins
  const badgeLabel = isConsignado ? "Consignado" : "Pessoal"
  const badgeClass = isConsignado
    ? "bg-emerald-800/60 text-emerald-300 border-emerald-600/40"
    : "bg-amber-800/60 text-amber-300 border-amber-600/40"

  const handleApprove = async () => {
    setApproving(true)
    try {
      await onApprove(action.clientId, action.productId)
    } finally {
      setApproving(false)
    }
  }

  return (
    <motion.div
      initial={{ x: 120, opacity: 0, scale: 0.9 }}
      animate={{ x: 0, opacity: 1, scale: 1 }}
      exit={{ x: 120, opacity: 0, scale: 0.9 }}
      className="w-[360px] rounded-2xl border border-amber-600/35 bg-[linear-gradient(160deg,rgba(120,53,15,0.95),rgba(6,78,59,0.92))] backdrop-blur-md p-4 shadow-2xl"
    >
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate text-sm font-semibold text-amber-100">
              {action.clientName}
            </span>
            <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs ${badgeClass}`}>
              <BadgeIcon className="w-3 h-3" />
              {badgeLabel}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-amber-200/75">
            <ShieldCheck className="w-3 h-3" />
            Pendencia pre-aprovada pronta para desembolso
          </div>
        </div>
        <button
          onClick={() => onDismiss(notification.id)}
          className="rounded p-0.5 text-amber-400/60 transition-colors hover:bg-white/10 hover:text-amber-300"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="mb-3 rounded-xl border border-white/10 bg-black/20 p-3">
        <div className="mb-2 flex items-center gap-2">
          <ClipboardList className="w-3.5 h-3.5 text-amber-300" />
          <span className="text-[10px] font-mono font-bold uppercase tracking-[0.16em] text-amber-100/80">
            Parecer rapido
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-black/20 py-1.5 px-1">
            <DollarSign className="mx-auto mb-0.5 h-3.5 w-3.5 text-emerald-400" />
            <p className="text-xs text-zinc-400">Valor</p>
            <p className="text-sm font-bold text-emerald-300">{fmtMoney(preApproved.amount)}</p>
          </div>
          <div className="rounded-lg bg-black/20 py-1.5 px-1">
            <Clock className="mx-auto mb-0.5 h-3.5 w-3.5 text-sky-400" />
            <p className="text-xs text-zinc-400">Prazo</p>
            <p className="text-sm font-bold text-sky-300">{preApproved.term_months}x</p>
            <p className="text-[10px] text-sky-300/70">{fmtMoney(preApproved.monthly_payment)}</p>
          </div>
          <div className="rounded-lg bg-black/20 py-1.5 px-1">
            <Percent className="mx-auto mb-0.5 h-3.5 w-3.5 text-amber-400" />
            <p className="text-xs text-zinc-400">Taxa</p>
            <p className="text-sm font-bold text-amber-300">{preApproved.interest_rate.toFixed(1)}%</p>
            <p className="text-[10px] text-amber-300/70">a.a.</p>
          </div>
        </div>
      </div>

      <div className="mb-3 grid gap-2">
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/15 bg-emerald-500/10 px-3 py-2">
          <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
          <span className="text-[11px] font-mono text-emerald-100">Cliente elegivel para contratacao imediata</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/15 px-3 py-2">
          <HandCoins className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span className="text-[11px] font-mono text-amber-50/85">{preApproved.product_name}</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={handleApprove}
          disabled={approving}
          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
        >
          {approving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5" />
          )}
          {approving ? "Contratando..." : "Contratar Agora"}
        </button>
        <button
          onClick={() => onConfigure(action.clientId, action.productId)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-600/50 hover:bg-white/5 text-zinc-200 text-sm transition-colors"
        >
          <Settings className="w-3.5 h-3.5" />
          Revisar
        </button>
      </div>

      <div className="mt-2 text-center text-[10px] font-mono text-amber-100/65">
        SID:{sessionId} | fluxo rapido de pre-aprovado
      </div>
    </motion.div>
  )
}
