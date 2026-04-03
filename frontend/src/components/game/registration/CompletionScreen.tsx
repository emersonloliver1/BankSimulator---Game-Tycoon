"use client"

import { motion } from "framer-motion"
import {
  CheckCircle2, DollarSign, Package, ArrowRight, Landmark, HandCoins, TrendingUp,
  ClipboardList, BadgeCheck, Clock3,
} from "lucide-react"
import type { CompleteRegistrationResponse } from "@/lib/types"
import { ActionButton } from "./SharedComponents"

export function CompletionScreen({
  result,
  clientName,
  pendingCreditLabel,
  onClose,
  onOpenCreditFlow,
  onOpenCDBInvestment,
  creditDone,
  cdbDone,
}: {
  result: CompleteRegistrationResponse
  clientName: string
  pendingCreditLabel?: string
  onClose: () => void
  onOpenCreditFlow?: () => void
  onOpenCDBInvestment?: () => void
  creditDone?: boolean
  cdbDone?: boolean
}) {
  const hasActions = onOpenCreditFlow || onOpenCDBInvestment || creditDone || cdbDone

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="space-y-4"
    >
      <div
        className="p-6 rounded-lg border text-center bg-emerald-50 dark:bg-emerald-500/[0.04] border-emerald-200 dark:border-emerald-500/15"
        style={{ boxShadow: "0 0 40px rgba(16,185,129,0.08), inset 0 0 40px rgba(16,185,129,0.02)" }}
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 15 }}
        >
          <CheckCircle2 className="w-14 h-14 text-emerald-400 mx-auto mb-3" />
        </motion.div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="text-2xl font-black font-mono uppercase tracking-[0.15em] text-emerald-400"
          style={{ textShadow: "0 0 20px rgba(16,185,129,0.4)" }}
        >
          Cadastro Concluido
        </motion.p>
        <p className="text-[11px] font-mono text-muted-foreground mt-1">
          {clientName} agora e cliente do banco
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="rounded-2xl border border-cyan-200 bg-cyan-50 p-4 dark:border-cyan-500/10 dark:bg-cyan-500/[0.03]">
          <div className="mb-3 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-cyan-400" />
            <span className="text-[10px] font-bold font-mono uppercase tracking-[0.14em] text-cyan-400">
              Trilha de onboarding
            </span>
          </div>
          <div className="space-y-2">
            {[
              "Cadastro principal concluido",
              result.created_accounts.length > 0 ? "Conta operacional liberada" : "Sem nova conta criada",
              result.created_products.length > 0 ? "Produtos iniciais ativados" : "Sem produto imediato ativado",
              pendingCreditLabel ? "Proxima oferta comercial disponivel" : "Fluxo pronto para encerramento",
            ].map((item) => (
              <div key={item} className="flex items-center gap-2 rounded-lg border border-cyan-500/10 bg-card/60 px-3 py-2">
                <BadgeCheck className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="text-[11px] font-mono text-foreground">{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/10 dark:bg-amber-500/[0.03]">
          <div className="mb-3 flex items-center gap-2">
            <Clock3 className="w-4 h-4 text-amber-400" />
            <span className="text-[10px] font-bold font-mono uppercase tracking-[0.14em] text-amber-400">
              Proxima acao
            </span>
          </div>
          <p className="text-sm font-semibold text-foreground leading-snug">
            {onOpenCreditFlow
              ? `Cliente apto para ${pendingCreditLabel || "credito"}`
              : onOpenCDBInvestment
                ? "Cliente apto para configuracao de investimento"
                : "Nenhuma pendencia operacional restante"}
          </p>
          <p className="mt-2 text-[10px] font-mono text-muted-foreground leading-relaxed">
            {onOpenCreditFlow || onOpenCDBInvestment
              ? "Use os atalhos abaixo para continuar o atendimento no mesmo contexto, sem perder o ritmo comercial."
              : "O onboarding terminou e o terminal pode ser encerrado com seguranca."}
          </p>
        </div>
      </div>

      {result.created_accounts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="p-4 rounded-lg bg-cyan-50 dark:bg-cyan-500/[0.03] border border-cyan-200 dark:border-cyan-500/10"
        >
          <div className="flex items-center gap-2 mb-3">
            <Landmark className="w-4 h-4 text-cyan-400" />
            <span className="text-[10px] font-bold font-mono uppercase tracking-[0.12em] text-cyan-400">
              Contas Criadas
            </span>
          </div>
          <div className="space-y-2">
            {result.created_accounts.map((acctNumber, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.5 + i * 0.1 }}
                className="flex items-center justify-between p-2.5 rounded-lg bg-card/60 border border-game-border"
              >
                <div className="flex items-center gap-2">
                  <DollarSign className="w-3.5 h-3.5 text-cyan-400/60" />
                  <span className="text-[10px] font-mono text-muted-foreground">Conta</span>
                </div>
                <span className="text-sm font-black font-mono tabular-nums text-cyan-400 tracking-wider">
                  {acctNumber}
                </span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {result.created_products.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="p-4 rounded-lg bg-violet-50 dark:bg-violet-500/[0.03] border border-violet-200 dark:border-violet-500/10"
        >
          <div className="flex items-center gap-2 mb-3">
            <Package className="w-4 h-4 text-violet-400" />
            <span className="text-[10px] font-bold font-mono uppercase tracking-[0.12em] text-violet-400">
              Produtos Ativados
            </span>
          </div>
          <div className="space-y-1.5">
            {result.created_products.map((name, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7 + i * 0.08 }}
                className="flex items-center gap-2 p-2 rounded-lg bg-card/60 border border-game-border"
              >
                <CheckCircle2 className="w-3 h-3 text-violet-400 shrink-0" />
                <span className="text-[11px] font-mono font-bold text-foreground">{name}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {hasActions ? (
        <div className="space-y-2">
          {creditDone && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-500/[0.04] border border-emerald-200 dark:border-emerald-500/15">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-[11px] font-mono font-bold text-emerald-400">{pendingCreditLabel || "Credito"} configurado</span>
            </div>
          )}
          {onOpenCreditFlow && !creditDone && (
            <ActionButton
              onClick={onOpenCreditFlow}
              label={`> Avancar para ${pendingCreditLabel || "Credito"}`}
              icon={HandCoins}
              variant="primary"
            />
          )}
          {cdbDone && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-500/[0.04] border border-emerald-200 dark:border-emerald-500/15">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-[11px] font-mono font-bold text-emerald-400">Investimento CDB configurado</span>
            </div>
          )}
          {onOpenCDBInvestment && !cdbDone && (
            <ActionButton
              onClick={onOpenCDBInvestment}
              label="> Iniciar configuracao de CDB"
              icon={TrendingUp}
              variant="primary"
            />
          )}
          <ActionButton
            onClick={onClose}
            label="> Fechar Terminal"
            icon={ArrowRight}
            variant="ghost"
          />
        </div>
      ) : (
        <ActionButton
          onClick={onClose}
          label="> Fechar Terminal"
          icon={ArrowRight}
          variant="primary"
        />
      )}
    </motion.div>
  )
}
