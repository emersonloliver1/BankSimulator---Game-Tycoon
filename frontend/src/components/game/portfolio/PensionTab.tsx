"use client"

import { motion } from "framer-motion"
import { PiggyBank, CalendarClock, Wallet, Percent } from "lucide-react"
import type { PensionFundInfo } from "@/lib/types"

function formatMoney(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

interface PensionTabProps {
  pensions: PensionFundInfo[]
}

export function PensionTab({ pensions }: PensionTabProps) {
  const totalBalance = pensions.reduce((sum, item) => sum + item.balance, 0)
  const totalContribution = pensions.reduce((sum, item) => sum + item.monthly_contribution, 0)

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Planos Ativos", value: String(pensions.length), icon: PiggyBank, color: "text-violet-400" },
          { label: "Saldo Total", value: formatMoney(totalBalance), icon: Wallet, color: "text-emerald-400" },
          { label: "Aporte Mensal", value: formatMoney(totalContribution), icon: CalendarClock, color: "text-cyan-400" },
        ].map((item, index) => {
          const Icon = item.icon
          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04 }}
              className="rounded-xl border border-game-border bg-game-surface p-2.5"
            >
              <div className="mb-1 flex items-center gap-1">
                <Icon className={`h-3 w-3 ${item.color}`} />
                <span className="text-[8px] font-bold uppercase tracking-wider text-muted-foreground">{item.label}</span>
              </div>
              <p className={`text-[13px] font-mono font-black tabular-nums ${item.color}`}>{item.value}</p>
            </motion.div>
          )
        })}
      </div>

      <div className="space-y-2 overflow-y-auto max-h-[calc(100vh-24rem)]">
        {pensions.length === 0 ? (
          <p className="py-8 text-center text-[11px] text-muted-foreground/60">Nenhum plano de previdencia encontrado</p>
        ) : (
          pensions.map((pension, index) => (
            <motion.div
              key={pension.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.03 }}
              className="rounded-xl border border-game-border bg-game-surface p-3"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-foreground">{pension.client_name || `Cliente #${pension.client_id}`}</p>
                  <p className="text-[10px] text-muted-foreground">Plano #{pension.id}</p>
                </div>
                <span className={`rounded-full border px-1.5 py-0.5 text-[8px] font-bold uppercase ${
                  pension.status === "matured"
                    ? "border-zinc-500/20 bg-zinc-500/10 text-zinc-400"
                    : "border-violet-500/20 bg-violet-500/10 text-violet-400"
                }`}>
                  {pension.status === "matured" ? "Maturado" : "Ativo"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[9px] text-muted-foreground/70">Saldo</span>
                  <p className="text-[11px] font-bold text-emerald-400">{formatMoney(pension.balance)}</p>
                </div>
                <div>
                  <span className="text-[9px] text-muted-foreground/70">Aporte mensal</span>
                  <p className="text-[11px] font-bold text-cyan-400">{formatMoney(pension.monthly_contribution)}</p>
                </div>
                <div>
                  <span className="text-[9px] text-muted-foreground/70">Taxa admin.</span>
                  <p className="text-[11px] font-bold text-amber-400">
                    <Percent className="mr-1 inline h-3 w-3" />
                    {pension.admin_fee_pct.toFixed(2)}%
                  </p>
                </div>
                <div>
                  <span className="text-[9px] text-muted-foreground/70">Contribuido</span>
                  <p className="text-[11px] font-bold text-foreground">{formatMoney(pension.total_contributed)}</p>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  )
}
